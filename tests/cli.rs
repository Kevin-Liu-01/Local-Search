use assert_cmd::Command;
use predicates::prelude::*;

#[test]
fn no_arguments_show_the_branded_quick_start() {
    let mut cmd = Command::cargo_bin("lsearch").unwrap();
    cmd.assert()
        .success()
        .stdout(predicate::str::contains("A local browser API for agents"))
        .stdout(predicate::str::contains("--engine google"));
}

#[test]
fn help_includes_search_and_artifact_commands() {
    let mut cmd = Command::cargo_bin("lsearch").unwrap();
    cmd.arg("--help").assert().success().stdout(
        predicate::str::contains("search")
            .and(predicate::str::contains("screenshot"))
            .and(predicate::str::contains("cleanup"))
            .and(predicate::str::contains("mhtml")),
    );
}

#[test]
fn search_help_documents_human_and_agent_output_modes() {
    let mut cmd = Command::cargo_bin("lsearch").unwrap();
    cmd.args(["search", "--help"])
        .assert()
        .success()
        .stdout(predicate::str::contains("--format <FORMAT>"))
        .stdout(predicate::str::contains("auto"))
        .stdout(predicate::str::contains("table"))
        .stdout(predicate::str::contains("json"));
}

#[test]
fn global_help_documents_the_json_override() {
    let mut cmd = Command::cargo_bin("lsearch").unwrap();
    cmd.arg("--help")
        .assert()
        .success()
        .stdout(predicate::str::contains("--json"));
}

#[test]
fn invalid_wait_arguments_return_stable_error_json() {
    let mut cmd = Command::cargo_bin("local-browser").unwrap();
    cmd.args(["--cdp", "ws://127.0.0.1:1/devtools/browser/missing", "wait"])
        .assert()
        .failure()
        .stderr(predicate::str::contains("\"ok\":false"));
}

#[test]
fn read_tab_flags_require_a_url_and_keep_requires_a_new_tab() {
    for args in [
        &["read", "--new-tab"][..],
        &["read", "https://example.org/", "--keep-tab"],
    ] {
        Command::cargo_bin("lsearch")
            .unwrap()
            .args(args)
            .assert()
            .code(2);
    }
    Command::cargo_bin("lsearch")
        .unwrap()
        .args(["read", "--help"])
        .assert()
        .success()
        .stdout(predicate::str::contains("--new-tab"))
        .stdout(predicate::str::contains("--keep-tab"));
}

#[test]
fn a_bare_query_with_options_reaches_the_browser_like_search_does() {
    for args in [
        &["ferries"][..],
        &["last", "ferry", "--limit", "3"],
        &["last ferry", "--engine", "bing", "--json"],
        &["search", "last ferry", "--engine", "bing", "--json"],
    ] {
        let config = tempfile::tempdir().unwrap();
        Command::cargo_bin("lsearch")
            .unwrap()
            .env("LOCAL_SEARCH_CONFIG_DIR", config.path())
            .args(["--cdp", "ws://127.0.0.1:1/devtools/browser/missing"])
            .args(args)
            .assert()
            .code(1)
            .stderr(predicate::str::contains("\"ok\":false"));
    }
}
