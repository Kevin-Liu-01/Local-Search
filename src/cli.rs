use std::{ffi::OsString, path::PathBuf};

use clap::{
    Args, CommandFactory, Parser, Subcommand, ValueEnum, builder::NonEmptyStringValueParser,
};

/// A local browser API for agents.
#[derive(Debug, Parser)]
#[command(
    name = "lsearch",
    version,
    about,
    long_about = None,
    override_usage = "lsearch [OPTIONS] <QUERY>... [SEARCH OPTIONS]\n       lsearch [OPTIONS] <COMMAND>"
)]
pub struct Cli {
    /// CDP port, HTTP endpoint or browser WebSocket URL.
    #[arg(long, global = true, env = "LOCAL_SEARCH_CDP")]
    pub cdp: Option<String>,

    /// Browser transport to use.
    #[arg(long, global = true, value_enum, default_value_t = BrowserKind::Auto)]
    pub browser: BrowserKind,

    /// Existing browser target id to control.
    #[arg(long, global = true)]
    pub target: Option<String>,

    /// Timeout for browser operations in milliseconds.
    #[arg(long, global = true, default_value_t = 15_000)]
    pub timeout: u64,

    /// Pretty-print JSON output.
    #[arg(long, global = true)]
    pub pretty: bool,

    /// Force JSON search output in an interactive terminal.
    #[arg(long, global = true)]
    pub json: bool,

    #[command(subcommand)]
    pub command: Option<Command>,
}

impl Cli {
    /// Parses arguments, reading anything that does not start with a command as a search.
    pub fn parse_or_search(args: impl IntoIterator<Item = OsString>) -> Self {
        Self::parse_from(with_search_command(args.into_iter().collect()))
    }
}

/// Puts `search` before the first argument that is neither a global option nor a command.
fn with_search_command(mut args: Vec<OsString>) -> Vec<OsString> {
    let mut cli = Cli::command();
    cli.build();
    let mut index = 1;
    while let Some(arg) = args.get(index) {
        let text = arg.to_string_lossy();
        if matches!(&*text, "-h" | "--help" | "-V" | "--version")
            || cli.find_subcommand(&*text).is_some()
        {
            return args;
        }
        let (flag, has_value) = match text.split_once('=') {
            Some((flag, _)) => (flag, true),
            None => (&*text, false),
        };
        let global = flag.strip_prefix("--").and_then(|name| {
            cli.get_arguments()
                .find(|option| option.get_long() == Some(name))
        });
        let Some(option) = global else {
            args.insert(index, "search".into());
            return args;
        };
        index += 1 + usize::from(option.get_action().takes_values() && !has_value);
    }
    args
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, ValueEnum)]
pub enum BrowserKind {
    Auto,
    Chromium,
    Safari,
}

#[derive(Debug, Subcommand)]
pub enum Command {
    /// Check for a newer release without installing it or opening a browser.
    UpdateCheck,
    /// Show supported browsers, debugging endpoints and the saved browser choice.
    Doctor,
    /// Choose your everyday Chrome or a separate profile.
    Connect(ConnectArgs),
    /// End lsearch access to the browser. Chrome stays open.
    Disconnect,
    #[command(name = "__browser-session", hide = true)]
    BrowserSession,
    /// Start a separate Chrome profile that needs no approval prompt.
    Launch(LaunchArgs),
    /// Show the separate profile's Chrome processes. Add --kill to stop them.
    Cleanup(CleanupArgs),
    /// Search the web in your browser and return ranked results.
    Search(SearchArgs),
    /// List the links on a site.
    Map(MapArgs),
    /// Open a URL in the current tab.
    Open(OpenArgs),
    /// Read the main content of a page.
    Read(ReadArgs),
    /// List the page's interactive elements with @eN refs.
    Snapshot(SnapshotArgs),
    /// Extract repeated records with a CSS selector.
    Extract(ExtractArgs),
    /// Evaluate JavaScript in the page.
    Eval(EvalArgs),
    /// Click a CSS selector or @eN ref.
    Click(TargetArgs),
    /// Focus an element and replace its value.
    Fill(ValueArgs),
    /// Focus an element and type text into it.
    Type(ValueArgs),
    /// Press a key in the current page.
    Press(PressArgs),
    /// Hover a CSS selector or @eN ref.
    Hover(TargetArgs),
    /// Select an option by value.
    Select(ValueArgs),
    /// Scroll the page or an element.
    Scroll(ScrollArgs),
    /// Wait for a selector, text, URL fragment or duration.
    Wait(WaitArgs),
    /// Capture a PNG screenshot.
    Screenshot(ScreenshotArgs),
    /// Print the page to PDF.
    Pdf(PathArgs),
    /// Save the rendered page and subresources as MHTML.
    Mhtml(PathArgs),
    /// Print or save the page's rendered HTML.
    Html(OptionalPathArgs),
    /// Send a request from a temporary tab with the browser's logins.
    Request(RequestArgs),
    /// Open a URL and save its network events and console log in a HAR-shaped file.
    Record(RecordArgs),
    /// Go back in history.
    Back,
    /// Go forward in history.
    Forward,
    /// Reload the current page.
    Reload,
    /// Inspect or control tabs.
    #[command(subcommand)]
    Tabs(TabsCommand),
    /// List, create and switch named browser profiles.
    #[command(subcommand)]
    Profile(ProfileCommand),
    /// Limit the sites and tabs agents may use in a profile.
    #[command(subcommand)]
    Policy(PolicyCommand),
    /// List, set or delete browser cookies.
    #[command(subcommand)]
    Cookies(CookiesCommand),
}

#[derive(Debug, Args)]
pub struct ConnectArgs {
    /// CDP endpoint to verify and save, for advanced setups.
    #[arg(conflicts_with_all = ["existing", "managed", "profile"])]
    pub endpoint: Option<String>,

    /// Use your everyday Chrome. Turn on remote debugging at <chrome://inspect/#remote-debugging>, then choose Allow in Chrome.
    #[arg(long, conflicts_with = "managed")]
    pub existing: bool,

    /// Start or reuse a separate Chrome profile for your agent.
    #[arg(long)]
    pub managed: bool,

    /// Existing Chrome user-data directory. Pass the folder that contains Default.
    #[arg(long, requires = "existing")]
    pub profile: Option<PathBuf>,
}

#[derive(Clone, Debug, Args)]
pub struct LaunchArgs {
    /// CDP port. Defaults to the saved port, then 9322.
    #[arg(long, value_parser = clap::value_parser!(u16).range(1..))]
    pub port: Option<u16>,

    /// Profile directory. Defaults to the saved separate profile.
    #[arg(long)]
    pub profile: Option<PathBuf>,

    /// Chrome executable path.
    #[arg(long)]
    pub browser_path: Option<PathBuf>,

    /// Start Chrome in headless mode.
    #[arg(long)]
    pub headless: bool,

    /// Initial page to open.
    #[arg(long, default_value = "about:blank")]
    pub url: String,

    /// Do not save this endpoint as the default.
    #[arg(long)]
    pub no_persist: bool,
}

#[derive(Debug, Args)]
pub struct CleanupArgs {
    /// CDP port of the separate profile.
    #[arg(long, default_value_t = 9322)]
    pub port: u16,

    /// Profile directory. Defaults to the separate profile in the local-search config directory.
    #[arg(long)]
    pub profile: Option<PathBuf>,

    /// Stop the separate profile's Chrome and remove stale profile marker files.
    #[arg(long)]
    pub kill: bool,

    /// Kill Chrome without a clean shutdown. Unsaved profile data may be lost.
    #[arg(long, short = 'f')]
    pub force: bool,
}

#[derive(Debug, Args)]
pub struct SearchArgs {
    /// Words to search for. Quotes are optional.
    #[arg(required = true, value_name = "QUERY", value_parser = NonEmptyStringValueParser::new())]
    pub words: Vec<String>,
    #[arg(long, value_enum, default_value_t = SearchEngine::Google)]
    pub engine: SearchEngine,
    #[arg(long, default_value_t = 10)]
    pub limit: usize,
    /// Maximum characters per result snippet.
    #[arg(long, default_value_t = 120)]
    pub snippet_chars: usize,
    /// Reuse cached results for this many seconds.
    #[arg(long, default_value_t = 300)]
    pub cache_ttl: u64,
    /// Skip the cache and search again.
    #[arg(long)]
    pub no_cache: bool,
    /// Also read each result page and include its content.
    #[arg(long)]
    pub with_content: bool,
    /// Maximum characters of page content per result.
    #[arg(long, default_value_t = 2_000)]
    pub content_chars: usize,
    /// Search in a temporary background tab and close it after the search.
    #[arg(long)]
    pub new_tab: bool,
    /// Output format. Auto prints a colored list in a terminal and JSON in a pipe.
    #[arg(long, value_enum, default_value_t = SearchFormat::Auto)]
    pub format: SearchFormat,
}

impl SearchArgs {
    pub fn query(&self) -> String {
        self.words.join(" ")
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, ValueEnum)]
pub enum SearchFormat {
    Auto,
    Json,
    Table,
}

#[derive(Debug, Args)]
pub struct MapArgs {
    pub url: String,
    /// How many same-origin links deep to follow.
    #[arg(long, default_value_t = 1)]
    pub depth: usize,
    /// Maximum URLs to return.
    #[arg(long, default_value_t = 100)]
    pub limit: usize,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, ValueEnum)]
pub enum SearchEngine {
    Google,
    Bing,
    Brave,
    Duckduckgo,
}

#[derive(Debug, Args)]
pub struct OpenArgs {
    pub url: String,
    #[arg(long)]
    pub new_tab: bool,
}

#[derive(Debug, Args)]
pub struct ReadArgs {
    pub url: Option<String>,
    #[arg(long, value_enum, default_value_t = ReadFormat::Markdown)]
    pub format: ReadFormat,
    /// Read in a new background tab, closed afterwards, so concurrent agents
    /// never share or disturb a tab.
    #[arg(long, requires = "url")]
    pub new_tab: bool,
    /// With --new-tab, leave the tab open; its targetId is in the JSON output.
    #[arg(long, requires = "new_tab")]
    pub keep_tab: bool,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, ValueEnum)]
pub enum ReadFormat {
    Json,
    Markdown,
    Text,
}

#[derive(Debug, Args)]
pub struct SnapshotArgs {
    /// Include non-interactive headings and landmarks.
    #[arg(long)]
    pub all: bool,
    #[arg(long, default_value_t = 250)]
    pub limit: usize,
}

#[derive(Debug, Args)]
pub struct ExtractArgs {
    /// CSS selector matching each record.
    pub selector: String,
    /// Field mapping such as title=text, url=href or price=@data-price.
    #[arg(long = "field", required = true)]
    pub fields: Vec<String>,
    #[arg(long, default_value_t = 100)]
    pub limit: usize,
}

#[derive(Debug, Args)]
pub struct EvalArgs {
    pub expression: String,
}

#[derive(Debug, Args)]
pub struct TargetArgs {
    #[arg(id = "element", value_name = "SELECTOR_OR_REF")]
    pub target: String,
}

#[derive(Debug, Args)]
pub struct ValueArgs {
    #[arg(id = "element", value_name = "SELECTOR_OR_REF")]
    pub target: String,
    pub value: String,
}

#[derive(Debug, Args)]
pub struct PressArgs {
    pub key: String,
}

#[derive(Debug, Args)]
pub struct ScrollArgs {
    #[arg(value_enum, default_value_t = ScrollDirection::Down)]
    pub direction: ScrollDirection,
    #[arg(default_value_t = 600)]
    pub amount: i64,
    #[arg(long = "element")]
    pub target: Option<String>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, ValueEnum)]
pub enum ScrollDirection {
    Up,
    Down,
    Left,
    Right,
}

#[derive(Debug, Args)]
pub struct WaitArgs {
    #[arg(long)]
    pub selector: Option<String>,
    #[arg(long)]
    pub text: Option<String>,
    #[arg(long)]
    pub url: Option<String>,
    #[arg(long)]
    pub ms: Option<u64>,
}

#[derive(Debug, Args)]
pub struct ScreenshotArgs {
    pub path: PathBuf,
    #[arg(long)]
    pub full_page: bool,
}

#[derive(Debug, Args)]
pub struct PathArgs {
    pub path: PathBuf,
}

#[derive(Debug, Args)]
pub struct OptionalPathArgs {
    pub path: Option<PathBuf>,
}

#[derive(Debug, Args)]
pub struct RequestArgs {
    pub url: String,
    #[arg(long, default_value = "GET")]
    pub method: String,
    #[arg(long = "header")]
    pub headers: Vec<String>,
    #[arg(long)]
    pub body: Option<String>,
}

#[derive(Debug, Args)]
pub struct RecordArgs {
    pub url: String,
    #[arg(long)]
    pub har: PathBuf,
    #[arg(long)]
    pub mhtml: Option<PathBuf>,
    #[arg(long, default_value_t = 2_000)]
    pub duration: u64,
}

#[derive(Debug, Subcommand)]
pub enum TabsCommand {
    /// List the tabs agents may use and count the ones the profile hides.
    List,
    /// Open a background tab that agents may use.
    New { url: Option<String> },
    /// Make a tab the default for page commands.
    Use { target_id: String },
    /// Close a tab.
    Close { target_id: Option<String> },
    /// Let agents use one of your tabs when the profile allows only their own.
    Grant { target_id: String },
    /// Take back a tab you granted.
    Revoke { target_id: String },
}

#[derive(Debug, Subcommand)]
pub enum ProfileCommand {
    /// List profiles and show which one is active.
    List,
    /// Add a separate Chrome profile or another existing Chrome data directory.
    Create(ProfileCreateArgs),
    /// Switch to a profile. lsearch starts its Chrome or asks your everyday Chrome for approval.
    Use {
        /// Profile name, such as everyday, agent or one you created.
        name: String,
    },
    /// Forget a profile you created. Its Chrome data directory stays on disk.
    Remove { name: String },
}

#[derive(Debug, Args)]
pub struct ProfileCreateArgs {
    /// Lowercase letters, digits, - or _.
    pub name: String,

    /// Use an existing Chrome user-data directory with Chrome approval.
    #[arg(long, requires = "dir")]
    pub existing: bool,

    /// Chrome user-data directory. Defaults to a new folder in the local-search config directory.
    #[arg(long)]
    pub dir: Option<PathBuf>,

    /// CDP port for a separate profile. Defaults to the next free port after 9322.
    #[arg(long, value_parser = clap::value_parser!(u16).range(1..), conflicts_with = "existing")]
    pub port: Option<u16>,

    /// Chrome executable for a separate profile.
    #[arg(long, conflicts_with = "existing")]
    pub browser_path: Option<PathBuf>,
}

#[derive(Debug, Subcommand)]
pub enum PolicyCommand {
    /// Show a profile's site rules and tab access.
    Show(PolicyProfile),
    /// Stop agents from opening or reading these sites. A domain also covers its subdomains.
    Block(PolicyRules),
    /// Let agents open or read only these sites. Search engines stay allowed for search.
    Allow(PolicyRules),
    /// Remove sites from the allowlist and the blocklist.
    Remove(PolicyRules),
    /// Let agents control all tabs or only their own and the ones you grant.
    Tabs {
        #[arg(value_enum)]
        access: crate::policy::TabAccess,
        #[command(flatten)]
        profile: PolicyProfile,
    },
    /// Clear a profile's site rules and allow all tabs again.
    Reset(PolicyProfile),
}

#[derive(Debug, Args)]
pub struct PolicyProfile {
    /// Profile to change. Defaults to the active profile.
    #[arg(long)]
    pub profile: Option<String>,
}

#[derive(Debug, Args)]
pub struct PolicyRules {
    /// Site rules such as bank.com, *.example.com or mail.google.com/mail.
    #[arg(required = true, value_name = "SITE")]
    pub sites: Vec<String>,
    #[command(flatten)]
    pub profile: PolicyProfile,
}

#[derive(Debug, Subcommand)]
pub enum CookiesCommand {
    List {
        #[arg(long)]
        url: Option<String>,
        /// Show cookie values. They are redacted by default.
        #[arg(long)]
        show_values: bool,
    },
    Set {
        name: String,
        value: String,
        #[arg(long)]
        url: String,
    },
    Delete {
        name: String,
        #[arg(long)]
        url: String,
    },
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parsed(line: &[&str]) -> Vec<String> {
        let args = std::iter::once("lsearch").chain(line.iter().copied());
        with_search_command(args.map(OsString::from).collect())
            .into_iter()
            .skip(1)
            .map(|arg| arg.into_string().unwrap())
            .collect()
    }

    fn search(line: &[&str]) -> (Cli, SearchArgs) {
        let mut cli =
            Cli::try_parse_from(std::iter::once("lsearch".to_owned()).chain(parsed(line))).unwrap();
        let Some(Command::Search(args)) = cli.command.take() else {
            panic!("{line:?} did not search")
        };
        (cli, args)
    }

    #[test]
    fn a_bare_query_takes_every_search_option() {
        let (cli, args) = search(&[
            "rust async",
            "--engine",
            "bing",
            "--limit",
            "3",
            "--snippet-chars",
            "40",
            "--cache-ttl",
            "9",
            "--no-cache",
            "--with-content",
            "--content-chars",
            "50",
            "--new-tab",
            "--format",
            "table",
            "--json",
        ]);
        assert!(cli.json && args.no_cache && args.with_content && args.new_tab);
        assert_eq!(args.query(), "rust async");
        assert_eq!(args.engine, SearchEngine::Bing);
        assert_eq!(args.format, SearchFormat::Table);
        assert_eq!(
            (
                args.limit,
                args.snippet_chars,
                args.cache_ttl,
                args.content_chars
            ),
            (3, 40, 9, 50)
        );
    }

    #[test]
    fn unquoted_words_search_even_when_a_later_word_is_a_command() {
        assert_eq!(search(&["ferries"]).1.query(), "ferries");
        assert_eq!(
            search(&["how", "to", "read", "maps"]).1.query(),
            "how to read maps"
        );
        assert_eq!(search(&["search", "read", "maps"]).1.query(), "read maps");
    }

    #[test]
    fn options_may_come_before_the_query() {
        let (cli, args) = search(&["--cdp", "9322", "--timeout=5", "--limit", "2", "ferries"]);
        assert_eq!((cli.cdp.as_deref(), cli.timeout), (Some("9322"), 5));
        assert_eq!((args.query().as_str(), args.limit), ("ferries", 2));
        assert_eq!(search(&["--", "--limit"]).1.query(), "--limit");
    }

    #[test]
    fn commands_help_and_a_bare_start_are_left_alone() {
        for line in [
            &[][..],
            &["--json"],
            &["--help"],
            &["-V"],
            &["help", "read"],
            &["search", "ferries", "--limit", "3"],
            &["read", "https://example.com", "--format", "markdown"],
            &["--cdp", "read", "tabs", "list"],
            &["__browser-session"],
        ] {
            let expected: Vec<_> = line.iter().map(ToString::to_string).collect();
            assert_eq!(parsed(line), expected);
        }
    }

    #[test]
    fn every_command_name_wins_over_a_search() {
        for command in Cli::command().get_subcommands() {
            assert_eq!(parsed(&[command.get_name()]), [command.get_name()]);
        }
    }

    #[test]
    fn an_empty_query_is_an_error() {
        for line in [&[""][..], &["search", ""], &["search"]] {
            let args = std::iter::once("lsearch".to_owned()).chain(parsed(line));
            assert!(Cli::try_parse_from(args).is_err(), "{line:?}");
        }
    }
}
