use thiserror::Error;

/// Error type returned by the CLI's stable agent-facing interface.
#[derive(Debug, Error)]
pub enum Error {
    #[error(
        "no supported browser endpoint was found. Turn on remote debugging at chrome://inspect/#remote-debugging or pass --cdp"
    )]
    BrowserNotFound,

    #[error(
        "choose a browser first. Run lsearch connect --existing to use your everyday Chrome with its approval, or lsearch connect --managed to use a separate profile"
    )]
    BrowserNotConfigured,

    #[error("the selected browser is disconnected. {0}. lsearch did not open another browser")]
    BrowserDisconnected(String),

    #[error(
        "Chrome approval did not finish within {timeout_ms}ms. Run lsearch connect --existing again and choose Allow in Chrome. No connection was saved"
    )]
    BrowserApprovalTimeout { timeout_ms: u64 },

    #[error(
        "Chrome refused the debugging connection. Run lsearch connect --existing again and choose Allow in Chrome. No connection was saved"
    )]
    BrowserApprovalDenied,

    #[error(
        "lsearch could not connect to Chrome: {0}. Run lsearch connect --existing again. No connection was saved"
    )]
    BrowserConnectionFailed(String),

    #[error(
        "another command is using this browser connection. Retry when it finishes or raise --timeout"
    )]
    BrowserBusy,

    #[error("update check failed: {0}")]
    UpdateCheck(String),

    #[error("browser target not found: {0}")]
    TargetNotFound(String),

    #[error(
        "{site} is off limits in this profile because {rule}. Tell the user and do not try to reach it another way. Change `lsearch policy` only if the user asks"
    )]
    SiteBlocked { site: String, rule: String },

    #[error(
        "lsearch did not open tab {0}, and this profile lets agents use only their own tabs. Open one with `lsearch tabs new` or ask the user to run `lsearch tabs grant {0}`"
    )]
    TabNotAllowed(String),

    #[error("no profile named {0}. Run `lsearch profile list` to see profiles")]
    ProfileNotFound(String),

    #[error("{backend} does not support {feature}")]
    Unsupported { backend: String, feature: String },

    #[error("browser protocol error in {method}: {message}")]
    Protocol { method: String, message: String },

    #[error("browser operation timed out after {timeout_ms}ms: {operation}")]
    Timeout { operation: String, timeout_ms: u64 },

    #[error("invalid argument: {0}")]
    InvalidArgument(String),

    #[error("browser JavaScript failed: {0}")]
    JavaScript(String),

    #[error("I/O error at {path}: {source}")]
    Io {
        path: String,
        #[source]
        source: std::io::Error,
    },

    #[error(transparent)]
    Json(#[from] serde_json::Error),

    #[error(transparent)]
    Url(#[from] url::ParseError),

    #[error("HTTP request failed for {url}: {message}")]
    Http { url: String, message: String },

    #[error(transparent)]
    WebSocket(#[from] tokio_tungstenite::tungstenite::Error),
}

impl Error {
    /// Returns a stable machine-readable failure code.
    #[must_use]
    pub fn code(&self) -> &'static str {
        match self {
            Self::BrowserNotFound => "browser_not_found",
            Self::BrowserNotConfigured => "browser_not_configured",
            Self::BrowserDisconnected(_) => "browser_disconnected",
            Self::BrowserApprovalTimeout { .. } => "browser_approval_timeout",
            Self::BrowserApprovalDenied => "browser_approval_denied",
            Self::BrowserConnectionFailed(_) => "browser_connection_failed",
            Self::BrowserBusy => "browser_busy",
            Self::UpdateCheck(_) => "update_check_failed",
            Self::TargetNotFound(_) => "target_not_found",
            Self::SiteBlocked { .. } => "site_blocked",
            Self::TabNotAllowed(_) => "tab_not_allowed",
            Self::ProfileNotFound(_) => "profile_not_found",
            Self::Unsupported { .. } => "unsupported",
            Self::Protocol { .. } => "protocol_error",
            Self::Timeout { .. } => "timeout",
            Self::InvalidArgument(_) => "invalid_argument",
            Self::JavaScript(_) => "javascript_error",
            Self::Io { .. } => "io_error",
            Self::Json(_) => "json_error",
            Self::Url(_) => "url_error",
            Self::Http { .. } => "http_error",
            Self::WebSocket(_) => "websocket_error",
        }
    }
}

pub type Result<T> = std::result::Result<T, Error>;

/// Adds a file path to an [`std::io::Error`].
pub trait IoContext<T> {
    /// Converts an I/O result into the CLI's typed error.
    ///
    /// # Errors
    /// Returns [`Error::Io`] when the underlying operation fails.
    fn at(self, path: impl Into<String>) -> Result<T>;
}

impl<T> IoContext<T> for std::io::Result<T> {
    fn at(self, path: impl Into<String>) -> Result<T> {
        let path = path.into();
        self.map_err(|source| Error::Io { path, source })
    }
}
