use serde_json::Value;

pub fn string(value: &str) -> String {
    serde_json::to_string(value).expect("string serialization cannot fail")
}

pub fn snapshot(all: bool, limit: usize) -> String {
    format!(
        r#"(() => {{
const all = {all};
const limit = {limit};
const visible = (el) => {{
  const style = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return style && style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
}};
const roleOf = (el) => el.getAttribute('role') || (el.tagName || '').toLowerCase();
const textOf = (el) => (el.innerText || el.textContent || el.getAttribute('aria-label') || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 240);
const selector = all ? 'a,button,input,textarea,select,[role],h1,h2,h3,main,nav,form' : 'a,button,input,textarea,select,[role=button],[role=link],[contenteditable=true]';
let index = 1;
const elements = Array.from(document.querySelectorAll(selector)).filter(visible).slice(0, limit).map((el) => {{
  const ref = `e${{index++}}`;
  el.setAttribute('data-local-browser-ref', ref);
  const rect = el.getBoundingClientRect();
  return {{
    ref: `@${{ref}}`,
    role: roleOf(el),
    text: textOf(el),
    tag: el.tagName.toLowerCase(),
    href: el.href || null,
    value: 'value' in el ? el.value : null,
    bounds: {{ x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }}
  }};
}});
return {{ url: location.href, title: document.title, elements }};
}})()"#
    )
}

pub fn resolve_target(target: &str) -> String {
    if let Some(stripped) = target.strip_prefix('@') {
        format!(
            "[data-local-browser-ref=\"{}\"]",
            stripped.replace('"', "\\\"")
        )
    } else {
        target.to_owned()
    }
}

pub fn click(target: &str) -> String {
    let selector = resolve_target(target);
    format!(
        r#"(() => {{
const el = document.querySelector({});
if (!el) throw new Error('element not found');
el.scrollIntoView({{ block: 'center', inline: 'center' }});
el.click();
return {{ clicked: true, target: {} }};
}})()"#,
        string(&selector),
        string(target)
    )
}

pub fn fill(target: &str, value: &str, append: bool) -> String {
    let selector = resolve_target(target);
    format!(
        r#"(() => {{
const el = document.querySelector({});
if (!el) throw new Error('element not found');
el.focus();
if ('value' in el) {{
  el.value = {} ? el.value + {} : {};
  el.dispatchEvent(new InputEvent('input', {{ bubbles: true, inputType: 'insertText', data: {} }}));
  el.dispatchEvent(new Event('change', {{ bubbles: true }}));
}} else {{
  document.execCommand('insertText', false, {});
}}
return {{ value: 'value' in el ? el.value : el.textContent }};
}})()"#,
        string(&selector),
        append,
        string(value),
        string(value),
        string(value),
        string(value)
    )
}

pub fn hover(target: &str) -> String {
    let selector = resolve_target(target);
    format!(
        r#"(() => {{
const el = document.querySelector({});
if (!el) throw new Error('element not found');
el.dispatchEvent(new MouseEvent('mouseover', {{ bubbles: true }}));
return {{ hovered: true }};
}})()"#,
        string(&selector)
    )
}

pub fn select(target: &str, value: &str) -> String {
    let selector = resolve_target(target);
    format!(
        r#"(() => {{
const el = document.querySelector({});
if (!el) throw new Error('element not found');
el.value = {};
el.dispatchEvent(new Event('input', {{ bubbles: true }}));
el.dispatchEvent(new Event('change', {{ bubbles: true }}));
return {{ value: el.value }};
}})()"#,
        string(&selector),
        string(value)
    )
}

pub fn scroll(direction: &str, amount: i64, target: Option<&str>) -> String {
    let (dx, dy) = match direction {
        "up" => (0, -amount),
        "left" => (-amount, 0),
        "right" => (amount, 0),
        _ => (0, amount),
    };
    let selector = target.map(resolve_target);
    format!(
        r#"(() => {{
const el = {};
(el || window).scrollBy({}, {});
return {{ x: window.scrollX, y: window.scrollY }};
}})()"#,
        selector.as_deref().map_or_else(
            || "null".to_owned(),
            |s| { format!("document.querySelector({})", string(s)) }
        ),
        dx,
        dy
    )
}

pub fn readable() -> &'static str {
    r#"(() => {
const text = (node) => (node && (node.innerText || node.textContent) || '').trim().replace(/\n{3,}/g, '\n\n');
const meta = (name) => document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.content || null;
const preferred = document.querySelector('article, main, [role=main]');
const main = preferred && text(preferred) ? preferred : document.body;
const headings = Array.from(main.querySelectorAll('h1,h2,h3')).slice(0, 50).map(h => ({ level: h.tagName.toLowerCase(), text: text(h) }));
const links = Array.from(main.querySelectorAll('a[href]')).slice(0, 100).map(a => ({ text: text(a).slice(0, 120), url: a.href }));
return { url: location.href, title: document.title, description: meta('description') || meta('og:description'), text: text(main), headings, links };
})()"#
}

pub fn rendered_html() -> &'static str {
    "document.documentElement.outerHTML"
}

pub fn search_ready(query: &str, requested_results: usize) -> String {
    format!(
        r#"(() => {{
const search = {};
const onQuery = new URL(location.href).searchParams.get('q') === {};
if (search.blocked) return true;
if (!onQuery) return false;
const count = search.results.length;
if (count >= {}) return true;
if (count === 0 && !/did not match any documents|no results found|there are no results for|couldn't find any results|no results for/i.test(document.body?.innerText || '')) return false;
// A completed, settled page may legitimately contain fewer results or none.
// Keep this state document-local, so navigation cannot reuse an old count.
const key = Symbol.for('lsearch.search.readiness');
const now = performance.now();
const previous = globalThis[key];
if (!previous || previous.url !== location.href || previous.count !== count || document.readyState !== 'complete') {{
  globalThis[key] = {{ url: location.href, count, since: now }};
  return false;
}}
return now - previous.since >= 250;
}})()"#,
        search_results(),
        string(query),
        requested_results
    )
}

pub fn search_results() -> &'static str {
    r#"(() => {
const clean = (s) => (s || '').trim().replace(/\s+/g, ' ');
const abs = (href) => { try { return new URL(href, location.href).href; } catch { return null; } };
const normalizeSearchUrl = (href) => {
  const url = abs(href);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const uddg = parsed.searchParams.get('uddg');
    if (/(^|\.)duckduckgo\.com$/i.test(parsed.hostname) && uddg) return new URL(uddg).href;
    const bingTarget = parsed.searchParams.get('u');
    if (/(^|\.)bing\.com$/i.test(parsed.hostname) && /\/ck\/a/i.test(parsed.pathname) && bingTarget?.startsWith('a1')) {
      const encoded = bingTarget.slice(2).replace(/-/g, '+').replace(/_/g, '/');
      const decoded = new TextDecoder().decode(Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')), c => c.charCodeAt(0)));
      return new URL(decoded).href;
    }
  } catch {}
  return url;
};
const current = new URL(location.href);
const isGoogleSearch = /(^|\.)google\.[a-z.]+$/i.test(current.hostname) && current.pathname === '/search';
const isBingSearch = /(^|\.)bing\.com$/i.test(current.hostname) && current.pathname === '/search';
const isBraveSearch = current.hostname === 'search.brave.com' && current.pathname === '/search';
const isDuckDuckGoSearch = /(^|\.)duckduckgo\.com$/i.test(current.hostname) && current.pathname.startsWith('/html');
const resultLinks = isGoogleSearch
  ? Array.from(document.querySelectorAll('a h3')).map(h => h.closest('a'))
  : isBingSearch
    ? document.querySelectorAll('li.b_algo h2 a')
    : isBraveSearch
      ? document.querySelectorAll('.snippet[data-type="web"] a.l1')
      : isDuckDuckGoSearch
        ? document.querySelectorAll('.result__a')
        : [];
const candidates = Array.from(resultLinks).map((a) => {
  const url = normalizeSearchUrl(a.href);
  const title = clean(a.querySelector('h3, .title')?.innerText || a.innerText || a.textContent);
  if (!url || !title || title.length < 3) return null;
  const destination = new URL(url);
  if (!['http:', 'https:'].includes(destination.protocol)) return null;
  if (destination.hostname === current.hostname && /^\/(?:search|copilotsearch|html)?\/?$/.test(destination.pathname)) return null;
  const container = a.closest('.snippet[data-type="web"], .result, li.b_algo, div.MjjYud, article') || a.parentElement;
  const snippetNode = container?.querySelector('.VwiC3b, [data-sncf], .b_caption p, .b_snippet, .content, .snippet-description, .result__snippet');
  const snippet = clean(snippetNode?.innerText || container?.innerText || '').replace(title, '').slice(0, 500);
  return { title, url, snippet, domain: new URL(url).hostname.replace(/^www\./, '') };
}).filter(Boolean);
const seen = new Set();
const results = [];
for (const item of candidates) {
  if (seen.has(item.url)) continue;
  seen.add(item.url);
  results.push({ rank: results.length + 1, ...item });
}
// Result titles and query text can legitimately discuss CAPTCHAs. A usable
// result page takes precedence; only inspect challenge text when no results exist.
const challengeForm = document.querySelector('form[action*="/sorry/"], #captcha-form, #challenge-form, #anomaly-modal, .anomaly-modal, iframe[src*="recaptcha"], iframe[src*="hcaptcha"]');
const pageText = results.length ? '' : (document.body?.innerText || '');
const challengeText = /our systems have detected unusual traffic|verify(?:ing)? (?:you are|you're) (?:a human|not a bot)|solve the challenge|following challenge|select all squares|drag the slider|one last step/i.test(pageText);
const blocked = results.length === 0 && Boolean(challengeForm || challengeText || current.pathname.startsWith('/sorry/'));
return { url: location.href, title: document.title, results, blocked };
})()"#
}

pub(super) fn google_redirects(urls: &[String]) -> String {
    format!(
        r#"Promise.all({}.map((u) => fetch(u, {{ redirect: 'manual', credentials: 'include' }}).then(() => true, () => false)))"#,
        serde_json::json!(urls)
    )
}

pub fn map_links() -> &'static str {
    r#"(() => {
const clean = (s) => (s || '').trim().replace(/\s+/g, ' ');
const links = Array.from(document.querySelectorAll('a[href]')).map((a) => {
  try {
    const url = new URL(a.href, location.href);
    url.hash = '';
    return { url: url.href, text: clean(a.innerText || a.textContent).slice(0, 160) };
  } catch {
    return null;
  }
}).filter(Boolean);
const seen = new Set();
return {
  url: location.href,
  title: document.title,
  links: links.filter((link) => {
    if (seen.has(link.url)) return false;
    seen.add(link.url);
    return true;
  })
};
})()"#
}

pub fn extract(selector: &str, fields: &[Field], limit: usize) -> String {
    let fields_json = serde_json::to_string(fields).expect("fields serialize");
    format!(
        r#"(() => {{
const selector = {};
const fields = {};
const clean = (s) => (s || '').trim().replace(/\s+/g, ' ');
const valueFor = (root, spec) => {{
  const el = spec.selector ? root.querySelector(spec.selector) : root;
  if (!el) return null;
  if (spec.source === 'text') return clean(el.innerText || el.textContent);
  if (spec.source === 'html') return el.innerHTML;
  if (spec.source === 'href') return el.href || el.getAttribute('href');
  if (spec.source === 'src') return el.src || el.getAttribute('src');
  if (spec.source.startsWith('@')) return el.getAttribute(spec.source.slice(1));
  return el.getAttribute(spec.source);
}};
return Array.from(document.querySelectorAll(selector)).slice(0, {}).map((root, i) => {{
  const out = {{ index: i }};
  for (const field of fields) out[field.name] = valueFor(root, field);
  return out;
}});
}})()"#,
        string(selector),
        fields_json,
        limit
    )
}

#[derive(Debug, serde::Serialize)]
pub struct Field {
    pub name: String,
    pub selector: Option<String>,
    pub source: String,
}

pub fn parse_field(input: &str) -> Result<Field, String> {
    let Some((name, spec)) = input.split_once('=') else {
        return Err(format!("field must be name=source: {input}"));
    };
    let (selector, source) = spec
        .split_once("=>")
        .map_or((None, spec), |(selector, source)| {
            (Some(selector.to_owned()), source)
        });
    Ok(Field {
        name: name.to_owned(),
        selector,
        source: source.to_owned(),
    })
}

pub fn browser_fetch(url: &str, method: &str, headers: &Value, body: Option<&str>) -> String {
    format!(
        r#"(async () => {{
const response = await fetch({}, {{ method: {}, headers: {}, body: {} }});
const text = await response.text();
return {{
  url: response.url,
  status: response.status,
  statusText: response.statusText,
  headers: Object.fromEntries(response.headers.entries()),
  text
}};
}})()"#,
        string(url),
        string(method),
        headers,
        body.map_or_else(|| "undefined".to_owned(), string)
    )
}

#[cfg(test)]
mod tests {
    use super::{readable, search_ready, search_results};

    #[test]
    fn readable_falls_back_when_preferred_container_is_empty() {
        let script = readable();

        assert!(script.contains("preferred && text(preferred) ? preferred : document.body"));
    }

    #[test]
    fn search_results_detects_verification_challenges() {
        let script = search_results();

        assert!(script.contains("solve the challenge"));
        assert!(script.contains("following challenge"));
        assert!(script.contains("drag the slider"));
        assert!(script.contains("one last step"));
        assert!(script.contains("current.hostname === 'search.brave.com'"));
        assert!(script.contains(".snippet[data-type=\"web\"] a.l1"));
        assert!(script.contains("li.b_algo h2 a"));
        assert!(script.contains(".result__a"));
        assert!(script.contains("bingTarget?.startsWith('a1')"));
    }

    #[test]
    fn search_ready_waits_for_results_or_an_engine_challenge() {
        let script = search_ready("rust browser", 3);

        assert!(script.contains("rust browser"));
        assert!(script.contains("li.b_algo h2 a"));
        assert!(script.contains(">= 3"));
        assert!(script.contains("following challenge"));
    }
}
