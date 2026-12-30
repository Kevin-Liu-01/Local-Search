use std::{
    net::TcpListener,
    path::Path,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicUsize, Ordering},
    },
    thread,
    time::Duration,
};

use assert_cmd::Command;
use futures_util::{SinkExt, StreamExt};
use predicates::prelude::*;
use serde_json::{Value, json};
use tempfile::TempDir;
use tokio_tungstenite::tungstenite::{
    Message,
    handshake::server::{Request, Response},
};

struct Browser {
    endpoint: String,
    port: u16,
    calls: Arc<Mutex<Vec<Value>>>,
    stop: Arc<AtomicBool>,
    worker: Option<thread::JoinHandle<()>>,
    connections: Arc<AtomicUsize>,
}

impl Browser {
    fn start(approve: bool) -> Self {
        Self::with_failure(approve, "")
    }

    // The handshake callback's response type is prescribed by tungstenite.
    #[allow(clippy::result_large_err, clippy::too_many_lines)]
    fn with_failure(approve: bool, failure: &'static str) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        listener.set_nonblocking(true).unwrap();
        let stop = Arc::new(AtomicBool::new(false));
        let calls = Arc::new(Mutex::new(Vec::new()));
        let worker_stop = stop.clone();
        let worker_calls = calls.clone();
        let connections = Arc::new(AtomicUsize::new(0));
        let worker_connections = connections.clone();
        let worker = thread::spawn(move || {
            tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap().block_on(async move {
                let listener = tokio::net::TcpListener::from_std(listener).unwrap();
                let mut has_agent_tab = false;
                let mut deferred: Option<Value> = None;
                while !worker_stop.load(Ordering::Relaxed) {
                    let Ok(Ok((socket, _))) = tokio::time::timeout(Duration::from_millis(50), listener.accept()).await else { continue };
                    worker_connections.fetch_add(1, Ordering::SeqCst);
                    if !approve { drop(socket); continue; }
                    let Ok(mut socket) = tokio_tungstenite::accept_hdr_async(socket, |request: &Request, response: Response| {
                        assert!(!request.headers().contains_key("Origin"));
                        Ok(response)
                    }).await else { continue };
                    let mut google_fixture = false;
                    let mut verification: Option<VerificationRedirect> = None;
                    while !worker_stop.load(Ordering::Relaxed) {
                        let next = tokio::time::timeout(Duration::from_millis(50), socket.next()).await;
                        let message = match next { Err(_) => continue, Ok(Some(Ok(Message::Text(text)))) => text, _ => break };
                        let call: Value = serde_json::from_str(&message).unwrap();
                        worker_calls.lock().unwrap().push(call.clone());
                        if call["method"] == "Page.navigate" {
                            google_fixture = call["params"]["url"] == "https://www.google.com/search?q=redirect-fixture";
                            verification = VerificationRedirect::for_url(&call["params"]["url"]);
                        }
                        if let Some(page) = &mut verification && call["method"] == "Runtime.evaluate" {
                            let reply = page.evaluate(&call);
                            if socket.send(Message::Text(reply.to_string().into())).await.is_err() { break; }
                            continue;
                        }
                        if google_fixture && call["method"] == "Runtime.evaluate" {
                            reply_google(&mut socket, &call).await;
                            continue;
                        }
                        if call["method"] == "Fixture.never" { continue; }
                        if call["method"] == "Target.attachToTarget" && call["params"]["targetId"] == "delayed-attach" {
                            deferred = Some(call); continue;
                        }
                        if call["method"] == "Fixture.delay" { deferred = Some(call); continue; }
                        if let Some(previous) = deferred.take() {
                            let result = if previous["method"] == "Target.attachToTarget" {
                                json!({"sessionId":"late-session"})
                            } else {
                                json!({"stale":true})
                            };
                            let late = json!({"id":previous["id"],"result":result});
                            if socket.send(Message::Text(late.to_string().into())).await.is_err() { break; }
                        }
                        let method = call["method"].as_str().unwrap();
                        let expression = call["params"]["expression"].as_str().unwrap_or_default();
                        let waiting = expression.starts_with("new Promise");
                        let fail = match failure {
                            "attach" => method == "Target.attachToTarget" && call["params"]["targetId"] == "agent-tab",
                            "ready" => waiting,
                            "evaluate" => method == "Runtime.evaluate" && !waiting,
                            _ => false,
                        };
                        if fail {
                            let error = json!({"id":call["id"],"error":{"message":failure}});
                            if socket.send(Message::Text(error.to_string().into())).await.is_err() { break; }
                            continue;
                        }
                        let result = match method {
                            "Browser.getVersion" => json!({"product":"Chrome/144.fixture"}),
                            "Page.navigate" if call["params"]["url"] == "https://failed.test/" => json!({"errorText":"navigation failed"}),
                            "Runtime.evaluate" if call["params"]["expression"].as_str().is_some_and(|s| s.contains("document.readyState === 'interactive'")) => json!({"result":{"value":true}}),
                            "Target.getTargets" => {
                                let mut targets = vec![json!({"targetId":"personal-tab","type":"page","title":"Fixture","url":"https://example.com/"})];
                                if has_agent_tab { targets.push(json!({"targetId":"agent-tab","type":"page","title":"Agent","url":"about:blank"})); }
                                json!({"targetInfos":targets})
                            }
                            "Target.createTarget" => { has_agent_tab = true; json!({"targetId":"agent-tab"}) }
                            "Target.attachToTarget" => json!({"sessionId":"fixture-session"}),
                            "Target.getTargetInfo" => {
                                let id = call["params"]["targetId"].as_str().unwrap_or_default();
                                let url = if id == "personal-tab" { "https://example.com/" } else { "about:blank" };
                                json!({"targetInfo":{"targetId":id,"type":"page","title":"","url":url}})
                            }
                            "Runtime.evaluate" if waiting => json!({"result":{"value":true}}),
                            "Runtime.evaluate" => json!({"result":{"value":{"fixture":true}}}),
                            _ => json!({}),
                        };
                        let response = json!({"id":call["id"],"result":result});
                        if socket.send(Message::Text(response.to_string().into())).await.is_err() { break; }
                    }
                }
            });
        });
        Self {
            endpoint: format!("ws://127.0.0.1:{port}/devtools/browser/fixture"),
            port,
            calls,
            stop,
            worker: Some(worker),
            connections,
        }
    }

    fn write_profile(&self, profile: &Path) {
        std::fs::write(
            profile.join("DevToolsActivePort"),
            format!("{}\n/devtools/browser/fixture\n", self.port),
        )
        .unwrap();
    }
}

impl Drop for Browser {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
        self.worker.take().unwrap().join().unwrap();
    }
}

fn cli(config: &Path) -> Command {
    let mut cmd = Command::cargo_bin("lsearch").unwrap();
    cmd.env("LOCAL_SEARCH_CONFIG_DIR", config)
        .env("LOCAL_SEARCH_CACHE_DIR", config.join("cache"))
        .env("LOCAL_SEARCH_PLAIN", "1")
        .env_remove("LOCAL_SEARCH_CDP")
        .args(["--timeout", "500"]);
    cmd
}

fn saved(config: &Path) -> Value {
    serde_json::from_slice(&std::fs::read(config.join("config.json")).unwrap()).unwrap()
}

#[test]
fn temporary_targets_close_on_success_and_failure() {
    for args in [
        &["request", "https://example.org/api"][..],
        &["search", "fixture", "--new-tab", "--no-cache"],
    ] {
        for failure in ["", "attach", "ready", "evaluate"] {
            let dir = TempDir::new().unwrap();
            let browser = Browser::with_failure(true, failure);
            let mut cmd = cli(dir.path());
            cmd.args(["--cdp", &browser.endpoint]);
            if !failure.is_empty() {
                cmd.args(["--target", "personal-tab"]);
            }
            let result = cmd.args(args).assert();
            if failure.is_empty() {
                result
                    .success()
                    .stdout(predicate::str::contains("\"ok\":true"));
            } else {
                result
                    .failure()
                    .stdout("")
                    .stderr(predicate::str::contains(failure));
            }
            let calls = browser.calls.lock().unwrap();
            assert_eq!(
                calls
                    .iter()
                    .filter(|c| c["method"] == "Target.createTarget")
                    .count(),
                1
            );
            let closed: Vec<_> = calls
                .iter()
                .filter(|c| c["method"] == "Target.closeTarget")
                .map(|c| &c["params"]["targetId"])
                .collect();
            assert_eq!(closed, [&json!("agent-tab")], "{args:?} {failure}");
        }
    }
}

#[test]
fn first_use_requires_a_choice_and_never_launches() {
    let dir = TempDir::new().unwrap();
    cli(dir.path())
        .args(["search", "fixture"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_not_configured"));
    assert!(!dir.path().join("chrome-profile").exists());
}

#[test]
#[cfg(unix)]
fn existing_browser_reuses_approval_but_restart_requires_explicit_reconnect() {
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let first = Browser::start(true);
    first.write_profile(profile.path());
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    assert_eq!(saved(dir.path())["connection"]["mode"], "existing");
    assert_eq!(
        first.calls.lock().unwrap()[0]["method"],
        "Browser.getVersion"
    );
    for _ in 0..3 {
        cli(dir.path()).args(["tabs", "list"]).assert().success();
    }
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    assert_eq!(first.connections.load(Ordering::SeqCst), 1);
    drop(first);
    let restarted = Browser::start(true);
    restarted.write_profile(profile.path());
    cli(dir.path())
        .args(["tabs", "list"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_disconnected"));
    assert_eq!(restarted.connections.load(Ordering::SeqCst), 0);
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    cli(dir.path()).args(["tabs", "list"]).assert().success();
    assert_eq!(restarted.connections.load(Ordering::SeqCst), 1);
    cli(dir.path()).arg("disconnect").assert().success();
}

#[test]
fn denied_connection_does_not_replace_the_previous_choice() {
    let dir = TempDir::new().unwrap();
    let first = Browser::start(true);
    cli(dir.path())
        .args(["connect", &first.endpoint])
        .assert()
        .success();
    let previous = saved(dir.path());
    let denied = Browser::start(false);
    cli(dir.path())
        .args(["connect", &denied.endpoint])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_disconnected"));
    assert_eq!(saved(dir.path()), previous);
    cli(dir.path()).args(["tabs", "list"]).assert().success();
}

#[test]
#[cfg(unix)]
fn missing_existing_profile_never_falls_back_or_creates_a_profile() {
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let browser = Browser::start(true);
    browser.write_profile(profile.path());
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    let previous = saved(dir.path());
    std::fs::remove_file(profile.path().join("DevToolsActivePort")).unwrap();
    let calls = browser.calls.clone();
    drop(browser);
    cli(dir.path())
        .args(["search", "fixture"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_disconnected"));
    assert_eq!(calls.lock().unwrap().len(), 1);
    assert_eq!(saved(dir.path()), previous);
    assert!(!dir.path().join("chrome-profile").exists());
}

#[test]
fn explicit_override_does_not_change_selection_or_use_saved_target() {
    let dir = TempDir::new().unwrap();
    let first = Browser::start(true);
    cli(dir.path())
        .args(["connect", &first.endpoint, "--target", "personal-tab"])
        .assert()
        .success();
    let previous = saved(dir.path());
    let other = Browser::start(true);
    cli(dir.path())
        .args(["--cdp", &other.endpoint, "eval", "1"])
        .assert()
        .success();
    assert_eq!(saved(dir.path()), previous);
    let calls = other.calls.lock().unwrap();
    assert!(calls.iter().any(
        |call| call["method"] == "Target.createTarget" && call["params"]["background"] == true
    ));
    assert!(
        calls
            .iter()
            .all(|call| call["method"] != "Target.attachToTarget"
                || call["params"]["targetId"] != "personal-tab")
    );
}

#[test]
fn commands_reuse_their_background_tab_without_navigating_personal_tabs() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    for _ in 0..2 {
        cli(dir.path()).args(["eval", "1"]).assert().success();
    }
    let calls = browser.calls.lock().unwrap();
    assert_eq!(
        calls
            .iter()
            .filter(|call| call["method"] == "Target.createTarget")
            .count(),
        1
    );
    assert!(
        calls
            .iter()
            .all(|call| call["method"] != "Target.attachToTarget"
                || call["params"]["targetId"] == "agent-tab")
    );
    assert_eq!(saved(dir.path())["target_id"], "agent-tab");
    assert_eq!(saved(dir.path())["connection"]["mode"], "endpoint");
}

#[test]
fn legacy_saved_endpoint_stays_selected_and_fails_closed() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    let previous = json!({"endpoint":browser.endpoint,"target_id":null});
    std::fs::write(dir.path().join("config.json"), previous.to_string()).unwrap();
    cli(dir.path()).args(["tabs", "list"]).assert().success();
    drop(browser);
    cli(dir.path())
        .args(["tabs", "list"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_disconnected"));
    assert_eq!(saved(dir.path()), previous);
}

#[test]
fn corrupt_config_is_not_overwritten() {
    let dir = TempDir::new().unwrap();
    std::fs::write(dir.path().join("config.json"), "{").unwrap();
    cli(dir.path())
        .args(["connect", "--managed"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("json_error"));
    assert_eq!(
        std::fs::read_to_string(dir.path().join("config.json")).unwrap(),
        "{"
    );
    assert!(!dir.path().join("chrome-profile").exists());
}

#[test]
fn conflicting_choices_are_rejected_before_connecting() {
    let dir = TempDir::new().unwrap();
    for args in [
        vec!["connect", "--existing", "--managed"],
        vec!["connect", "--existing", "9222"],
        vec!["connect", "--profile", "/tmp/fixture"],
        vec!["connect", "--existing", "--cdp", "9222"],
    ] {
        cli(dir.path()).args(args).assert().failure();
    }
    assert!(!dir.path().join("config.json").exists());
}

#[test]
fn malformed_devtools_endpoints_are_rejected() {
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    for raw in [
        "0\n/devtools/browser/test",
        "65536\n/devtools/browser/test",
        "9222\n//evil.example/browser",
        "9222\n/devtools/browser/test?token=bad",
    ] {
        std::fs::write(profile.path().join("DevToolsActivePort"), raw).unwrap();
        cli(dir.path())
            .args(["connect", "--existing", "--profile"])
            .arg(profile.path())
            .assert()
            .failure();
    }
    assert!(!dir.path().join("config.json").exists());
}

#[test]
fn cleanup_preserves_managed_choice_and_disconnection_is_reported() {
    let dir = TempDir::new().unwrap();
    let unused = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = unused.local_addr().unwrap().port();
    drop(unused);
    let previous = json!({
        "endpoint":format!("ws://127.0.0.1:{port}/devtools/browser/closed"),
        "target_id":"old-tab",
        "connection":{"mode":"managed","profile":dir.path().join("chrome-profile"),"port":port,"browser_path":null}
    });
    std::fs::write(dir.path().join("config.json"), previous.to_string()).unwrap();
    cli(dir.path())
        .args(["cleanup", "--kill", "--port", &port.to_string()])
        .assert()
        .success();
    let current = saved(dir.path());
    assert_eq!(current["connection"], previous["connection"]);
    assert!(current["endpoint"].is_null());
    cli(dir.path())
        .args(["tabs", "list"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_disconnected"));
}

#[test]
fn cleanup_refuses_to_kill_an_unrelated_listener() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    let previous = saved(dir.path());
    cli(dir.path())
        .args(["cleanup", "--kill", "--port", &browser.port.to_string()])
        .assert()
        .failure()
        .stderr(predicate::str::contains(
            "cleanup stops only a separate profile's Chrome",
        ));
    assert_eq!(saved(dir.path()), previous);
    cli(dir.path()).args(["tabs", "list"]).assert().success();
}

#[test]
fn cached_results_cannot_hide_a_disconnected_browser() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    let scope = browser.endpoint.clone();
    drop(browser);
    seed_search_cache(dir.path(), &scope);
    cli(dir.path())
        .args(["search", "fixture", "--limit", "1"])
        .assert()
        .failure()
        .stdout(predicate::str::is_empty())
        .stderr(predicate::str::contains("browser_disconnected"));
}

const GOOGLE_LINK: &str = "https://www.google.com/goto?url=fixture";

async fn reply_google(
    socket: &mut tokio_tungstenite::WebSocketStream<tokio::net::TcpStream>,
    call: &Value,
) {
    let script = call["params"]["expression"].as_str().unwrap();
    let value = if script.starts_with("new Promise") {
        json!(true)
    } else if script.contains("redirect: 'manual'") {
        assert!(script.contains(GOOGLE_LINK));
        assert!(!script.contains("direct.example"));
        for event in redirect_events() {
            socket
                .send(Message::Text(event.to_string().into()))
                .await
                .unwrap();
        }
        json!([true])
    } else {
        json!({"blocked":false,"results":[
            {"rank":1,"url":GOOGLE_LINK,"domain":"google.com","title":"Wrapped"},
            {"rank":2,"url":"https://direct.example/","domain":"direct.example","title":"Direct"},
            {"rank":3,"url":"https://www.google.com/url?q=unresolved","domain":"google.com","title":"Unresolved"}
        ]})
    };
    let response = json!({"id":call["id"],"result":{"result":{"value":value}}});
    socket
        .send(Message::Text(response.to_string().into()))
        .await
        .unwrap();
}

fn redirect_events() -> [Value; 3] {
    [
        json!({"sessionId":"fixture-session","method":"Network.requestWillBeSent","params":{"requestId":"1","request":{"url":GOOGLE_LINK}}}),
        json!({"sessionId":"fixture-session","method":"Network.responseReceivedExtraInfo","params":{"requestId":"1","statusCode":302,"headers":{"Location":"https://www.docs.example/article"}}}),
        json!({"sessionId":"other-session","method":"Network.responseReceivedExtraInfo","params":{"requestId":"1","statusCode":302,"headers":{"Location":"https://unrelated.example/"}}}),
    ]
}

#[test]
fn google_destinations_are_resolved_before_caching() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    for cached in [false, true] {
        browser.calls.lock().unwrap().clear();
        let output = cli(dir.path())
            .args(["search", "redirect-fixture", "--limit", "3", "--json"])
            .output()
            .unwrap();
        let response = stdout_json(&output);
        let results = &response["search"]["results"];
        assert_eq!(
            results[0],
            json!({"rank":1,"title":"Wrapped","url":"https://www.docs.example/article","domain":"docs.example"})
        );
        assert_eq!(results[1]["url"], "https://direct.example/");
        assert_eq!(results[2]["url"], "https://www.google.com/url?q=unresolved");
        let calls = browser.calls.lock().unwrap();
        for method in ["Network.enable", "Network.disable"] {
            assert_eq!(
                calls.iter().filter(|call| call["method"] == method).count(),
                usize::from(!cached)
            );
        }
    }
}

const VERIFICATION_URL: &str = "https://www.google.com/sorry/index?continue=fixture";

/// A Google results page that redirects to verification while it is being read.
/// Chrome answers the interrupted evaluation with an error, then runs later
/// ones in the verification page.
struct VerificationRedirect {
    interrupts_wait: bool,
    interrupts_forever: bool,
    redirected: bool,
}

impl VerificationRedirect {
    fn for_url(url: &Value) -> Option<Self> {
        let query = url
            .as_str()?
            .strip_prefix("https://www.google.com/search?q=verify-")?;
        Some(Self {
            interrupts_wait: query != "during-read",
            interrupts_forever: query == "forever",
            redirected: false,
        })
    }

    fn evaluate(&mut self, call: &Value) -> Value {
        let waiting = call["params"]["expression"]
            .as_str()
            .unwrap()
            .starts_with("new Promise");
        if self.interrupts_forever || (!self.redirected && waiting == self.interrupts_wait) {
            self.redirected = true;
            return json!({"id":call["id"],"error":{"code":-32000,"message":"Inspected target navigated or closed"}});
        }
        let value = if waiting {
            json!(true)
        } else {
            json!({"url":VERIFICATION_URL,"title":"Verification","results":[],"blocked":true})
        };
        json!({"id":call["id"],"result":{"result":{"value":value}}})
    }
}

#[test]
fn google_verification_redirect_is_reported_as_blocked() {
    for query in ["verify-during-wait", "verify-during-read"] {
        let dir = TempDir::new().unwrap();
        let browser = Browser::start(true);
        let output = cli(dir.path())
            .args(["--cdp", &browser.endpoint])
            .args(["search", query, "--engine", "google", "--json"])
            .output()
            .unwrap();
        assert!(
            output.status.success(),
            "{query}: {}",
            String::from_utf8_lossy(&output.stderr)
        );
        assert_eq!(
            stdout_json(&output),
            json!({"ok":true,"query":query,"engine":"google","search":{
                "url":VERIFICATION_URL,"title":"Verification","results":[],"blocked":true
            }})
        );
        let calls = browser.calls.lock().unwrap();
        assert_eq!(
            calls
                .iter()
                .filter(|call| call["method"] == "Page.navigate")
                .count(),
            1,
            "{query}: a verification page must not trigger another search"
        );
        assert!(!dir.path().join("cache").exists(), "{query}: never cached");
    }
}

#[test]
fn endless_search_redirects_stop_at_the_timeout() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    let started = std::time::Instant::now();
    cli(dir.path())
        .args(["--cdp", &browser.endpoint])
        .args(["search", "verify-forever", "--engine", "google", "--json"])
        .assert()
        .failure()
        .stdout("")
        .stderr(predicate::str::contains("\"code\":\"timeout\""));
    assert!(started.elapsed() < Duration::from_secs(5));
}

fn seed_search_cache(dir: &Path, scope: &str) {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for byte in scope
        .bytes()
        .chain([0])
        .chain("google".bytes())
        .chain([0])
        .chain("fixture".bytes())
    {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    let cache = dir.join("cache");
    std::fs::create_dir(&cache).unwrap();
    std::fs::write(cache.join(format!("{hash:016x}.json")), json!({
        "scope":scope,"engine":"google","query":"fixture",
        "search":{"blocked":false,"results":[{"rank":1,"title":"Fixture","url":"https://example.com/","domain":"example.com","snippet":"Fixture"}]}
    }).to_string()).unwrap();
}

#[test]
fn live_cache_hit_verifies_browser_without_attaching_or_creating_a_tab() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    seed_search_cache(dir.path(), &browser.endpoint);
    browser.calls.lock().unwrap().clear();
    cli(dir.path())
        .args(["search", "fixture", "--limit", "1"])
        .assert()
        .success()
        .stdout(predicate::str::contains("Fixture"));
    let calls = browser.calls.lock().unwrap();
    assert_eq!(
        calls.len(),
        1,
        "cache hits need only a live browser check: {calls:?}"
    );
    assert_eq!(calls[0]["method"], "Browser.getVersion");
    drop(calls);
    cli(dir.path())
        .args(["--target", "missing", "search", "fixture", "--limit", "1"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("target_not_found"));
}

#[cfg(unix)]
#[test]
fn approved_session_is_private_serializes_commands_and_disconnect_keeps_chrome_open() {
    use std::os::unix::fs::PermissionsExt;
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let browser = Browser::start(true);
    browser.write_profile(profile.path());
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    let state = saved(dir.path());
    let socket_dir = std::path::PathBuf::from(state["session"]["directory"].as_str().unwrap());
    assert_eq!(
        std::fs::metadata(&socket_dir).unwrap().permissions().mode() & 0o777,
        0o700
    );
    for socket in ["cdp", "control"] {
        assert_eq!(
            std::fs::metadata(socket_dir.join(socket))
                .unwrap()
                .permissions()
                .mode()
                & 0o777,
            0o600
        );
    }
    thread::scope(|scope| {
        for _ in 0..4 {
            let config = dir.path();
            scope.spawn(move || {
                cli(config).args(["eval", "1"]).assert().success();
            });
        }
    });
    assert_eq!(browser.connections.load(Ordering::SeqCst), 1);
    let calls = browser.calls.lock().unwrap();
    assert_eq!(
        calls
            .iter()
            .filter(|call| call["method"] == "Target.createTarget")
            .count(),
        1
    );
    let mut ids = std::collections::HashSet::new();
    assert!(
        calls
            .iter()
            .all(|call| ids.insert(call["id"].as_u64().unwrap()))
    );
    drop(calls);
    cli(dir.path())
        .arg("disconnect")
        .assert()
        .success()
        .stdout(predicate::str::contains("\"browserClosed\":false"));
    cli(dir.path())
        .args(["tabs", "list"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_disconnected"));
    cli(dir.path()).arg("disconnect").assert().success();
    assert_eq!(browser.connections.load(Ordering::SeqCst), 1);
    assert!(
        browser
            .calls
            .lock()
            .unwrap()
            .iter()
            .all(|call| call["method"] != "Browser.close")
    );
    // The browser is still listening; only another explicit connect reauthorizes.
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    assert_eq!(browser.connections.load(Ordering::SeqCst), 2);
    cli(dir.path()).arg("disconnect").assert().success();
}

#[cfg(unix)]
#[test]
fn old_existing_selection_never_silently_creates_a_new_connection() {
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let browser = Browser::start(true);
    browser.write_profile(profile.path());
    let old = json!({"endpoint":browser.endpoint,"target_id":null,"connection":{"mode":"existing","profile":profile.path()}});
    std::fs::write(dir.path().join("config.json"), old.to_string()).unwrap();
    cli(dir.path())
        .args(["tabs", "list"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_disconnected"));
    assert_eq!(browser.connections.load(Ordering::SeqCst), 0);
    assert_eq!(saved(dir.path()), old);
}

#[cfg(unix)]
#[test]
fn abandoned_setup_closes_approval_instead_of_leaving_an_orphan_helper() {
    let dir = TempDir::new().unwrap();
    let socket_dir = dir.path().join("session");
    std::fs::create_dir(&socket_dir).unwrap();
    let browser = Browser::start(true);
    let boot =
        json!({"session":{"directory":socket_dir,"endpoint":browser.endpoint},"timeout_ms":500});
    cli(dir.path())
        .arg("__browser-session")
        .write_stdin(format!("{boot}\n"))
        .assert()
        .success()
        .stdout(predicate::str::contains("\"ok\":true"));
    assert!(!socket_dir.exists());
    // EOF instead of the parent's commit released the sole upstream socket.
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    assert_eq!(browser.connections.load(Ordering::SeqCst), 2);
}

#[cfg(unix)]
#[test]
fn approval_rejection_keeps_previous_choice_and_uses_its_own_error_code() {
    use std::io::{Read, Write};
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let previous = Browser::start(true);
    cli(dir.path())
        .args(["connect", &previous.endpoint])
        .assert()
        .success();
    let state = saved(dir.path());
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    std::fs::write(
        profile.path().join("DevToolsActivePort"),
        format!(
            "{}\n/devtools/browser/rejected\n",
            listener.local_addr().unwrap().port()
        ),
    )
    .unwrap();
    let worker = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        stream
            .set_read_timeout(Some(Duration::from_secs(2)))
            .unwrap();
        let mut request = [0; 4096];
        assert!(stream.read(&mut request).unwrap() > 0);
        stream
            .write_all(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n")
            .unwrap();
    });
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_approval_denied"));
    worker.join().unwrap();
    assert_eq!(saved(dir.path()), state);
    cli(dir.path()).args(["tabs", "list"]).assert().success();
}

#[test]
fn concurrent_selection_changes_fail_without_overwriting_state() {
    let dir = TempDir::new().unwrap();
    let lock = std::fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(dir.path().join("selection.lock"))
        .unwrap();
    lock.lock().unwrap();
    cli(dir.path())
        .arg("disconnect")
        .assert()
        .failure()
        .stderr(predicate::str::contains("browser_busy"));
    assert!(!dir.path().join("config.json").exists());
}

#[cfg(unix)]
#[test]
fn late_replies_never_cross_commands_and_disconnect_interrupts_an_active_lease() {
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let browser = Browser::start(true);
    browser.write_profile(profile.path());
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    let state = saved(dir.path());
    let socket_path =
        std::path::Path::new(state["session"]["directory"].as_str().unwrap()).join("cdp");
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap()
        .block_on(async {
            let raw = tokio::net::UnixStream::connect(&socket_path).await.unwrap();
            let (mut first, _) = tokio_tungstenite::client_async("ws://localhost/session", raw)
                .await
                .unwrap();
            first
                .send(Message::Text(
                    json!({"id":1,"method":"Fixture.delay","params":{}})
                        .to_string()
                        .into(),
                ))
                .await
                .unwrap();
            first.close(None).await.unwrap();
            drop(first);
            let raw = tokio::net::UnixStream::connect(&socket_path).await.unwrap();
            let (mut second, _) = tokio_tungstenite::client_async("ws://localhost/session", raw)
                .await
                .unwrap();
            second
                .send(Message::Text(
                    json!({"id":1,"method":"Browser.getVersion","params":{}})
                        .to_string()
                        .into(),
                ))
                .await
                .unwrap();
            let response = tokio::time::timeout(Duration::from_secs(2), second.next())
                .await
                .unwrap()
                .unwrap()
                .unwrap();
            let value: Value = serde_json::from_str(response.to_text().unwrap()).unwrap();
            assert_eq!(value["result"]["product"], "Chrome/144.fixture");
            assert!(value["result"].get("stale").is_none());
            second
                .send(Message::Text(
                    json!({"id":2,"method":"Fixture.delay","params":{}})
                        .to_string()
                        .into(),
                ))
                .await
                .unwrap();
            cli(dir.path()).arg("disconnect").assert().success();
            let closed = tokio::time::timeout(Duration::from_secs(2), second.next())
                .await
                .unwrap();
            assert!(matches!(
                closed,
                None | Some(Err(_) | Ok(Message::Close(_)))
            ));
        });
    assert_eq!(browser.connections.load(Ordering::SeqCst), 1);
    assert!(
        browser
            .calls
            .lock()
            .unwrap()
            .iter()
            .all(|call| call["method"] != "Browser.close")
    );
}

#[cfg(unix)]
#[test]
fn abandoned_requests_do_not_exhaust_the_approved_helpers_request_budget() {
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let browser = Browser::start(true);
    browser.write_profile(profile.path());
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    let state = saved(dir.path());
    let socket_path = Path::new(state["session"]["directory"].as_str().unwrap()).join("cdp");
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap()
        .block_on(async {
            tokio::time::timeout(Duration::from_secs(10), async {
                // More than the helper's 128-request limit, across independent
                // canceled commands. The fake browser never answers any of them.
                for _ in 0..160 {
                    let raw = tokio::net::UnixStream::connect(&socket_path).await.unwrap();
                    let (mut socket, _) =
                        tokio_tungstenite::client_async("ws://localhost/session", raw)
                            .await
                            .unwrap();
                    socket
                        .send(Message::Text(
                            json!({"id":1,"method":"Fixture.never","params":{}})
                                .to_string()
                                .into(),
                        ))
                        .await
                        .unwrap();
                    socket.close(None).await.unwrap();
                }
            })
            .await
            .expect("canceled leases must release promptly");
        });
    cli(dir.path()).args(["tabs", "list"]).assert().success();
    assert_eq!(browser.connections.load(Ordering::SeqCst), 1);
    assert_eq!(
        browser
            .calls
            .lock()
            .unwrap()
            .iter()
            .filter(|call| call["method"] == "Fixture.never")
            .count(),
        160
    );
    cli(dir.path()).arg("disconnect").assert().success();
}

#[cfg(unix)]
#[test]
fn abandoned_attach_reply_is_detached_without_reaching_the_next_lease() {
    let dir = TempDir::new().unwrap();
    let profile = TempDir::new().unwrap();
    let browser = Browser::start(true);
    browser.write_profile(profile.path());
    cli(dir.path())
        .args(["connect", "--existing", "--profile"])
        .arg(profile.path())
        .assert()
        .success();
    let state = saved(dir.path());
    let socket_path = Path::new(state["session"]["directory"].as_str().unwrap()).join("cdp");
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap()
        .block_on(async {
            tokio::time::timeout(Duration::from_secs(5), async {
                let raw = tokio::net::UnixStream::connect(&socket_path).await.unwrap();
                let (mut first, _) =
                    tokio_tungstenite::client_async("ws://localhost/session", raw)
                        .await
                        .unwrap();
                first
                    .send(Message::Text(
                        json!({"id":1,"method":"Target.attachToTarget","params":{"targetId":"delayed-attach","flatten":true}})
                            .to_string()
                            .into(),
                    ))
                    .await
                    .unwrap();
                first.close(None).await.unwrap();
                drop(first);
                let raw = tokio::net::UnixStream::connect(&socket_path).await.unwrap();
                let (mut second, _) =
                    tokio_tungstenite::client_async("ws://localhost/session", raw)
                        .await
                        .unwrap();
                second
                    .send(Message::Text(
                        json!({"id":1,"method":"Browser.getVersion","params":{}})
                            .to_string()
                            .into(),
                    ))
                    .await
                    .unwrap();
                let response = second.next().await.unwrap().unwrap();
                let value: Value = serde_json::from_str(response.to_text().unwrap()).unwrap();
                assert_eq!(value["result"]["product"], "Chrome/144.fixture");
                assert!(value["result"].get("sessionId").is_none());
                second.close(None).await.unwrap();
            })
            .await
            .expect("late attach cleanup must not block the next command");
        });
    // This round trip also ensures the preceding detach has reached Chrome.
    cli(dir.path()).args(["tabs", "list"]).assert().success();
    assert!(browser.calls.lock().unwrap().iter().any(|call| {
        call["method"] == "Target.detachFromTarget" && call["params"]["sessionId"] == "late-session"
    }));
    assert_eq!(browser.connections.load(Ordering::SeqCst), 1);
    cli(dir.path()).arg("disconnect").assert().success();
}

fn stdout_json(output: &std::process::Output) -> Value {
    serde_json::from_slice(&output.stdout).unwrap()
}

#[test]
fn own_tab_profiles_keep_agents_out_of_personal_tabs_until_granted() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    cli(dir.path())
        .args(["policy", "tabs", "own"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r#""tabs":"own""#));

    cli(dir.path())
        .args(["--target", "personal-tab", "eval", "1"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("tab_not_allowed"));
    let listed = cli(dir.path()).args(["tabs", "list"]).output().unwrap();
    let listed = stdout_json(&listed);
    assert_eq!(listed["hiddenTabs"], 1);
    assert!(!listed.to_string().contains("example.com"));

    // The agent's own background tab is created, recorded and usable.
    cli(dir.path()).args(["eval", "1"]).assert().success();
    let listed = stdout_json(&cli(dir.path()).args(["tabs", "list"]).output().unwrap());
    assert_eq!(listed["tabs"][0]["targetId"], "agent-tab");

    cli(dir.path())
        .args(["tabs", "grant", "personal-tab"])
        .assert()
        .success();
    cli(dir.path())
        .args(["--target", "personal-tab", "eval", "1"])
        .assert()
        .success();
    cli(dir.path())
        .args(["tabs", "revoke", "personal-tab"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r#""revoked":true"#));
    cli(dir.path())
        .args(["--target", "personal-tab", "eval", "1"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("tab_not_allowed"));
}

#[test]
fn blocked_sites_are_never_read_or_opened() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint])
        .assert()
        .success();
    cli(dir.path())
        .args(["policy", "block", "example.com"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r#""added":["example.com"]"#));

    // A personal tab on a blocked site cannot be read, even with any-tab access.
    cli(dir.path())
        .args(["--target", "personal-tab", "snapshot"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("site_blocked"))
        .stderr(predicate::str::contains("example.com"));
    cli(dir.path())
        .args(["read", "https://example.com/private", "--new-tab"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("site_blocked"));
    // Opening a blocked site fails before the browser is asked to navigate.
    cli(dir.path())
        .args(["open", "https://www.example.com/private?id=7"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("site_blocked"))
        .stderr(predicate::str::contains("private").not());
    assert!(
        browser
            .calls
            .lock()
            .unwrap()
            .iter()
            .all(|call| call["method"] != "Page.navigate")
    );
    // Tabs on blocked sites are counted, never described.
    let listed = stdout_json(&cli(dir.path()).args(["tabs", "list"]).output().unwrap());
    assert_eq!(listed["hiddenTabs"], 1);
    assert!(!listed.to_string().contains("example.com"));
    // Browser pages stay off limits whatever the rules say.
    cli(dir.path())
        .args(["open", "chrome://settings/passwords"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("site_blocked"));
}

#[test]
fn policies_belong_to_named_profiles_and_validate_their_rules() {
    let dir = TempDir::new().unwrap();
    cli(dir.path())
        .args(["policy", "show"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("invalid_argument"));
    cli(dir.path())
        .args([
            "policy",
            "block",
            "https://Bank.com/",
            "*.bank.com",
            "--profile",
            "everyday",
        ])
        .assert()
        .success()
        .stdout(predicate::str::contains(
            r#""added":["bank.com","*.bank.com"]"#,
        ));
    cli(dir.path())
        .args(["policy", "allow", "docs.rs", "--profile", "agent"])
        .assert()
        .success();
    let everyday = stdout_json(
        &cli(dir.path())
            .args(["policy", "show", "--profile", "everyday"])
            .output()
            .unwrap(),
    );
    assert_eq!(
        everyday["policy"]["block"],
        json!(["bank.com", "*.bank.com"])
    );
    assert!(everyday["policy"].get("allow").is_none());
    cli(dir.path())
        .args(["policy", "block", "ex*mple.com", "--profile", "agent"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("invalid_argument"));
    cli(dir.path())
        .args(["policy", "block", "x.com", "--profile", "nope"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("profile_not_found"));
    cli(dir.path())
        .args(["policy", "remove", "bank.com", "--profile", "everyday"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r#""removed":["bank.com"]"#));
    cli(dir.path())
        .args(["policy", "reset", "--profile", "agent"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r#""policy":{"tabs":"all"}"#));
}

#[test]
fn profiles_are_created_listed_and_removed_without_starting_chrome() {
    let dir = TempDir::new().unwrap();
    let created = stdout_json(
        &cli(dir.path())
            .args(["profile", "create", "research"])
            .output()
            .unwrap(),
    );
    assert_eq!(created["profile"]["kind"], "managed");
    assert_eq!(created["profile"]["port"], 9323);
    assert!(
        created["profile"]["dir"]
            .as_str()
            .unwrap()
            .ends_with("profiles/research")
    );
    let second = stdout_json(
        &cli(dir.path())
            .args(["profile", "create", "work", "--port", "9500"])
            .output()
            .unwrap(),
    );
    assert_eq!(second["profile"]["port"], 9500);
    cli(dir.path())
        .args(["profile", "create", "research"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("already exists"));
    cli(dir.path())
        .args(["profile", "create", "Bad Name"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("invalid_argument"));
    cli(dir.path())
        .args(["profile", "create", "agent"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("built-in"));

    let listed = stdout_json(&cli(dir.path()).args(["profile", "list"]).output().unwrap());
    let names: Vec<&str> = listed["profiles"]
        .as_array()
        .unwrap()
        .iter()
        .map(|profile| profile["name"].as_str().unwrap())
        .collect();
    assert_eq!(names, ["everyday", "agent", "research", "work"]);
    assert_eq!(listed["active"], Value::Null);

    cli(dir.path())
        .args(["profile", "remove", "research"])
        .assert()
        .success();
    cli(dir.path())
        .args(["profile", "remove", "agent"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("built in"));
    cli(dir.path())
        .args(["profile", "use", "research"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("profile_not_found"));
    // Creating a profile never launches Chrome or changes the browser choice.
    assert!(!dir.path().join("config.json").exists());
}

#[test]
fn read_returns_only_live_target_ids_and_preserves_selection() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args(["connect", &browser.endpoint, "--target", "personal-tab"])
        .assert()
        .success();
    let previous = saved(dir.path());
    for (flags, expected) in [
        (&[][..], Some("personal-tab")),
        (&["--new-tab"][..], None),
        (&["--new-tab", "--keep-tab"][..], Some("agent-tab")),
    ] {
        browser.calls.lock().unwrap().clear();
        let output = cli(dir.path())
            .args(["read", "https://example.org/", "--format", "json"])
            .args(flags)
            .output()
            .unwrap();
        let result = stdout_json(&output);
        assert_eq!(result["page"]["fixture"], true);
        assert_eq!(
            result.get("targetId"),
            expected.map(|id| json!(id)).as_ref()
        );
        assert_eq!(saved(dir.path()), previous);
        let calls = browser.calls.lock().unwrap();
        let created = calls.iter().find(|c| c["method"] == "Target.createTarget");
        assert_eq!(created.is_some(), !flags.is_empty());
        if let Some(tab) = created {
            assert_eq!(tab["params"]["background"], true);
            assert!(
                !calls
                    .iter()
                    .any(|c| c["params"]["targetId"] == "personal-tab")
            );
        }
        let closed = calls.iter().find(|c| c["method"] == "Target.closeTarget");
        assert_eq!(closed.is_some(), expected.is_none());
        if let Some(tab) = closed {
            assert_eq!(tab["params"]["targetId"], "agent-tab");
        }
    }
    cli(dir.path())
        .args(["policy", "tabs", "own"])
        .assert()
        .success();
    cli(dir.path())
        .args(["read", "--target", "agent-tab", "--format", "json"])
        .assert()
        .success()
        .stdout(predicate::str::contains(r#""targetId":"agent-tab""#));
}

#[test]
fn failed_read_closes_even_a_requested_keep_tab() {
    let dir = TempDir::new().unwrap();
    let browser = Browser::start(true);
    cli(dir.path())
        .args([
            "--cdp",
            &browser.endpoint,
            "read",
            "https://failed.test/",
            "--new-tab",
            "--keep-tab",
        ])
        .assert()
        .failure()
        .stderr(predicate::str::contains("navigation failed"));
    let calls = browser.calls.lock().unwrap();
    assert_eq!(
        calls
            .iter()
            .filter(|c| c["method"] == "Target.createTarget")
            .count(),
        1
    );
    assert!(
        calls
            .iter()
            .any(|c| c["method"] == "Target.closeTarget" && c["params"]["targetId"] == "agent-tab")
    );
}
