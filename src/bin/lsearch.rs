use std::process::ExitCode;

use local_search::{cli::Cli, output::render_error};

#[tokio::main(flavor = "current_thread")]
async fn main() -> ExitCode {
    let cli = Cli::parse_or_search(std::env::args_os());
    let pretty = cli.pretty;

    match local_search::run(cli).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{}", render_error(&error, pretty));
            ExitCode::FAILURE
        }
    }
}
