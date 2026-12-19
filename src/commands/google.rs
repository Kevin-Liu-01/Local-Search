use std::collections::BTreeMap;

use serde_json::{Value, json};

use crate::{browser::CdpClient, policy::Policy};

fn is_google_redirect(href: &str) -> bool {
    url::Url::parse(href).is_ok_and(|url| {
        url.scheme() == "https"
            && url.username().is_empty()
            && url.password().is_none()
            && url
                .host_str()
                .is_some_and(|host| host == "google.com" || host.ends_with(".google.com"))
            && matches!(url.path(), "/goto" | "/url")
    })
}

/// Google sometimes serves opaque /goto tokens. Ask the results tab for the
/// redirect, leaving any links we cannot resolve intact.
pub(super) async fn unwrap_google_redirects(
    client: &mut CdpClient,
    policy: &Policy,
    search: &mut Value,
) {
    let wrapped: Vec<String> = search
        .get("results")
        .and_then(Value::as_array)
        .map(|results| {
            results
                .iter()
                .filter_map(|result| result.get("url").and_then(Value::as_str))
                .filter(|href| is_google_redirect(href) && policy.check_search_engine(href).is_ok())
                .map(str::to_owned)
                .collect()
        })
        .unwrap_or_default();
    if wrapped.is_empty() {
        return;
    }

    let events = client.google_redirect_events(&wrapped).await;
    let resolved = resolve_redirect_locations(&events);
    if let Some(results) = search.get_mut("results").and_then(Value::as_array_mut) {
        for result in results {
            let Some(target) = result
                .get("url")
                .and_then(Value::as_str)
                .and_then(|href| resolved.get(href))
                .cloned()
            else {
                continue;
            };
            if let Ok(parsed) = url::Url::parse(&target) {
                result["domain"] = json!(
                    parsed
                        .host_str()
                        .unwrap_or_default()
                        .trim_start_matches("www.")
                );
            }
            result["url"] = json!(target);
        }
    }
}

/// Match each original URL with its Location even when headers arrive first.
fn resolve_redirect_locations(events: &[Value]) -> BTreeMap<String, String> {
    let mut request_urls = BTreeMap::new();
    let mut locations = BTreeMap::new();
    for event in events {
        let params = event.get("params");
        let Some(request_id) = params
            .and_then(|p| p.get("requestId"))
            .and_then(Value::as_str)
        else {
            continue;
        };
        match event.get("method").and_then(Value::as_str) {
            Some("Network.requestWillBeSent") => {
                if let Some(url) = params
                    .and_then(|p| p.pointer("/request/url"))
                    .and_then(Value::as_str)
                {
                    // A followed redirect reuses the requestId; keep the original URL.
                    request_urls
                        .entry(request_id.to_owned())
                        .or_insert_with(|| url.to_owned());
                }
            }
            Some("Network.responseReceivedExtraInfo" | "Network.responseReceived") => {
                let headers = params
                    .and_then(|p| p.get("headers").or_else(|| p.pointer("/response/headers")));
                let location = headers.and_then(Value::as_object).and_then(|headers| {
                    headers
                        .iter()
                        .find(|(name, _)| name.eq_ignore_ascii_case("location"))
                        .and_then(|(_, value)| value.as_str())
                });
                if let Some(location) = location {
                    locations.insert(request_id.to_owned(), location.to_owned());
                }
            }
            _ => {}
        }
    }
    locations
        .into_iter()
        .filter_map(|(request_id, location)| {
            let from = request_urls.get(&request_id)?;
            let target = url::Url::parse(from).ok()?.join(&location).ok()?;
            (!is_google_redirect(target.as_str())
                && matches!(target.scheme(), "http" | "https")
                && target.username().is_empty()
                && target.password().is_none())
            .then(|| (from.clone(), target.to_string()))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn google_redirects_resolve_to_their_first_request_url() {
        let goto = "https://www.google.com/goto?url=CAES";
        assert!(is_google_redirect(goto));
        assert!(!is_google_redirect("https://example.com/goto?url=x"));
        let events = vec![
            json!({ "method": "Network.requestWillBeSent", "params": { "requestId": "1", "request": { "url": goto } } }),
            json!({ "method": "Network.requestWillBeSent", "params": { "requestId": "1", "request": { "url": "https://dest.example/a" } } }),
            json!({ "method": "Network.responseReceivedExtraInfo", "params": { "requestId": "1", "headers": { "Location": "https://dest.example/a" } } }),
            json!({ "method": "Network.requestWillBeSent", "params": { "requestId": "2", "request": { "url": "https://www.google.com/goto?url=loop" } } }),
            json!({ "method": "Network.responseReceivedExtraInfo", "params": { "requestId": "2", "headers": { "location": "/goto?url=again" } } }),
        ];
        let resolved = resolve_redirect_locations(&events);
        assert_eq!(
            resolved.get(goto).map(String::as_str),
            Some("https://dest.example/a")
        );
        assert_eq!(resolved.len(), 1);
    }

    #[test]
    fn handles_out_of_order_events_and_ignores_unsafe_destinations() {
        let from = "https://www.google.com/url?q=fixture";
        let events = [
            json!({"method":"Network.responseReceived","params":{"requestId":"ok","response":{"headers":{"location":"https://docs.example.org/path"}}}}),
            json!({"method":"Network.requestWillBeSent","params":{"requestId":"ok","request":{"url":from}}}),
            json!({"method":"Network.requestWillBeSent","params":{"requestId":"bad","request":{"url":"https://google.com/goto?url=b"}}}),
            json!({"method":"Network.responseReceivedExtraInfo","params":{"requestId":"bad","headers":{"Location":"data:text/plain,fixture"}}}),
        ];
        assert_eq!(
            resolve_redirect_locations(&events),
            BTreeMap::from([(from.to_owned(), "https://docs.example.org/path".to_owned())])
        );
        assert!(!is_google_redirect(
            "https://google.com.example.org/url?q=fixture"
        ));
        assert!(!is_google_redirect("https://www.google.com/search?q=rust"));
    }
}
