use std::{
    collections::{BTreeMap, BTreeSet, VecDeque},
    path::{Path, PathBuf},
    process::Stdio,
    time::Duration,
};

use chrono::Utc;
use serde_json::{Value, json};

use crate::{
    browser::{BrowserEndpoint, CdpClient, discovery, scripts, session},
    cli::{
        BrowserKind, Cli, Command, ConnectArgs, CookiesCommand, LaunchArgs, MapArgs, OpenArgs,
        OptionalPathArgs, PathArgs, PolicyCommand, PolicyProfile, ProfileCommand,
        ProfileCreateArgs, ReadArgs, ReadFormat, RecordArgs, RequestArgs, ScreenshotArgs,
        ScrollDirection, SearchArgs, SearchEngine, SearchFormat, TabsCommand, WaitArgs,
    },
    config::{self, Config, Connection},
    error::{Error, IoContext, Result},
    output::print_json,
    policy::{Policy, TabAccess},
    profiles::{self, Browser},
    ui::{self, Spinner},
};

mod google;
mod search;
use search::search_command;

pub async fn run(cli: Cli) -> Result<()> {
    match &cli.command {
        None => {
            let query = cli.query.join(" ");
            if query.trim().is_empty() {
                return ui::print_welcome();
            }
            let args = SearchArgs {
                query,
                engine: SearchEngine::Google,
                limit: 10,
                snippet_chars: 120,
                cache_ttl: 300,
                no_cache: false,
                with_content: false,
                content_chars: 2_000,
                new_tab: false,
                format: SearchFormat::Auto,
            };
            search_command(&cli, &args).await
        }
        Some(Command::UpdateCheck) => crate::updates::print_check(cli.pretty).await,
        Some(Command::Doctor) => print_json(&discovery::doctor().await, cli.pretty),
        Some(Command::Connect(args)) => connect(&cli, args).await,
        Some(Command::Disconnect) => disconnect(&cli).await,
        Some(Command::BrowserSession) => session::serve().await,
        Some(Command::Launch(args)) => launch(&cli, args).await,
        Some(Command::Cleanup(args)) => cleanup(&cli, args).await,
        Some(Command::Tabs(command)) => tabs(&cli, command).await,
        Some(Command::Profile(command)) => profile(&cli, command).await,
        Some(Command::Policy(command)) => policy(&cli, command).await,
        Some(Command::Search(args)) => search_command(&cli, args).await,
        Some(command) => {
            let (mut client, boundary) = cdp_client(&cli).await?;
            if reads_current_page(command) {
                boundary.ensure_page(&mut client).await?;
            }
            match command {
                Command::Map(args) => map(&cli, &mut client, &boundary, args).await,
                Command::Open(args) => open(&cli, &mut client, &boundary, args).await,
                Command::Read(args) => read(&cli, &mut client, &boundary, args).await,
                Command::Snapshot(args) => {
                    let value = client
                        .evaluate(&scripts::snapshot(args.all, args.limit), true)
                        .await?;
                    print_json(&json!({ "ok": true, "snapshot": value }), cli.pretty)
                }
                Command::Extract(args) => {
                    let fields = args
                        .fields
                        .iter()
                        .map(|field| scripts::parse_field(field).map_err(Error::InvalidArgument))
                        .collect::<Result<Vec<_>>>()?;
                    let value = client
                        .evaluate(&scripts::extract(&args.selector, &fields, args.limit), true)
                        .await?;
                    print_json(&json!({ "ok": true, "records": value }), cli.pretty)
                }
                Command::Eval(args) => {
                    let value = client.evaluate(&args.expression, true).await?;
                    print_json(&json!({ "ok": true, "value": value }), cli.pretty)
                }
                Command::Click(args) => {
                    let value = client.evaluate(&scripts::click(&args.target), true).await?;
                    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
                }
                Command::Fill(args) => {
                    let value = client
                        .evaluate(&scripts::fill(&args.target, &args.value, false), true)
                        .await?;
                    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
                }
                Command::Type(args) => {
                    let value = client
                        .evaluate(&scripts::fill(&args.target, &args.value, true), true)
                        .await?;
                    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
                }
                Command::Press(args) => {
                    let value = client.press(&args.key).await?;
                    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
                }
                Command::Hover(args) => {
                    let value = client.evaluate(&scripts::hover(&args.target), true).await?;
                    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
                }
                Command::Select(args) => {
                    let value = client
                        .evaluate(&scripts::select(&args.target, &args.value), true)
                        .await?;
                    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
                }
                Command::Scroll(args) => {
                    let direction = match args.direction {
                        ScrollDirection::Up => "up",
                        ScrollDirection::Down => "down",
                        ScrollDirection::Left => "left",
                        ScrollDirection::Right => "right",
                    };
                    let value = client
                        .evaluate(
                            &scripts::scroll(direction, args.amount, args.target.as_deref()),
                            true,
                        )
                        .await?;
                    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
                }
                Command::Wait(args) => wait(&cli, &mut client, args).await,
                Command::Screenshot(args) => screenshot(&cli, &mut client, args).await,
                Command::Pdf(args) => pdf(&cli, &mut client, args).await,
                Command::Mhtml(args) => mhtml(&cli, &mut client, args).await,
                Command::Html(args) => html(&cli, &mut client, args).await,
                Command::Request(args) => request(&cli, &mut client, &boundary, args).await,
                Command::Record(args) => record(&cli, &mut client, &boundary, args).await,
                Command::Back => {
                    let value = client.history(-1).await?;
                    boundary.leave_if_blocked(&mut client).await?;
                    print_json(&json!({ "ok": true, "page": value }), cli.pretty)
                }
                Command::Forward => {
                    let value = client.history(1).await?;
                    boundary.leave_if_blocked(&mut client).await?;
                    print_json(&json!({ "ok": true, "page": value }), cli.pretty)
                }
                Command::Reload => {
                    let value = client.reload().await?;
                    print_json(&json!({ "ok": true, "page": value }), cli.pretty)
                }
                Command::Cookies(command) => cookies(&cli, &mut client, &boundary, command).await,
                Command::UpdateCheck
                | Command::Doctor
                | Command::Connect(_)
                | Command::Disconnect
                | Command::BrowserSession
                | Command::Launch(_)
                | Command::Cleanup(_)
                | Command::Search(_)
                | Command::Tabs(_)
                | Command::Profile(_)
                | Command::Policy(_) => unreachable!("handled before cdp attach"),
            }
        }
    }
}

async fn connect(cli: &Cli, args: &ConnectArgs) -> Result<()> {
    let value = connect_value(cli, args).await?;
    print_json(&value, cli.pretty)
}

async fn connect_value(cli: &Cli, args: &ConnectArgs) -> Result<Value> {
    if (args.existing || args.managed) && cli.cdp.is_some() {
        return Err(Error::InvalidArgument(
            "--existing and --managed cannot be combined with --cdp or LOCAL_SEARCH_CDP".to_owned(),
        ));
    }
    if cli.browser == BrowserKind::Safari {
        return Err(Error::Unsupported {
            backend: "safari".to_owned(),
            feature: "saved browser connections".to_owned(),
        });
    }
    if args.managed {
        return launch_value(cli, &default_launch_args()).await;
    }
    let _selection = config::selection_lock()?;
    // Never overwrite a malformed selection as a side effect of connecting.
    let saved = config::load().await?;
    let spinner = Spinner::start(if args.existing {
        "Waiting for you to choose Allow in Chrome"
    } else {
        "Verifying browser connection"
    });
    let (endpoint, connection) = if args.existing {
        let profile = args
            .profile
            .clone()
            .unwrap_or(discovery::existing_chrome_profile()?);
        let profile = std::fs::canonicalize(&profile).map_err(|_| existing_disconnected())?;
        let endpoint = discovery::endpoint_from_devtools_file(&profile.join("DevToolsActivePort"))
            .await
            .map_err(|_| existing_disconnected())?;
        (endpoint, Some(Connection::Existing { profile }))
    } else if let Some(value) = args.endpoint.as_deref().or(cli.cdp.as_deref()) {
        (
            resolve_endpoint(cli, value).await?,
            Some(Connection::Endpoint),
        )
    } else {
        (
            selected_endpoint(cli, &saved).await?,
            saved.connection.clone(),
        )
    };
    let timeout = if args.existing {
        cli.timeout.max(60_000)
    } else {
        cli.timeout
    };
    let mut pending = None;
    let active_session = if matches!(connection, Some(Connection::Existing { .. })) {
        let existing = saved
            .session
            .as_ref()
            .filter(|session| session.endpoint == endpoint.websocket_url);
        let mut reused = false;
        if let Some(existing) = existing {
            match CdpClient::connect_session(existing, cli.timeout).await {
                Ok(mut client) => {
                    client.verify().await?;
                    reused = true;
                }
                Err(Error::BrowserDisconnected(_)) => {}
                Err(error) => return Err(error),
            }
        }
        if reused {
            existing.cloned()
        } else {
            pending = Some(session::start(&endpoint.websocket_url, timeout).await?);
            pending.as_ref().map(|pending| pending.session.clone())
        }
    } else {
        verify_connection(&endpoint, timeout).await.map_err(|_| {
            Error::BrowserDisconnected(
                "lsearch could not verify the connection. Check the endpoint and run connect again"
                    .to_owned(),
            )
        })?;
        None
    };
    let next = Config {
        endpoint: Some(endpoint.websocket_url.clone()),
        target_id: cli.target.clone().or_else(|| {
            (saved.endpoint.as_deref() == Some(endpoint.websocket_url.as_str()))
                .then(|| saved.target_id.clone())
                .flatten()
        }),
        connection,
        session: active_session,
    };
    let path = config::save(&next).await?;
    if let Some(pending) = pending
        && let Err(error) = pending.commit().await
    {
        config::save(&saved).await?;
        return Err(error);
    }
    if let Some(previous) = saved
        .session
        .as_ref()
        .filter(|previous| next.session.as_ref() != Some(previous))
    {
        session::stop(previous).await?;
    }
    if matches!(next.connection, Some(Connection::Endpoint))
        && let Some(value) = args.endpoint.as_deref().or(cli.cdp.as_deref())
    {
        // Remember how to reach this endpoint, so `profile use custom` can reconnect.
        profiles::update(|registry| {
            registry
                .profiles
                .entry(profiles::CUSTOM.to_owned())
                .or_default()
                .endpoint = Some(value.to_owned());
            Ok(())
        })?;
    }
    spinner.success("Browser connected");
    Ok(
        json!({ "ok": true, "endpoint": endpoint, "connection": config::load().await?.connection, "config": path.display().to_string() }),
    )
}

async fn disconnect(cli: &Cli) -> Result<()> {
    if cli.cdp.is_some() {
        return Err(Error::InvalidArgument(
            "disconnect ends the saved connection and does not take --cdp".to_owned(),
        ));
    }
    let _selection = config::selection_lock()?;
    let mut saved = config::load().await?;
    if let Some(session) = &saved.session {
        session::stop(session).await?;
    }
    saved.session = None;
    saved.endpoint = None;
    saved.target_id = None;
    config::save(&saved).await?;
    print_json(
        &json!({"ok":true,"disconnected":true,"browserClosed":false}),
        cli.pretty,
    )
}

async fn launch(cli: &Cli, args: &LaunchArgs) -> Result<()> {
    let value = launch_value(cli, args).await?;
    print_json(&value, cli.pretty)
}

async fn launch_value(cli: &Cli, args: &LaunchArgs) -> Result<Value> {
    let _selection = config::selection_lock()?;
    let saved = config::load().await?;
    let args = remembered_launch_args(args, &saved);
    let spinner = Spinner::start("Starting the separate Chrome profile");
    let launched = start_managed_browser(&args).await?;
    verify_connection(&launched.endpoint, cli.timeout).await?;
    if !args.no_persist {
        save_managed_connection(&args, &launched).await?;
        if let Some(previous) = &saved.session {
            session::stop(previous).await?;
        }
    }
    spinner.success(if launched.already_running {
        "Separate Chrome profile is ready"
    } else {
        "Separate Chrome profile started"
    });
    Ok(json!({
        "ok": true,
        "alreadyRunning": launched.already_running,
        "pid": launched.pid,
        "profile": launched.profile.display().to_string(),
        "endpoint": launched.endpoint,
        "persisted": !args.no_persist,
        "mode": "managed",
    }))
}

fn remembered_launch_args(args: &LaunchArgs, saved: &Config) -> LaunchArgs {
    let mut args = args.clone();
    if let Some(Connection::Managed {
        profile,
        port,
        browser_path,
    }) = &saved.connection
    {
        args.profile.get_or_insert_with(|| profile.clone());
        args.port.get_or_insert(*port);
        if args.browser_path.is_none() {
            args.browser_path.clone_from(browser_path);
        }
    }
    args.port.get_or_insert(9322);
    args
}

struct ManagedLaunch {
    endpoint: BrowserEndpoint,
    pid: u32,
    profile: PathBuf,
    already_running: bool,
}

async fn start_managed_browser(args: &LaunchArgs) -> Result<ManagedLaunch> {
    let port = args.port.unwrap_or(9322);
    let profile = args
        .profile
        .clone()
        .unwrap_or(config::managed_profile_dir()?);
    std::fs::create_dir_all(&profile).at(config::display_path(&profile))?;
    let profile = std::fs::canonicalize(&profile).at(config::display_path(&profile))?;
    // Never relaunch a user's everyday Chrome directory with automation flags.
    if discovery::existing_chrome_profile()
        .ok()
        .and_then(|p| std::fs::canonicalize(p).ok())
        .as_ref()
        == Some(&profile)
    {
        return Err(Error::InvalidArgument("a separate profile needs its own user-data directory. Use connect --existing for your everyday Chrome".to_owned()));
    }
    if let Ok(Ok(endpoint)) = tokio::time::timeout(
        Duration::from_secs(2),
        discovery::discover(BrowserKind::Chromium, Some(&port.to_string())),
    )
    .await
    {
        if !managed_process_matches(port, &profile)? {
            return Err(Error::InvalidArgument(format!(
                "port {port} belongs to another browser or one lsearch cannot verify. Choose another --port"
            )));
        }
        return Ok(ManagedLaunch {
            endpoint,
            pid: 0,
            profile,
            already_running: true,
        });
    }

    // A non-CDP listener must not cause us to start Chrome against an occupied port.
    let probe =
        std::net::TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, port)).map_err(|_| {
            Error::InvalidArgument(format!(
                "port {port} is already in use. Choose another --port"
            ))
        })?;
    drop(probe);

    clear_stale_chrome_profile_markers(&profile)?;
    let browser_path = args
        .browser_path
        .clone()
        .or_else(default_chrome_path)
        .ok_or_else(|| {
            Error::InvalidArgument(
                "could not find Chrome. Pass its path with --browser-path".to_owned(),
            )
        })?;

    let chrome_args = chrome_launch_args(args, &profile);
    let mut command = chrome_command(&browser_path, &chrome_args);
    let child = command.spawn().map_err(|source| Error::Io {
        path: config::display_path(&browser_path),
        source,
    })?;

    let mut endpoint = None;
    for _ in 0..50 {
        if let Ok(Ok(found)) = tokio::time::timeout(
            Duration::from_millis(200),
            discovery::discover(BrowserKind::Chromium, Some(&port.to_string())),
        )
        .await
        {
            endpoint = Some(found);
            break;
        }
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
    let endpoint = endpoint.ok_or_else(|| Error::Timeout {
        operation: "managed Chrome startup".to_owned(),
        timeout_ms: 10_000,
    })?;

    write_managed_pid(child.id(), port)?;

    Ok(ManagedLaunch {
        endpoint,
        pid: child.id(),
        profile,
        already_running: false,
    })
}

async fn save_managed_connection(args: &LaunchArgs, launched: &ManagedLaunch) -> Result<()> {
    config::save(&Config {
        session: None,
        endpoint: Some(launched.endpoint.websocket_url.clone()),
        target_id: None,
        connection: Some(Connection::Managed {
            profile: launched.profile.clone(),
            port: args.port.unwrap_or(9322),
            browser_path: args.browser_path.clone(),
        }),
    })
    .await?;
    Ok(())
}

fn managed_process_matches(port: u16, profile: &Path) -> Result<bool> {
    // Verify the actual listener, not just a PID marker which may be stale.
    let out = std::process::Command::new("lsof")
        .args(["-nP", &format!("-tiTCP:{port}"), "-sTCP:LISTEN"])
        .output()
        .at("lsof")?;
    let pids: Vec<u32> = String::from_utf8_lossy(&out.stdout)
        .lines()
        .filter_map(|line| line.trim().parse().ok())
        .collect();
    Ok(!pids.is_empty() && pids.iter().all(|pid| process_uses_profile(*pid, profile)))
}

fn process_uses_profile(pid: u32, profile: &Path) -> bool {
    let argument = format!("--user-data-dir={} ", profile.display());
    std::process::Command::new("ps")
        .args(["-ww", "-p", &pid.to_string(), "-o", "args="])
        .output()
        .is_ok_and(|out| {
            out.status.success()
                && format!("{} ", String::from_utf8_lossy(&out.stdout).trim()).contains(&argument)
        })
}

async fn cleanup(cli: &Cli, args: &crate::cli::CleanupArgs) -> Result<()> {
    let _selection = if args.kill {
        Some(config::selection_lock()?)
    } else {
        None
    };
    let profile = args
        .profile
        .clone()
        .unwrap_or(config::managed_profile_dir()?);
    let marker_files = managed_profile_marker_files(&profile);
    let existing_marker_files = marker_files
        .iter()
        .filter(|path| path.exists())
        .map(|path| config::display_path(path))
        .collect::<Vec<_>>();
    let pids = managed_browser_pids(args.port)?;
    let pid_file = config::managed_pid_file(args.port)?;

    let saved_endpoint_cleared = if args.kill {
        let canonical_profile = std::fs::canonicalize(&profile).unwrap_or_else(|_| profile.clone());
        let saved = config::load().await?;
        if matches!(saved.connection, Some(Connection::Existing { profile: ref selected }) if selected == &canonical_profile)
            || discovery::existing_chrome_profile()
                .ok()
                .and_then(|p| std::fs::canonicalize(p).ok())
                .as_ref()
                == Some(&canonical_profile)
            || pids
                .iter()
                .any(|pid| !process_uses_profile(*pid, &canonical_profile))
        {
            return Err(Error::InvalidArgument("cleanup stops only a separate profile's Chrome that lsearch can verify. It leaves other browsers and their profile markers alone".to_owned()));
        }
        if !pids.is_empty() {
            if args.force {
                for pid in &pids {
                    force_kill_pid(*pid)?;
                }
            } else {
                // Browser.close lets Chrome flush cookies and profile data.
                // A signal (or an implicit SIGKILL) can lose recent sessions.
                let endpoint = resolve_endpoint(cli, &args.port.to_string()).await?;
                let mut client = verify_connection(&endpoint, cli.timeout).await?;
                let close = client.close_browser().await;
                if !wait_for_browser_exit(&pids, Duration::from_secs(5)).await {
                    close?;
                    return Err(Error::InvalidArgument(
                        "Chrome has not finished closing. Run cleanup again, or add --force and accept that unsaved profile data may be lost".to_owned(),
                    ));
                }
            }
            if !wait_for_browser_exit(&pids, Duration::from_secs(5)).await {
                return Err(Error::InvalidArgument(
                    "the separate profile's Chrome is still running. Its profile markers are unchanged".to_owned(),
                ));
            }
        }
        for path in &marker_files {
            if path.exists() {
                std::fs::remove_file(path).at(config::display_path(path))?;
            }
        }
        if pid_file.exists() {
            std::fs::remove_file(&pid_file).at(config::display_path(&pid_file))?;
        }
        clear_saved_endpoint_for_port(args.port).await?
    } else {
        false
    };

    let actions = if args.kill {
        let mut actions = vec![
            "stopped the separate profile's Chrome",
            "removed stale profile marker files",
        ];
        if saved_endpoint_cleared {
            actions.push("cleared the saved endpoint");
        }
        actions
    } else {
        vec![
            "add --kill to stop the separate profile's Chrome and remove stale profile marker files",
        ]
    };

    print_json(
        &json!({
            "ok": true,
            "dryRun": !args.kill,
            "port": args.port,
            "pids": pids,
            "profile": config::display_path(&profile),
            "pidFile": config::display_path(&pid_file),
            "profileMarkerFiles": existing_marker_files,
            "actions": actions,
        }),
        cli.pretty,
    )
}

fn clear_stale_chrome_profile_markers(profile: &Path) -> Result<()> {
    if let Ok(lock) = std::fs::read_link(profile.join("SingletonLock"))
        && let Some(pid) = lock
            .to_string_lossy()
            .rsplit('-')
            .next()
            .and_then(|value| value.parse::<u32>().ok())
        && pid_is_live(pid)
    {
        return Err(Error::InvalidArgument(
            "this profile is already running in Chrome. Connect to it on the port it already uses"
                .to_owned(),
        ));
    }
    for path in managed_profile_marker_files(profile) {
        if path.exists() {
            std::fs::remove_file(&path).at(config::display_path(&path))?;
        }
    }
    Ok(())
}

fn managed_profile_marker_files(profile: &Path) -> Vec<PathBuf> {
    [
        "DevToolsActivePort",
        "SingletonCookie",
        "SingletonLock",
        "SingletonSocket",
    ]
    .iter()
    .map(|name| profile.join(name))
    .collect()
}

fn write_managed_pid(pid: u32, port: u16) -> Result<()> {
    let path = config::managed_pid_file(port)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).at(config::display_path(parent))?;
    }
    std::fs::write(&path, pid.to_string()).at(config::display_path(&path))
}

fn managed_browser_pids(port: u16) -> Result<Vec<u32>> {
    let mut pids = Vec::new();
    let pid_file = config::managed_pid_file(port)?;
    if let Ok(raw) = std::fs::read_to_string(&pid_file)
        && let Ok(pid) = raw.trim().parse::<u32>()
        && pid_is_live(pid)
    {
        pids.push(pid);
    }

    let output = std::process::Command::new("lsof")
        .args(["-nP", &format!("-tiTCP:{port}"), "-sTCP:LISTEN"])
        .output();
    if let Ok(output) = output
        && output.status.success()
    {
        let raw = String::from_utf8_lossy(&output.stdout);
        for line in raw.lines() {
            if let Ok(pid) = line.trim().parse::<u32>()
                && pid_is_live(pid)
                && !pids.contains(&pid)
            {
                pids.push(pid);
            }
        }
    }
    Ok(pids)
}

async fn clear_saved_endpoint_for_port(port: u16) -> Result<bool> {
    let mut loaded = config::load().await?;
    if loaded
        .endpoint
        .as_deref()
        .is_some_and(|endpoint| endpoint_uses_local_port(endpoint, port))
    {
        // Keep the identity: stopping managed Chrome must not enable discovery
        // of another browser on the next command.
        if matches!(loaded.connection, Some(Connection::Managed { .. })) {
            loaded.endpoint = None;
            loaded.target_id = None;
            config::save(&loaded).await?;
        }
        return Ok(true);
    }
    Ok(false)
}

fn endpoint_uses_local_port(endpoint: &str, port: u16) -> bool {
    let Ok(url) = url::Url::parse(endpoint) else {
        return false;
    };
    matches!(url.host_str(), Some("127.0.0.1" | "localhost" | "::1"))
        && url.port_or_known_default() == Some(port)
}

fn pid_is_live(pid: u32) -> bool {
    std::process::Command::new("ps")
        .args(["-p", &pid.to_string()])
        .output()
        .is_ok_and(|output| output.status.success())
}

fn force_kill_pid(pid: u32) -> Result<()> {
    if pid == std::process::id() {
        return Ok(());
    }
    let status = std::process::Command::new("kill")
        .args(["-KILL", &pid.to_string()])
        .status()
        .map_err(|source| Error::Io {
            path: "kill".to_owned(),
            source,
        })?;
    if !status.success() && pid_is_live(pid) {
        return Err(Error::InvalidArgument(format!(
            "could not stop Chrome process {pid}"
        )));
    }
    Ok(())
}

async fn wait_for_browser_exit(pids: &[u32], timeout: Duration) -> bool {
    let deadline = tokio::time::Instant::now() + timeout;
    loop {
        if pids.iter().all(|pid| !pid_is_live(*pid)) {
            return true;
        }
        if tokio::time::Instant::now() >= deadline {
            return false;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}

fn chrome_launch_args(args: &LaunchArgs, profile: &Path) -> Vec<String> {
    let mut chrome_args = vec![
        "--remote-debugging-address=127.0.0.1".to_owned(),
        format!("--remote-debugging-port={}", args.port.unwrap_or(9322)),
        format!("--user-data-dir={}", profile.display()),
        "--no-first-run".to_owned(),
        "--no-default-browser-check".to_owned(),
    ];
    if args.headless {
        chrome_args.push("--headless=new".to_owned());
    }
    chrome_args.push(args.url.clone());
    chrome_args
}

fn chrome_command(browser_path: &Path, chrome_args: &[String]) -> std::process::Command {
    let mut command = std::process::Command::new(browser_path);
    command
        .args(chrome_args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    command
}

async fn cdp_client(cli: &Cli) -> Result<(CdpClient, Boundary)> {
    if !matches!(cli.browser, BrowserKind::Auto | BrowserKind::Chromium) {
        return Err(Error::Unsupported {
            backend: "safari".to_owned(),
            feature: "this command".to_owned(),
        });
    }
    let (endpoint, client) = selected_client(cli).await?;
    // A one-shot read supplies its own page. In particular, avoid leaving a
    // second blank tab behind on a transient connection. Explicit targets
    // still go through the usual tab access and existence checks.
    if cli.target.is_none() && matches!(&cli.command, Some(Command::Read(args)) if args.new_tab) {
        let _selection = config::selection_lock()?;
        let saved = verify_selection(cli, &endpoint).await?;
        let boundary = Boundary::for_endpoint(cli, &saved, &endpoint.websocket_url)?;
        return Ok((client, boundary));
    }
    attach_client(cli, endpoint, client).await
}

async fn verify_selection(cli: &Cli, endpoint: &BrowserEndpoint) -> Result<Config> {
    let saved = config::load().await?;
    if cli.cdp.is_none() && saved.endpoint.as_deref() != Some(endpoint.websocket_url.as_str()) {
        return Err(Error::BrowserDisconnected(
            "The browser choice changed during this command. Run it again".to_owned(),
        ));
    }
    Ok(saved)
}

async fn attach_client(
    cli: &Cli,
    endpoint: BrowserEndpoint,
    mut client: CdpClient,
) -> Result<(CdpClient, Boundary)> {
    let _selection = config::selection_lock()?;
    let mut saved = verify_selection(cli, &endpoint).await?;
    let boundary = Boundary::for_endpoint(cli, &saved, &endpoint.websocket_url)?;
    // These commands supply their own target. Avoid creating a second, unused
    // blank tab on fresh connections and transient --cdp calls.
    if cli.target.is_none()
        && matches!(
            &cli.command,
            Some(Command::Request(_) | Command::Search(SearchArgs { new_tab: true, .. }))
        )
    {
        return Ok((client, boundary));
    }
    let ledger = profiles::tabs_for(&endpoint.websocket_url)?;
    let stored = if cli.cdp.is_none()
        && saved.endpoint.as_deref() == Some(endpoint.websocket_url.as_str())
    {
        saved.target_id.clone()
    } else {
        None
    };
    if let Some(target_id) = cli.target.as_deref() {
        if !boundary.allows_tab(&ledger, target_id) {
            return Err(Error::TabNotAllowed(target_id.to_owned()));
        }
        client.attach_or_create(Some(target_id)).await?;
    } else if let Some(target_id) = stored
        .as_deref()
        .filter(|target_id| boundary.allows_tab(&ledger, target_id))
    {
        match client.attach_or_create(Some(target_id)).await {
            Ok(_) => {}
            Err(Error::TargetNotFound(_)) => {
                let target = client.create_target("about:blank").await?;
                boundary.record_owned(&target.target_id)?;
                client.attach(&target.target_id).await?;
                saved.endpoint = Some(endpoint.websocket_url);
                saved.target_id = Some(target.target_id);
                config::save(&saved).await?;
            }
            Err(error) => return Err(error),
        }
    } else {
        // Work in a background tab, never navigate the user's arbitrary first tab.
        // This also replaces a saved personal tab once a profile allows only its own tabs.
        let target = client.create_target("about:blank").await?;
        boundary.record_owned(&target.target_id)?;
        client.attach(&target.target_id).await?;
        if cli.cdp.is_none() {
            saved.endpoint = Some(endpoint.websocket_url);
            saved.target_id = Some(target.target_id);
            config::save(&saved).await?;
        }
    }
    Ok((client, boundary))
}

/// The rules for one command: the active profile's site policy, and the browser
/// session whose tab record decides which tabs are the agent's own.
pub(super) struct Boundary {
    pub(super) profile: Option<String>,
    pub(super) policy: Policy,
    endpoint: String,
}

impl Boundary {
    fn for_endpoint(cli: &Cli, saved: &Config, endpoint: &str) -> Result<Self> {
        let registry = profiles::load()?;
        let (profile, policy) = profiles::active(&registry, saved, cli.cdp.is_some());
        Ok(Self {
            profile,
            policy,
            endpoint: endpoint.to_owned(),
        })
    }

    fn allows_tab(&self, ledger: &profiles::TabLedger, target_id: &str) -> bool {
        self.policy.tabs == TabAccess::All || ledger.allows(target_id)
    }

    /// Every tab lsearch opens is recorded, so tightening to `tabs own` later keeps it usable.
    pub(super) fn record_owned(&self, target_id: &str) -> Result<()> {
        profiles::record_owned(&self.endpoint, target_id)
    }

    /// Fails when the attached tab shows a site the profile does not allow.
    pub(super) async fn ensure_page(&self, client: &mut CdpClient) -> Result<()> {
        let url = client.current_url().await?;
        self.policy.check_url(&url)
    }

    /// After a navigation (including redirects and history moves), leaves a
    /// blocked page for about:blank and fails, so nothing from it is returned.
    pub(super) async fn leave_if_blocked(&self, client: &mut CdpClient) -> Result<()> {
        let url = client.current_url().await?;
        if let Err(error) = self.policy.check_url(&url) {
            let _ = client.navigate("about:blank").await;
            return Err(error);
        }
        Ok(())
    }

    /// Checks the destination, navigates, then checks where the tab ended up.
    pub(super) async fn navigate(&self, client: &mut CdpClient, url: &str) -> Result<()> {
        self.policy.check_url(url)?;
        client.navigate(url).await?;
        self.leave_if_blocked(client).await
    }
}

/// Commands that read or act on whatever the attached tab currently shows.
fn reads_current_page(command: &Command) -> bool {
    matches!(
        command,
        Command::Snapshot(_)
            | Command::Extract(_)
            | Command::Eval(_)
            | Command::Click(_)
            | Command::Fill(_)
            | Command::Type(_)
            | Command::Press(_)
            | Command::Hover(_)
            | Command::Select(_)
            | Command::Scroll(_)
            | Command::Wait(_)
            | Command::Screenshot(_)
            | Command::Pdf(_)
            | Command::Mhtml(_)
            | Command::Html(_)
            | Command::Reload
            | Command::Read(ReadArgs { url: None, .. })
            | Command::Cookies(CookiesCommand::List { url: None, .. })
    )
}

async fn selected_client(cli: &Cli) -> Result<(BrowserEndpoint, CdpClient)> {
    if !matches!(cli.browser, BrowserKind::Auto | BrowserKind::Chromium) {
        return Err(Error::Unsupported {
            backend: "safari".to_owned(),
            feature: "saved browser connections".to_owned(),
        });
    }
    if let Some(value) = &cli.cdp {
        let endpoint = resolve_endpoint(cli, value).await?;
        let client = verify_connection(&endpoint, cli.timeout).await?;
        return Ok((endpoint, client));
    }
    let saved = config::load().await?;
    if matches!(saved.connection, Some(Connection::Existing { .. })) {
        let session = saved
            .session
            .as_ref()
            .filter(|session| saved.endpoint.as_deref() == Some(session.endpoint.as_str()))
            .ok_or_else(session::disconnected)?;
        let mut client = CdpClient::connect_session(session, cli.timeout).await?;
        client.verify().await?;
        return Ok((
            BrowserEndpoint {
                backend: "chromium".to_owned(),
                websocket_url: session.endpoint.clone(),
                source: "approved local session".to_owned(),
            },
            client,
        ));
    }
    let endpoint = selected_endpoint(cli, &saved).await?;
    let client = verify_connection(&endpoint, cli.timeout)
        .await
        .map_err(|_| disconnected(&saved))?;
    Ok((endpoint, client))
}

fn default_launch_args() -> LaunchArgs {
    LaunchArgs {
        port: None,
        profile: None,
        browser_path: None,
        headless: false,
        url: "about:blank".to_owned(),
        no_persist: false,
    }
}

fn existing_disconnected() -> Error {
    Error::BrowserDisconnected("Open the selected Chrome and turn on remote debugging at chrome://inspect/#remote-debugging. It needs Chrome 144 or later. Run lsearch connect --existing again and choose Allow. Add --timeout 60000 for more time to approve".to_owned())
}

fn disconnected(saved: &Config) -> Error {
    match &saved.connection {
        Some(Connection::Existing { .. }) => existing_disconnected(),
        Some(Connection::Managed { profile, port, .. }) => Error::BrowserDisconnected(format!(
            "Start it again with lsearch launch --profile {:?} --port {port}",
            profile.display().to_string()
        )),
        _ => Error::BrowserDisconnected(
            "Restart it. If its endpoint changed, run lsearch connect <endpoint>".to_owned(),
        ),
    }
}

async fn resolve_endpoint(cli: &Cli, value: &str) -> Result<BrowserEndpoint> {
    tokio::time::timeout(
        Duration::from_millis(cli.timeout),
        discovery::discover(cli.browser, Some(value)),
    )
    .await
    .map_err(|_| Error::Timeout {
        operation: "browser endpoint discovery".to_owned(),
        timeout_ms: cli.timeout,
    })?
}

async fn selected_endpoint(cli: &Cli, saved: &Config) -> Result<BrowserEndpoint> {
    match &saved.connection {
        Some(Connection::Existing { profile }) => {
            discovery::endpoint_from_devtools_file(&profile.join("DevToolsActivePort"))
                .await
                .map_err(|_| disconnected(saved))
        }
        Some(Connection::Managed { .. }) => {
            let value = saved
                .endpoint
                .as_deref()
                .ok_or_else(|| disconnected(saved))?;
            // Pin the browser UUID, not just its port: another listener must
            // never inherit the selected browser's authority.
            resolve_endpoint(cli, value)
                .await
                .map_err(|_| disconnected(saved))
        }
        // Old endpoint-only configurations remain explicit selections; never scan
        // other profiles/ports if that endpoint stops responding.
        Some(Connection::Endpoint) | None => {
            let endpoint = saved.endpoint.as_deref().ok_or_else(|| {
                if saved.connection.is_some() {
                    disconnected(saved)
                } else {
                    Error::BrowserNotConfigured
                }
            })?;
            resolve_endpoint(cli, endpoint)
                .await
                .map_err(|_| disconnected(saved))
        }
    }
}

async fn verify_connection(endpoint: &BrowserEndpoint, timeout: u64) -> Result<CdpClient> {
    let mut client = CdpClient::connect(&endpoint.websocket_url, timeout).await?;
    client.verify().await?;
    Ok(client)
}

async fn open(
    cli: &Cli,
    client: &mut CdpClient,
    boundary: &Boundary,
    args: &OpenArgs,
) -> Result<()> {
    boundary.policy.check_url(&args.url)?;
    if args.new_tab {
        let target = client.create_target("about:blank").await?;
        boundary.record_owned(&target.target_id)?;
        client.attach(&target.target_id).await?;
    }
    boundary.navigate(client, &args.url).await?;
    let page = client.page_info().await?;
    print_json(
        &json!({ "ok": true, "page": page, "targetId": client.target_id() }),
        cli.pretty,
    )
}

async fn map(cli: &Cli, client: &mut CdpClient, boundary: &Boundary, args: &MapArgs) -> Result<()> {
    boundary.policy.check_url(&args.url)?;
    let start = url::Url::parse(&args.url)?;
    let origin = start.origin().unicode_serialization();
    let mut seen = BTreeSet::new();
    let mut queue = VecDeque::from([(start.to_string(), 0_usize)]);
    let mut pages = Vec::new();
    let mut blocked_pages = 0_usize;

    while let Some((url, depth)) = queue.pop_front() {
        if pages.len() >= args.limit || !seen.insert(url.clone()) {
            continue;
        }
        // Blocked links (or redirects into blocked sites) are skipped, not read.
        if !boundary.policy.allows(&url) {
            blocked_pages += 1;
            continue;
        }
        client.navigate(&url).await?;
        if boundary.leave_if_blocked(client).await.is_err() {
            blocked_pages += 1;
            continue;
        }
        let page = client.evaluate(scripts::map_links(), true).await?;
        if depth < args.depth
            && let Some(links) = page.get("links").and_then(Value::as_array)
        {
            for href in links
                .iter()
                .filter_map(|link| link.get("url").and_then(Value::as_str))
            {
                let Ok(parsed) = url::Url::parse(href) else {
                    continue;
                };
                if parsed.origin().unicode_serialization() == origin && !seen.contains(href) {
                    queue.push_back((href.to_owned(), depth + 1));
                }
                if seen.len() + queue.len() >= args.limit {
                    break;
                }
            }
        }
        pages.push(page);
    }

    print_json(
        &json!({ "ok": true, "url": args.url, "origin": origin, "pages": pages, "blockedPages": blocked_pages }),
        cli.pretty,
    )
}

async fn read(
    cli: &Cli,
    client: &mut CdpClient,
    boundary: &Boundary,
    args: &ReadArgs,
) -> Result<()> {
    let value = match (&args.url, args.new_tab) {
        (Some(url), true) => {
            boundary.policy.check_url(url)?;
            let target = client.create_target("about:blank").await?;
            let page = async {
                boundary.record_owned(&target.target_id)?;
                client.attach(&target.target_id).await?;
                boundary.navigate(client, url).await?;
                client.evaluate(scripts::readable(), true).await
            }
            .await;
            if (!args.keep_tab || page.is_err())
                && client.close_target(&target.target_id).await.is_ok()
            {
                let _ = profiles::update_tabs(&boundary.endpoint, |ledger| {
                    ledger.owned.remove(&target.target_id);
                    ledger.granted.remove(&target.target_id);
                });
            }
            page?
        }
        (Some(url), false) => {
            boundary.navigate(client, url).await?;
            client.evaluate(scripts::readable(), true).await?
        }
        (None, _) => client.evaluate(scripts::readable(), true).await?,
    };
    match args.format {
        ReadFormat::Json => {
            let mut out = json!({ "ok": true, "page": value });
            if !args.new_tab || args.keep_tab {
                out["targetId"] = json!(client.target_id());
            }
            print_json(&out, cli.pretty)
        }
        ReadFormat::Text => {
            println!(
                "{}",
                value.get("text").and_then(Value::as_str).unwrap_or("")
            );
            Ok(())
        }
        ReadFormat::Markdown => {
            let title = value
                .get("title")
                .and_then(Value::as_str)
                .unwrap_or("Untitled");
            let url = value.get("url").and_then(Value::as_str).unwrap_or("");
            let text = value.get("text").and_then(Value::as_str).unwrap_or("");
            println!("# {title}\n\n<{url}>\n\n{text}");
            Ok(())
        }
    }
}

async fn wait(cli: &Cli, client: &mut CdpClient, args: &WaitArgs) -> Result<()> {
    if let Some(ms) = args.ms {
        tokio::time::sleep(Duration::from_millis(ms)).await;
        return print_json(&json!({ "ok": true, "waitedMs": ms }), cli.pretty);
    }
    let expression = if let Some(selector) = &args.selector {
        format!(
            "document.querySelector({}) !== null",
            scripts::string(selector)
        )
    } else if let Some(text) = &args.text {
        format!(
            "document.body.innerText.includes({})",
            scripts::string(text)
        )
    } else if let Some(url) = &args.url {
        format!("location.href.includes({})", scripts::string(url))
    } else {
        return Err(Error::InvalidArgument(
            "wait needs --ms, --selector, --text or --url".to_owned(),
        ));
    };
    let value = client.wait_for_js(&expression).await?;
    print_json(&json!({ "ok": true, "result": value }), cli.pretty)
}

async fn screenshot(cli: &Cli, client: &mut CdpClient, args: &ScreenshotArgs) -> Result<()> {
    let data = client.screenshot(args.full_page).await?;
    write_bytes(&args.path, &data)?;
    print_json(
        &json!({ "ok": true, "path": args.path.display().to_string(), "bytes": data.len() }),
        cli.pretty,
    )
}

async fn pdf(cli: &Cli, client: &mut CdpClient, args: &PathArgs) -> Result<()> {
    let data = client.pdf().await?;
    write_bytes(&args.path, &data)?;
    print_json(
        &json!({ "ok": true, "path": args.path.display().to_string(), "bytes": data.len() }),
        cli.pretty,
    )
}

async fn mhtml(cli: &Cli, client: &mut CdpClient, args: &PathArgs) -> Result<()> {
    let data = client.mhtml().await?;
    write_bytes(&args.path, data.as_bytes())?;
    print_json(
        &json!({ "ok": true, "path": args.path.display().to_string(), "bytes": data.len() }),
        cli.pretty,
    )
}

async fn html(cli: &Cli, client: &mut CdpClient, args: &OptionalPathArgs) -> Result<()> {
    let html = client.evaluate(scripts::rendered_html(), true).await?;
    let html = html.as_str().unwrap_or("").to_owned();
    if let Some(path) = &args.path {
        write_bytes(path, html.as_bytes())?;
        print_json(
            &json!({ "ok": true, "path": path.display().to_string(), "bytes": html.len() }),
            cli.pretty,
        )
    } else {
        println!("{html}");
        Ok(())
    }
}

async fn request(
    cli: &Cli,
    client: &mut CdpClient,
    boundary: &Boundary,
    args: &RequestArgs,
) -> Result<()> {
    boundary.policy.check_url(&args.url)?;
    let headers = parse_headers(&args.headers)?;
    let url = url::Url::parse(&args.url)?;
    let temp_target = client
        .create_target(&url.origin().unicode_serialization())
        .await?;
    let value = async {
        client.attach(&temp_target.target_id).await?;
        client.wait_ready().await?;
        client
            .evaluate(
                &scripts::browser_fetch(
                    &args.url,
                    &args.method,
                    &json!(headers),
                    args.body.as_deref(),
                ),
                true,
            )
            .await
    }
    .await;
    // Close the temporary tab on failure too, or every failed request leaks one.
    let closed = client.close_target(&temp_target.target_id).await;
    let value = value?;
    closed?;
    // fetch follows redirects; never return a body that came from a blocked site.
    if let Some(final_url) = value.get("url").and_then(Value::as_str) {
        boundary.policy.check_url(final_url)?;
    }
    print_json(&json!({ "ok": true, "response": value }), cli.pretty)
}

async fn record(
    cli: &Cli,
    client: &mut CdpClient,
    boundary: &Boundary,
    args: &RecordArgs,
) -> Result<()> {
    boundary.policy.check_url(&args.url)?;
    client.enable_recording().await?;
    boundary.navigate(client, &args.url).await?;
    let events = client
        .drain_events_for(Duration::from_millis(args.duration))
        .await;
    let har = events_to_har(&args.url, &events);
    write_bytes(&args.har, serde_json::to_vec_pretty(&har)?.as_slice())?;
    let mut out =
        json!({ "ok": true, "har": args.har.display().to_string(), "eventCount": events.len() });
    if let Some(path) = &args.mhtml {
        let mhtml = client.mhtml().await?;
        write_bytes(path, mhtml.as_bytes())?;
        out["mhtml"] = json!(path.display().to_string());
    }
    print_json(&out, cli.pretty)
}

async fn tabs(cli: &Cli, command: &TabsCommand) -> Result<()> {
    let (endpoint, mut client) = selected_client(cli).await?;
    let saved = config::load().await?;
    let boundary = Boundary::for_endpoint(cli, &saved, &endpoint.websocket_url)?;
    let ledger = profiles::tabs_for(&endpoint.websocket_url)?;
    match command {
        TabsCommand::List => {
            let targets = client.targets().await?;
            // Forget records of tabs that have since closed.
            let live: BTreeSet<&str> = targets
                .iter()
                .map(|target| target.target_id.as_str())
                .collect();
            if ledger
                .owned
                .iter()
                .chain(&ledger.granted)
                .any(|id| !live.contains(id.as_str()))
            {
                profiles::update_tabs(&endpoint.websocket_url, |ledger| {
                    ledger.owned.retain(|id| live.contains(id.as_str()));
                    ledger.granted.retain(|id| live.contains(id.as_str()));
                })?;
            }
            // Tabs on blocked sites, and other people's tabs in a `tabs own` profile,
            // are counted but never described: titles and URLs can be private.
            // Browser UI and extension workers are not tabs and are left out uncounted.
            let mut hidden_tabs = 0_usize;
            let visible: Vec<_> = targets
                .into_iter()
                .filter(|target| {
                    let usable = boundary.allows_tab(&ledger, &target.target_id)
                        && boundary.policy.allows(&target.url);
                    if !usable && target.target_type == "page" {
                        hidden_tabs += 1;
                    }
                    usable
                })
                .collect();
            print_json(
                &json!({ "ok": true, "tabs": visible, "hiddenTabs": hidden_tabs, "profile": boundary.profile }),
                cli.pretty,
            )
        }
        TabsCommand::New { url } => {
            if let Some(url) = url {
                boundary.policy.check_url(url)?;
            }
            let target = client
                .create_target(url.as_deref().unwrap_or("about:blank"))
                .await?;
            boundary.record_owned(&target.target_id)?;
            print_json(&json!({ "ok": true, "tab": target }), cli.pretty)
        }
        TabsCommand::Use { target_id } => {
            let _selection = config::selection_lock()?;
            if cli.cdp.is_some() {
                return Err(Error::InvalidArgument("--cdp lasts for one command, so tabs use cannot save it. Run connect <endpoint> first or pass --target with each command".to_owned()));
            }
            let target = client
                .targets()
                .await?
                .into_iter()
                .find(|target| &target.target_id == target_id)
                .ok_or_else(|| Error::TargetNotFound(target_id.clone()))?;
            if !boundary.allows_tab(&ledger, target_id) {
                return Err(Error::TabNotAllowed(target_id.clone()));
            }
            boundary.policy.check_url(&target.url)?;
            let mut saved = config::load().await?;
            if saved.endpoint.as_deref() != Some(endpoint.websocket_url.as_str()) {
                return Err(Error::BrowserDisconnected(
                    "The browser choice changed while selecting a tab".to_owned(),
                ));
            }
            saved.endpoint = Some(endpoint.websocket_url);
            saved.target_id = Some(target_id.clone());
            config::save(&saved).await?;
            print_json(&json!({ "ok": true, "targetId": target_id }), cli.pretty)
        }
        TabsCommand::Close { target_id } => {
            let id = target_id
                .as_deref()
                .or(cli.target.as_deref())
                .ok_or_else(|| {
                    Error::InvalidArgument("tabs close needs a target id or --target".to_owned())
                })?;
            if !boundary.allows_tab(&ledger, id) {
                return Err(Error::TabNotAllowed(id.to_owned()));
            }
            let value = client.close_target(id).await?;
            profiles::update_tabs(&endpoint.websocket_url, |ledger| {
                ledger.owned.remove(id);
                ledger.granted.remove(id);
            })?;
            print_json(&json!({ "ok": true, "result": value }), cli.pretty)
        }
        TabsCommand::Grant { target_id } => {
            let target = client
                .targets()
                .await?
                .into_iter()
                .find(|target| &target.target_id == target_id && target.target_type == "page")
                .ok_or_else(|| Error::TargetNotFound(target_id.clone()))?;
            profiles::update_tabs(&endpoint.websocket_url, |ledger| {
                ledger.granted.insert(target.target_id.clone());
            })?;
            // Site rules still apply to a granted tab's pages.
            print_json(
                &json!({ "ok": true, "granted": target.target_id, "siteAllowed": boundary.policy.allows(&target.url) }),
                cli.pretty,
            )
        }
        TabsCommand::Revoke { target_id } => {
            let revoked = profiles::update_tabs(&endpoint.websocket_url, |ledger| {
                ledger.granted.remove(target_id.as_str())
            })?;
            print_json(
                &json!({ "ok": true, "revoked": revoked, "targetId": target_id }),
                cli.pretty,
            )
        }
    }
}

async fn profile(cli: &Cli, command: &ProfileCommand) -> Result<()> {
    match command {
        ProfileCommand::List => {
            let registry = profiles::load()?;
            let saved = config::load().await?;
            let active = profiles::name_for(&registry, saved.connection.as_ref());
            let mut names: Vec<String> = [profiles::EVERYDAY, profiles::AGENT]
                .iter()
                .map(|name| (*name).to_owned())
                .collect();
            for name in registry.profiles.keys() {
                if !names.contains(name)
                    && (name != profiles::CUSTOM || registry.profiles[name].endpoint.is_some())
                {
                    names.push(name.clone());
                }
            }
            let mut list = Vec::with_capacity(names.len());
            for name in names {
                let browser = profiles::browser_of(&registry, &name)?;
                let mut entry = describe_browser(browser.as_ref());
                entry["name"] = json!(name);
                entry["active"] = json!(active.as_deref() == Some(name.as_str()));
                entry["policy"] = json!(
                    registry
                        .profiles
                        .get(&name)
                        .map(|profile| profile.policy.clone())
                        .unwrap_or_default()
                );
                list.push(entry);
            }
            print_json(
                &json!({ "ok": true, "active": active, "profiles": list }),
                cli.pretty,
            )
        }
        ProfileCommand::Create(args) => {
            let created = create_profile(args)?;
            print_json(&json!({ "ok": true, "profile": created }), cli.pretty)
        }
        ProfileCommand::Use { name } => {
            let registry = profiles::load()?;
            let browser = profiles::browser_of(&registry, name)?
                .ok_or_else(|| Error::ProfileNotFound(name.clone()))?;
            let mut value = match browser {
                Browser::Existing(dir) => {
                    connect_value(
                        cli,
                        &ConnectArgs {
                            endpoint: None,
                            existing: true,
                            managed: false,
                            profile: dir,
                        },
                    )
                    .await?
                }
                Browser::Managed {
                    dir,
                    port,
                    browser_path,
                } => {
                    launch_value(
                        cli,
                        &LaunchArgs {
                            port: Some(port),
                            profile: Some(dir),
                            browser_path,
                            headless: false,
                            url: "about:blank".to_owned(),
                            no_persist: false,
                        },
                    )
                    .await?
                }
                Browser::Endpoint(Some(endpoint)) => {
                    connect_value(
                        cli,
                        &ConnectArgs {
                            endpoint: Some(endpoint),
                            existing: false,
                            managed: false,
                            profile: None,
                        },
                    )
                    .await?
                }
                Browser::Endpoint(None) => {
                    return Err(Error::InvalidArgument(
                        "the custom profile has no endpoint yet. Run lsearch connect <endpoint>"
                            .to_owned(),
                    ));
                }
            };
            value["profile"] = json!(name);
            print_json(&value, cli.pretty)
        }
        ProfileCommand::Remove { name } => {
            if [profiles::EVERYDAY, profiles::AGENT, profiles::CUSTOM].contains(&name.as_str()) {
                return Err(Error::InvalidArgument(format!(
                    "{name} is built in and cannot be removed. Run lsearch policy reset --profile {name} to clear its rules"
                )));
            }
            let saved = config::load().await?;
            let removed = profiles::update(|registry| {
                if profiles::name_for(registry, saved.connection.as_ref()).as_deref()
                    == Some(name.as_str())
                {
                    return Err(Error::InvalidArgument(format!(
                        "{name} is the active profile. Switch to another one with lsearch profile use <name> first"
                    )));
                }
                registry
                    .profiles
                    .remove(name)
                    .ok_or_else(|| Error::ProfileNotFound(name.clone()))
            })?;
            // Only the registry entry goes; the Chrome data directory is the person's to delete.
            let kept_on_disk = match removed.connection {
                Some(Connection::Existing { profile } | Connection::Managed { profile, .. }) => {
                    Some(profile.display().to_string())
                }
                Some(Connection::Endpoint) | None => None,
            };
            print_json(
                &json!({ "ok": true, "removed": name, "keptOnDisk": kept_on_disk }),
                cli.pretty,
            )
        }
    }
}

fn create_profile(args: &ProfileCreateArgs) -> Result<Value> {
    profiles::validate_name(&args.name)?;
    if [profiles::EVERYDAY, profiles::AGENT, profiles::CUSTOM].contains(&args.name.as_str()) {
        return Err(Error::InvalidArgument(format!(
            "{} is a built-in profile name",
            args.name
        )));
    }
    let connection = if args.existing {
        Connection::Existing {
            profile: args
                .dir
                .clone()
                .expect("clap requires --dir with --existing"),
        }
    } else {
        Connection::Managed {
            profile: match &args.dir {
                Some(dir) => dir.clone(),
                None => config::config_dir()?.join("profiles").join(&args.name),
            },
            port: 0,
            browser_path: args.browser_path.clone(),
        }
    };
    profiles::update(|registry| {
        if registry.profiles.contains_key(&args.name) {
            return Err(Error::InvalidArgument(format!(
                "a profile named {} already exists",
                args.name
            )));
        }
        let connection = match connection {
            Connection::Managed {
                profile,
                browser_path,
                ..
            } => {
                let taken: BTreeSet<u16> = registry
                    .profiles
                    .values()
                    .filter_map(|profile| match &profile.connection {
                        Some(Connection::Managed { port, .. }) => Some(*port),
                        _ => None,
                    })
                    .chain([profiles::DEFAULT_MANAGED_PORT])
                    .collect();
                let port = match args.port {
                    Some(port) if taken.contains(&port) => {
                        return Err(Error::InvalidArgument(format!(
                            "port {port} already belongs to another profile"
                        )));
                    }
                    Some(port) => port,
                    None => (profiles::DEFAULT_MANAGED_PORT + 1..=u16::MAX)
                        .find(|port| !taken.contains(port))
                        .ok_or_else(|| Error::InvalidArgument("no free CDP port".to_owned()))?,
                };
                Connection::Managed {
                    profile,
                    port,
                    browser_path,
                }
            }
            other => other,
        };
        registry.profiles.insert(
            args.name.clone(),
            profiles::Profile {
                connection: Some(connection),
                ..profiles::Profile::default()
            },
        );
        let mut value = describe_browser(profiles::browser_of(registry, &args.name)?.as_ref());
        value["name"] = json!(args.name);
        Ok(value)
    })
}

fn describe_browser(browser: Option<&Browser>) -> Value {
    match browser {
        Some(Browser::Existing(dir)) => json!({
            "kind": "existing",
            "dir": dir
                .clone()
                .or_else(|| discovery::existing_chrome_profile().ok())
                .map(|dir| dir.display().to_string()),
        }),
        Some(Browser::Managed { dir, port, .. }) => json!({
            "kind": "managed",
            "dir": dir.display().to_string(),
            "port": port,
        }),
        Some(Browser::Endpoint(endpoint)) => json!({ "kind": "endpoint", "endpoint": endpoint }),
        None => json!({}),
    }
}

async fn policy(cli: &Cli, command: &PolicyCommand) -> Result<()> {
    let target = match command {
        PolicyCommand::Show(profile)
        | PolicyCommand::Reset(profile)
        | PolicyCommand::Tabs { profile, .. } => profile,
        PolicyCommand::Block(rules)
        | PolicyCommand::Allow(rules)
        | PolicyCommand::Remove(rules) => &rules.profile,
    };
    let name = policy_profile_name(target).await?;
    let (policy, changed) = profiles::update(|registry| {
        if profiles::browser_of(registry, &name)?.is_none() {
            return Err(Error::ProfileNotFound(name.clone()));
        }
        let entry = registry.profiles.entry(name.clone()).or_default();
        let changed = match command {
            PolicyCommand::Show(_) => Vec::new(),
            PolicyCommand::Block(rules) => Policy::add(&mut entry.policy.block, &rules.sites)?,
            PolicyCommand::Allow(rules) => Policy::add(&mut entry.policy.allow, &rules.sites)?,
            PolicyCommand::Remove(rules) => entry.policy.remove(&rules.sites)?,
            PolicyCommand::Tabs { access, .. } => {
                entry.policy.tabs = *access;
                Vec::new()
            }
            PolicyCommand::Reset(_) => {
                entry.policy = Policy::default();
                Vec::new()
            }
        };
        Ok((entry.policy.clone(), changed))
    })?;
    let mut value = json!({ "ok": true, "profile": name, "policy": policy });
    match command {
        PolicyCommand::Block(_) | PolicyCommand::Allow(_) => value["added"] = json!(changed),
        PolicyCommand::Remove(_) => value["removed"] = json!(changed),
        _ => {}
    }
    print_json(&value, cli.pretty)
}

/// The profile a policy command changes: the one named, else the active one.
async fn policy_profile_name(target: &PolicyProfile) -> Result<String> {
    if let Some(name) = &target.profile {
        return Ok(name.clone());
    }
    let registry = profiles::load()?;
    let saved = config::load().await?;
    profiles::name_for(&registry, saved.connection.as_ref()).ok_or_else(|| {
        Error::InvalidArgument(
            "no profile is active yet. Pass --profile <name> or connect first".to_owned(),
        )
    })
}

async fn cookies(
    cli: &Cli,
    client: &mut CdpClient,
    boundary: &Boundary,
    command: &CookiesCommand,
) -> Result<()> {
    match command {
        CookiesCommand::List { url, show_values } => {
            if let Some(url) = url {
                boundary.policy.check_url(url)?;
            }
            let params = url
                .as_ref()
                .map_or_else(|| json!({}), |url| json!({ "urls": [url] }));
            let mut value = client.send_page("Network.getCookies", params).await?;
            if let Some(cookies) = value.get_mut("cookies").and_then(Value::as_array_mut) {
                cookies.retain(|cookie| {
                    cookie
                        .get("domain")
                        .and_then(Value::as_str)
                        .is_some_and(|domain| boundary.policy.allows_cookie_domain(domain))
                });
            }
            if !show_values
                && let Some(cookies) = value.get_mut("cookies").and_then(Value::as_array_mut)
            {
                for cookie in cookies {
                    cookie["value"] = json!("<redacted>");
                }
            }
            print_json(&json!({ "ok": true, "cookies": value }), cli.pretty)
        }
        CookiesCommand::Set { name, value, url } => {
            boundary.policy.check_url(url)?;
            let result = client
                .send_page(
                    "Network.setCookie",
                    json!({ "name": name, "value": value, "url": url }),
                )
                .await?;
            print_json(&json!({ "ok": true, "result": result }), cli.pretty)
        }
        CookiesCommand::Delete { name, url } => {
            boundary.policy.check_url(url)?;
            let result = client
                .send_page("Network.deleteCookies", json!({ "name": name, "url": url }))
                .await?;
            print_json(&json!({ "ok": true, "result": result }), cli.pretty)
        }
    }
}

fn write_bytes(path: &Path, data: &[u8]) -> Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).at(parent.display().to_string())?;
    }
    std::fs::write(path, data).at(path.display().to_string())
}

fn default_chrome_path() -> Option<PathBuf> {
    std::env::var_os("LOCAL_SEARCH_CHROME")
        .or_else(|| std::env::var_os("LOCAL_BROWSER_CHROME"))
        .map(PathBuf::from)
        .filter(|path| path.exists())
        .or_else(|| {
            [
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
                "/Applications/Chromium.app/Contents/MacOS/Chromium",
                "/usr/bin/google-chrome",
                "/usr/bin/chromium",
                "/usr/bin/chromium-browser",
            ]
            .iter()
            .map(PathBuf::from)
            .find(|path| path.exists())
        })
}

fn parse_headers(headers: &[String]) -> Result<BTreeMap<String, String>> {
    headers
        .iter()
        .map(|header| {
            header
                .split_once(':')
                .map(|(key, value)| (key.trim().to_owned(), value.trim().to_owned()))
                .ok_or_else(|| {
                    Error::InvalidArgument(format!("header {header:?} must look like Name: Value"))
                })
        })
        .collect()
}

fn events_to_har(url: &str, events: &[Value]) -> Value {
    let entries: Vec<Value> = events
        .iter()
        .filter(|event| {
            event
                .get("method")
                .and_then(Value::as_str)
                .is_some_and(|method| method.starts_with("Network."))
        })
        .cloned()
        .collect();
    json!({
        "log": {
            "version": "1.2",
            "creator": { "name": "local-search", "version": env!("CARGO_PKG_VERSION") },
            "pages": [{
                "startedDateTime": Utc::now().to_rfc3339(),
                "id": "page_1",
                "title": url,
                "pageTimings": {}
            }],
            "entries": entries
        }
    })
}

fn urlencoding(input: &str) -> String {
    url::form_urlencoded::byte_serialize(input.as_bytes()).collect()
}

#[cfg(test)]
mod tests {
    #[cfg(unix)]
    #[tokio::test]
    async fn shutdown_wait_never_escalates_to_a_forced_kill() {
        let mut child = std::process::Command::new("/bin/sleep")
            .arg("30")
            .spawn()
            .unwrap();
        let exited =
            super::wait_for_browser_exit(&[child.id()], std::time::Duration::from_millis(150))
                .await;
        let still_running = child.try_wait().unwrap().is_none();
        child.kill().unwrap();
        child.wait().unwrap();
        assert!(!exited);
        assert!(
            still_running,
            "only explicit --force may kill an unresponsive browser"
        );
    }

    use super::endpoint_uses_local_port;

    #[test]
    fn launch_remembers_managed_settings_but_explicit_flags_win() {
        let saved = crate::config::Config {
            connection: Some(crate::config::Connection::Managed {
                profile: "/fixture/profile".into(),
                port: 9444,
                browser_path: Some("/fixture/chrome".into()),
            }),
            ..Default::default()
        };
        let mut args = super::default_launch_args();
        let remembered = super::remembered_launch_args(&args, &saved);
        assert_eq!(remembered.port, Some(9444));
        assert_eq!(
            remembered.profile.unwrap(),
            std::path::PathBuf::from("/fixture/profile")
        );
        assert_eq!(
            remembered.browser_path.unwrap(),
            std::path::PathBuf::from("/fixture/chrome")
        );
        args.port = Some(9322);
        args.profile = Some("/fixture/other".into());
        let overridden = super::remembered_launch_args(&args, &saved);
        assert_eq!(overridden.port, Some(9322));
        assert_eq!(
            overridden.profile.unwrap(),
            std::path::PathBuf::from("/fixture/other")
        );
    }

    #[test]
    fn saved_endpoint_cleanup_only_matches_the_requested_local_port() {
        assert!(endpoint_uses_local_port(
            "ws://127.0.0.1:9322/devtools/browser/id",
            9322
        ));
        assert!(endpoint_uses_local_port(
            "http://localhost:9444/json/version",
            9444
        ));
        assert!(!endpoint_uses_local_port(
            "ws://127.0.0.1:9322/devtools/browser/id",
            9444
        ));
        assert!(!endpoint_uses_local_port(
            "wss://remote.example.com:9322/devtools/browser/id",
            9322
        ));
    }
}
