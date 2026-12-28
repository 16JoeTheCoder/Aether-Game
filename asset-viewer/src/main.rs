//! Aether Asset Viewer — a single-binary local viewer for every Aether-Game asset
//! across one repository root or several git worktrees.
//!
//! ```text
//! asset-viewer [--root <path>]... [--all-worktrees] [--port <u16>] [--host <ip>]
//!              [--state <path>] [--no-open]
//! ```

mod export;
mod model;
mod scan;
mod server;
mod util;

use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Arc;

use tokio::net::TcpListener;

use crate::scan::{build_index_with, resolve_roots, RootSpec};
use crate::server::{router, AppState};
use crate::util::display_path;

const DEFAULT_PORT: u16 = 4173;
const DEFAULT_HOST: &str = "127.0.0.1";
const VERSION: &str = env!("CARGO_PKG_VERSION");

const USAGE: &str = "\
Aether Asset Viewer — local viewer for all Aether-Game assets (one root or many worktrees)

USAGE:
    asset-viewer [OPTIONS]

OPTIONS:
    --root <path>        Repository or worktree root to scan (repeatable; default: current directory)
    --all-worktrees      Also scan sibling worktrees in ../Aether-Game-worktrees/* and ./Aether-Game-worktrees/*
    --port <u16>         Port to listen on (default: 4173; the next 20 ports are tried when busy)
    --host <ip>          Address to bind (default: 127.0.0.1)
    --state <path>       Review state file (default: $ASSET_VIEWER_STATE or ./asset-viewer-state.json)
    --generic            Also index non-Aether .glb/.gltf files as 'generic/<folder>' assets
                         (automatic for roots without an Aether layout)
    --no-open            Do not open the web browser automatically
    -h, --help           Show this help
    -V, --version        Show version

HTTP:
    GET  /                        Embedded web UI
    GET  /api/index               Current asset index JSON
    POST /api/reindex             Rescan roots and rebuild the index
    GET  /api/state               Saved review state ({} when absent)
    POST /api/state               Save review state (JSON object, max 5 MB, atomic write)
    GET  /api/comments            Normalised review comments (optional ?status=open|resolved|all)
    GET  /api/export              Markdown export: comments, notes, status, viewed progress
    GET  /files/<root_id>/<path>  Raw files from a root (Range supported)
";

#[derive(Debug, Clone, PartialEq)]
struct Cli {
    roots: Vec<PathBuf>,
    all_worktrees: bool,
    port: u16,
    host: String,
    state: Option<PathBuf>,
    no_open: bool,
    generic: bool,
}

#[derive(Debug, Clone, PartialEq)]
enum CliAction {
    Run(Cli),
    Help,
    Version,
}

fn parse_args<I: IntoIterator<Item = String>>(args: I) -> Result<CliAction, String> {
    let mut cli = Cli {
        roots: Vec::new(),
        all_worktrees: false,
        port: DEFAULT_PORT,
        host: DEFAULT_HOST.to_string(),
        state: None,
        no_open: false,
        generic: false,
    };
    let mut it = args.into_iter().peekable();
    while let Some(arg) = it.next() {
        let (flag, inline) = match arg.split_once('=') {
            Some((f, v)) if f.starts_with("--") => (f.to_string(), Some(v.to_string())),
            _ => (arg.clone(), None),
        };
        match flag.as_str() {
            "--root" => {
                let v = take_value(&flag, inline, &mut it)?;
                cli.roots.push(PathBuf::from(v));
            }
            "--port" => {
                let v = take_value(&flag, inline, &mut it)?;
                cli.port = v
                    .parse::<u16>()
                    .map_err(|_| format!("invalid port (expected 0-65535): {v}"))?;
            }
            "--host" => {
                let v = take_value(&flag, inline, &mut it)?;
                cli.host = v;
            }
            "--state" => {
                let v = take_value(&flag, inline, &mut it)?;
                cli.state = Some(PathBuf::from(v));
            }
            "--all-worktrees" | "--no-open" | "--generic" => {
                if inline.is_some() {
                    return Err(format!("{flag} does not take a value"));
                }
                match flag.as_str() {
                    "--all-worktrees" => cli.all_worktrees = true,
                    "--no-open" => cli.no_open = true,
                    _ => cli.generic = true,
                }
            }
            "-h" | "--help" => return Ok(CliAction::Help),
            "-V" | "--version" => return Ok(CliAction::Version),
            other => return Err(format!("unknown argument: {other}")),
        }
    }
    Ok(CliAction::Run(cli))
}

fn take_value<I: Iterator<Item = String>>(
    flag: &str,
    inline: Option<String>,
    it: &mut std::iter::Peekable<I>,
) -> Result<String, String> {
    if let Some(v) = inline {
        if v.is_empty() {
            return Err(format!("{flag} requires a value"));
        }
        return Ok(v);
    }
    match it.next() {
        Some(v) if !v.is_empty() => Ok(v),
        _ => Err(format!("{flag} requires a value")),
    }
}

fn resolve_state_path(cli: &Cli) -> PathBuf {
    let raw = cli
        .state
        .clone()
        .or_else(|| {
            std::env::var_os("ASSET_VIEWER_STATE")
                .filter(|v| !v.is_empty())
                .map(PathBuf::from)
        })
        .unwrap_or_else(|| PathBuf::from("asset-viewer-state.json"));
    if raw.is_absolute() {
        raw
    } else {
        std::env::current_dir()
            .unwrap_or_else(|_| PathBuf::from("."))
            .join(raw)
    }
}

fn url_host(host: &str) -> String {
    match host {
        "0.0.0.0" => "127.0.0.1".to_string(),
        "::" => "::1".to_string(),
        h if h.contains(':') && !h.starts_with('[') => format!("[{}]", h),
        h => h.to_string(),
    }
}

fn open_browser(url: &str) {
    let url = url.to_string();
    let spawned = std::thread::Builder::new()
        .name("open-browser".to_string())
        .spawn(move || {
            let result = if cfg!(target_os = "windows") {
                Command::new("cmd")
                    .args(["/C", "start", "", &url])
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
            } else if cfg!(target_os = "macos") {
                Command::new("open")
                    .arg(&url)
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
            } else {
                Command::new("xdg-open")
                    .arg(&url)
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .spawn()
            };
            if let Err(e) = result {
                eprintln!("Could not open a browser automatically ({e}); open {url} manually.");
            }
        });
    if let Err(e) = spawned {
        eprintln!("Could not start browser helper thread: {e}");
    }
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut sig) => {
                sig.recv().await;
            }
            Err(_) => std::future::pending::<()>().await,
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}

fn print_banner(url: &str, roots: &[RootSpec], index: &model::IndexResponse, state_path: &Path) {
    let labels: Vec<&str> = index.roots.iter().map(|r| r.label.as_str()).collect();
    println!(
        "Aether Asset Viewer: {}  ({} assets, {} clips, {} audio; roots: {})",
        url,
        index.stats.assets,
        index.stats.clips,
        index.stats.audio,
        if labels.is_empty() {
            "(none)".to_string()
        } else {
            labels.join(", ")
        }
    );
    for r in &index.roots {
        let assets = index.assets.iter().filter(|a| a.root_id == r.id).count();
        let audio = index.audio.iter().filter(|a| a.root_id == r.id).count();
        println!(
            "  [{}] {:<16} {:>3} assets, {:>3} audio  {}  (branch: {})",
            r.id,
            r.label,
            assets,
            audio,
            r.path,
            if r.branch.is_empty() { "-" } else { &r.branch }
        );
    }
    if roots.is_empty() {
        println!("  warning: no roots found — serving an empty index (use --root <path>)");
    }
    println!("State file: {}", display_path(state_path));
}

async fn run(cli: Cli) {
    let roots = resolve_roots(&cli.roots, cli.all_worktrees);
    let build_roots = roots.clone();
    let generic = cli.generic;
    let index = match tokio::task::spawn_blocking(move || build_index_with(&build_roots, generic)).await {
        Ok(idx) => idx,
        Err(e) => {
            eprintln!("error: indexing failed: {e}");
            std::process::exit(1);
        }
    };
    let state_path = resolve_state_path(&cli);
    let state = Arc::new(AppState::new(roots.clone(), index, state_path.clone(), generic));
    let app = router(state.clone());

    // Bind the requested port, or the next 20 ports when it is busy.
    let mut listener: Option<TcpListener> = None;
    let mut first_err: Option<String> = None;
    if cli.port == 0 {
        match TcpListener::bind((cli.host.as_str(), 0u16)).await {
            Ok(l) => listener = Some(l),
            Err(e) => first_err = Some(e.to_string()),
        }
    } else {
        for offset in 0..=20u16 {
            let Some(port) = cli.port.checked_add(offset) else {
                break;
            };
            match TcpListener::bind((cli.host.as_str(), port)).await {
                Ok(l) => {
                    if offset > 0 {
                        eprintln!(
                            "port {} is busy; listening on {} instead",
                            cli.port, port
                        );
                    }
                    listener = Some(l);
                    break;
                }
                Err(e) => {
                    if offset == 0 {
                        first_err = Some(e.to_string());
                    }
                }
            }
        }
    }
    let listener = match listener {
        Some(l) => l,
        None => match TcpListener::bind((cli.host.as_str(), 0u16)).await {
            Ok(l) => {
                eprintln!(
                    "all ports {}..={} are busy; using an OS-assigned port",
                    cli.port,
                    cli.port.saturating_add(20)
                );
                l
            }
            Err(e) => {
                eprintln!(
                    "error: could not bind {}:{}: {}",
                    cli.host,
                    cli.port,
                    first_err.unwrap_or_else(|| e.to_string())
                );
                std::process::exit(1);
            }
        },
    };
    let bound_port = listener
        .local_addr()
        .map(|a| a.port())
        .unwrap_or(cli.port);
    let url = format!("http://{}:{}", url_host(&cli.host), bound_port);

    {
        let idx = state.index.read().await;
        print_banner(&url, &roots, &idx, &state_path);
    }
    if !cli.no_open {
        open_browser(&url);
    }

    let serve_result = axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await;
    if let Err(e) = serve_result {
        eprintln!("server error: {e}");
        std::process::exit(1);
    }
}

#[tokio::main]
async fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match parse_args(args) {
        Ok(CliAction::Help) => {
            print!("{USAGE}");
        }
        Ok(CliAction::Version) => {
            println!("asset-viewer {VERSION}");
        }
        Ok(CliAction::Run(cli)) => run(cli).await,
        Err(msg) => {
            eprintln!("error: {msg}\n\n{USAGE}");
            std::process::exit(2);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn cli_defaults() {
        let CliAction::Run(cli) = parse_args(args(&[])).unwrap() else {
            panic!("expected run");
        };
        assert!(cli.roots.is_empty());
        assert!(!cli.all_worktrees);
        assert_eq!(cli.port, 4173);
        assert_eq!(cli.host, "127.0.0.1");
        assert!(cli.state.is_none());
        assert!(!cli.no_open);
        assert!(!cli.generic);
    }

    #[test]
    fn cli_all_flags() {
        let CliAction::Run(cli) = parse_args(args(&[
            "--root",
            "/repo",
            "--root=/wt/gate",
            "--all-worktrees",
            "--port",
            "4188",
            "--host=0.0.0.0",
            "--state",
            "out/state.json",
            "--no-open",
            "--generic",
        ]))
        .unwrap()
        else {
            panic!("expected run");
        };
        assert_eq!(cli.roots, vec![PathBuf::from("/repo"), PathBuf::from("/wt/gate")]);
        assert!(cli.all_worktrees);
        assert_eq!(cli.port, 4188);
        assert_eq!(cli.host, "0.0.0.0");
        assert_eq!(cli.state, Some(PathBuf::from("out/state.json")));
        assert!(cli.no_open);
        assert!(cli.generic);
    }

    #[test]
    fn cli_help_version_and_errors() {
        assert_eq!(parse_args(args(&["--help"])).unwrap(), CliAction::Help);
        assert_eq!(parse_args(args(&["-h"])).unwrap(), CliAction::Help);
        assert_eq!(parse_args(args(&["--version"])).unwrap(), CliAction::Version);
        assert!(parse_args(args(&["--bogus"])).is_err());
        assert!(parse_args(args(&["positional"])).is_err());
        assert!(parse_args(args(&["--root"])).is_err());
        assert!(parse_args(args(&["--root="])).is_err());
        assert!(parse_args(args(&["--port", "not-a-port"])).is_err());
        assert!(parse_args(args(&["--port", "70000"])).is_err());
        assert!(parse_args(args(&["--no-open=1"])).is_err());
        assert!(parse_args(args(&["--all-worktrees=yes"])).is_err());
        assert!(parse_args(args(&["--generic=1"])).is_err());
        // Help wins even when later args are odd? It short-circuits at the flag.
        assert_eq!(parse_args(args(&["--help", "--bogus"])).unwrap(), CliAction::Help);
    }

    #[test]
    fn url_host_formatting() {
        assert_eq!(url_host("127.0.0.1"), "127.0.0.1");
        assert_eq!(url_host("0.0.0.0"), "127.0.0.1");
        assert_eq!(url_host("::"), "::1");
        assert_eq!(url_host("::1"), "[::1]");
        assert_eq!(url_host("localhost"), "localhost");
    }
}
