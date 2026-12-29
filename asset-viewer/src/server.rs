//! Axum HTTP server: JSON API, persistent review state, raw file serving with Range
//! support, and the embedded web UI (`web/` bundled into the binary with rust-embed).

use std::fs;
use std::path::PathBuf;
use std::sync::Arc;

use axum::body::{Body, Bytes};
use axum::extract::rejection::BytesRejection;
use axum::extract::{DefaultBodyLimit, Path as AxPath, Query, State};
use axum::http::{header, HeaderMap, Method, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use rust_embed::RustEmbed;
use serde_json::{json, Value};
use tokio::sync::{Mutex, RwLock};

use crate::export::{collect_comments, export_markdown};
use crate::model::IndexResponse;
use crate::scan::{build_index_with, RootSpec};
use crate::util::atomic_write;

/// Maximum accepted review-state body size (5 MB).
pub const MAX_STATE_BYTES: usize = 5 * 1024 * 1024;

#[derive(RustEmbed)]
#[folder = "web"]
struct WebAssets;

pub struct AppState {
    pub roots: Vec<RootSpec>,
    /// Canonicalised root paths indexed by root_id, used for safe file serving.
    pub file_roots: Vec<PathBuf>,
    pub index: RwLock<IndexResponse>,
    pub state_path: PathBuf,
    pub state_lock: Mutex<()>,
    pub reindex_lock: Mutex<()>,
    /// `--generic`: also scan non-Aether GLBs/.gltf files under Aether roots.
    pub generic: bool,
}

impl AppState {
    pub fn new(roots: Vec<RootSpec>, index: IndexResponse, state_path: PathBuf, generic: bool) -> Self {
        let file_roots = roots
            .iter()
            .map(|r| fs::canonicalize(&r.path).unwrap_or_else(|_| r.path.clone()))
            .collect();
        AppState {
            roots,
            file_roots,
            index: RwLock::new(index),
            state_path,
            state_lock: Mutex::new(()),
            reindex_lock: Mutex::new(()),
            generic,
        }
    }
}

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/api/index", get(api_index))
        .route("/api/reindex", post(api_reindex))
        .route("/api/state", get(api_state_get).post(api_state_post))
        .route("/api/export", get(api_export))
        .route("/api/comments", get(api_comments))
        .route("/files/{root_id}/{*rel}", get(serve_file))
        .route("/files/{root_id}", get(serve_file_missing))
        .layer(DefaultBodyLimit::max(MAX_STATE_BYTES))
        .fallback(static_handler)
        .with_state(state)
}

// ---------------------------------------------------------------------------
// Small response helpers
// ---------------------------------------------------------------------------

fn json_error(status: StatusCode, msg: &str) -> Response {
    (status, Json(json!({ "error": msg }))).into_response()
}

fn text_response(status: StatusCode, content_type: &'static str, extra: &[(&'static str, String)], body: Body) -> Response {
    let mut builder = Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, content_type);
    for (k, v) in extra {
        builder = builder.header(*k, v.as_str());
    }
    builder
        .body(body)
        .unwrap_or_else(|_| Response::new(Body::empty()))
}

fn json_response<T: serde::Serialize>(value: &T) -> Response {
    match serde_json::to_vec(value) {
        Ok(bytes) => text_response(
            StatusCode::OK,
            "application/json",
            &[("cache-control", "no-store".to_string())],
            Body::from(bytes),
        ),
        Err(e) => json_error(StatusCode::INTERNAL_SERVER_ERROR, &format!("serialize failed: {e}")),
    }
}

// ---------------------------------------------------------------------------
// State file helpers
// ---------------------------------------------------------------------------

/// Read the review state; missing or corrupt files become `{}`.
pub fn load_state(path: &std::path::Path) -> Value {
    let Ok(data) = fs::read(path) else {
        return json!({});
    };
    match serde_json::from_slice::<Value>(&data) {
        Ok(v) if v.is_object() => v,
        _ => json!({}),
    }
}

// ---------------------------------------------------------------------------
// /api handlers
// ---------------------------------------------------------------------------

async fn api_index(State(st): State<Arc<AppState>>) -> Response {
    let idx = st.index.read().await.clone();
    json_response(&idx)
}

async fn api_reindex(State(st): State<Arc<AppState>>) -> Response {
    let _guard = st.reindex_lock.lock().await;
    let roots = st.roots.clone();
    let generic = st.generic;
    let joined = tokio::task::spawn_blocking(move || build_index_with(&roots, generic)).await;
    match joined {
        Ok(new_index) => {
            eprintln!(
                "reindexed: {} assets, {} clips, {} audio",
                new_index.stats.assets, new_index.stats.clips, new_index.stats.audio
            );
            {
                let mut guard = st.index.write().await;
                *guard = new_index.clone();
            }
            json_response(&new_index)
        }
        Err(e) => json_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            &format!("reindex failed: {e}"),
        ),
    }
}

async fn api_state_get(State(st): State<Arc<AppState>>) -> Response {
    let path = st.state_path.clone();
    let value = match tokio::task::spawn_blocking(move || load_state(&path)).await {
        Ok(v) => v,
        Err(_) => json!({}),
    };
    json_response(&value)
}

async fn api_state_post(
    State(st): State<Arc<AppState>>,
    body: Result<Bytes, BytesRejection>,
) -> Response {
    let bytes = match body {
        Ok(b) => b,
        Err(e) => {
            return json_error(e.status(), &format!("bad request body: {}", e.body_text()));
        }
    };
    let value: Value = match serde_json::from_slice(&bytes) {
        Ok(v) => v,
        Err(e) => {
            return json_error(StatusCode::BAD_REQUEST, &format!("invalid JSON: {e}"));
        }
    };
    if !value.is_object() {
        return json_error(StatusCode::BAD_REQUEST, "state must be a JSON object");
    }
    let data = match serde_json::to_vec_pretty(&value) {
        Ok(d) => d,
        Err(e) => {
            return json_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                &format!("could not serialize state: {e}"),
            );
        }
    };
    let _guard = st.state_lock.lock().await;
    let path = st.state_path.clone();
    let saved = tokio::task::spawn_blocking(move || atomic_write(&path, &data)).await;
    match saved {
        Ok(Ok(())) => (StatusCode::OK, Json(json!({ "ok": true }))).into_response(),
        Ok(Err(e)) => {
            eprintln!(
                "failed to write state file {}: {e}",
                st.state_path.display()
            );
            json_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                &format!("failed to save state: {e}"),
            )
        }
        Err(e) => json_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            &format!("failed to save state: {e}"),
        ),
    }
}

async fn api_export(State(st): State<Arc<AppState>>) -> Response {
    let index = st.index.read().await.clone();
    let path = st.state_path.clone();
    let state = match tokio::task::spawn_blocking(move || load_state(&path)).await {
        Ok(v) => v,
        Err(_) => json!({}),
    };
    let md = export_markdown(&index, &state);
    text_response(
        StatusCode::OK,
        "text/markdown; charset=utf-8",
        &[
            ("cache-control", "no-store".to_string()),
            (
                "content-disposition",
                "inline; filename=\"asset-viewer-review.md\"".to_string(),
            ),
        ],
        Body::from(md),
    )
}

#[derive(Debug, serde::Deserialize)]
struct CommentsQuery {
    status: Option<String>,
}

/// `GET /api/comments[?status=open|resolved|all]` — normalised review comments read
/// from the saved state file, enriched with asset names from the current index.
async fn api_comments(
    State(st): State<Arc<AppState>>,
    Query(query): Query<CommentsQuery>,
) -> Response {
    let index = st.index.read().await.clone();
    let path = st.state_path.clone();
    let state = match tokio::task::spawn_blocking(move || load_state(&path)).await {
        Ok(v) => v,
        Err(_) => json!({}),
    };
    let feed = collect_comments(&state, &index).filtered(query.status.as_deref());
    json_response(&feed)
}

// ---------------------------------------------------------------------------
// /files/{root_id}/{*rel}
// ---------------------------------------------------------------------------

/// Validate a relative path coming from a URL: no traversal, no absolute paths,
/// no Windows drive prefixes, no NUL bytes.
pub fn validate_rel(rel: &str) -> Result<PathBuf, &'static str> {
    if rel.is_empty() {
        return Err("empty path");
    }
    if rel.len() > 2048 {
        return Err("path too long");
    }
    if rel.contains('\0') {
        return Err("bad path");
    }
    if rel.starts_with('/') || rel.starts_with('\\') {
        return Err("absolute paths are not allowed");
    }
    let mut out = PathBuf::new();
    for comp in rel.split(['/', '\\']) {
        if comp.is_empty() || comp == "." {
            continue;
        }
        if comp == ".." {
            return Err("path traversal is not allowed");
        }
        if comp.contains(':') {
            return Err("bad path");
        }
        out.push(comp);
    }
    if out.as_os_str().is_empty() {
        return Err("empty path");
    }
    Ok(out)
}

pub fn mime_for_file(name: &str) -> &'static str {
    let ext = name.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    match ext.as_str() {
        "glb" => "model/gltf-binary",
        "gltf" => "model/gltf+json",
        "bin" => "application/octet-stream",
        "png" => "image/png",
        "svg" => "image/svg+xml",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "json" => "application/json",
        "wav" => "audio/wav",
        "md" | "txt" => "text/plain; charset=utf-8",
        "tscn" | "tres" | "gd" | "gdshader" => "text/plain; charset=utf-8",
        "js" | "mjs" => "text/plain; charset=utf-8",
        "html" | "htm" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "wasm" => "application/wasm",
        "map" => "application/json",
        _ => "application/octet-stream",
    }
}

fn mime_for_web(name: &str) -> &'static str {
    let ext = name.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    match ext.as_str() {
        "html" | "htm" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" | "map" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "wasm" => "application/wasm",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "ttf" => "font/ttf",
        "txt" | "md" => "text/plain; charset=utf-8",
        "glb" => "model/gltf-binary",
        "gltf" => "model/gltf+json",
        _ => "application/octet-stream",
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RangeParse {
    /// Not a single `bytes=` range (or malformed in a way we ignore): serve 200.
    Full,
    /// Inclusive `[start, end]`.
    Partial(usize, usize),
    /// Syntactically a range but unsatisfiable: serve 416.
    Unsatisfiable,
}

/// Parse a single `bytes=start-end` / `bytes=start-` / `bytes=-suffix` Range header.
pub fn parse_range(header_value: &str, len: usize) -> RangeParse {
    let h = header_value.trim();
    let Some(rest) = h.strip_prefix("bytes=") else {
        return RangeParse::Full;
    };
    if rest.contains(',') {
        return RangeParse::Full; // multi-range: ignore and send the full body
    }
    let Some((a, b)) = rest.split_once('-') else {
        return RangeParse::Full;
    };
    let a = a.trim();
    let b = b.trim();
    if len == 0 {
        return RangeParse::Unsatisfiable;
    }
    if a.is_empty() {
        let Ok(suffix) = b.parse::<usize>() else {
            return RangeParse::Full;
        };
        if suffix == 0 {
            return RangeParse::Unsatisfiable;
        }
        let start = len.saturating_sub(suffix);
        return RangeParse::Partial(start, len - 1);
    }
    let Ok(start) = a.parse::<usize>() else {
        return RangeParse::Full;
    };
    if start >= len {
        return RangeParse::Unsatisfiable;
    }
    let end = if b.is_empty() {
        len - 1
    } else {
        match b.parse::<usize>() {
            Ok(e) if e >= start => e.min(len - 1),
            _ => return RangeParse::Unsatisfiable,
        }
    };
    RangeParse::Partial(start, end)
}

async fn serve_file_missing() -> Response {
    json_error(StatusCode::BAD_REQUEST, "missing file path")
}

async fn serve_file(
    State(st): State<Arc<AppState>>,
    AxPath((root_id_raw, rel)): AxPath<(String, String)>,
    headers: HeaderMap,
) -> Response {
    let Ok(root_id) = root_id_raw.parse::<usize>() else {
        return json_error(StatusCode::BAD_REQUEST, "invalid root id");
    };
    let Some(root) = st.file_roots.get(root_id) else {
        return json_error(StatusCode::NOT_FOUND, "unknown root id");
    };
    let safe_rel = match validate_rel(&rel) {
        Ok(p) => p,
        Err(e) => return json_error(StatusCode::BAD_REQUEST, e),
    };
    let full = root.join(&safe_rel);
    let canon = match tokio::fs::canonicalize(&full).await {
        Ok(c) => c,
        Err(_) => return json_error(StatusCode::NOT_FOUND, "file not found"),
    };
    if !canon.starts_with(root) {
        return json_error(StatusCode::NOT_FOUND, "file not found");
    }
    let meta = match tokio::fs::metadata(&canon).await {
        Ok(m) if m.is_file() => m,
        _ => return json_error(StatusCode::NOT_FOUND, "file not found"),
    };
    let _len = meta.len();
    let bytes = match tokio::fs::read(&canon).await {
        Ok(b) => b,
        Err(e) => {
            eprintln!("failed to read {}: {e}", canon.display());
            return json_error(StatusCode::NOT_FOUND, "file not readable");
        }
    };
    let total = bytes.len();
    let mime = mime_for_file(&canon.to_string_lossy());
    let range_header = headers
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    match range_header.as_deref().map(|h| parse_range(h, total)) {
        Some(RangeParse::Partial(start, end)) => {
            let slice = bytes.get(start..=end).unwrap_or(&[]).to_vec();
            text_response(
                StatusCode::PARTIAL_CONTENT,
                mime,
                &[
                    ("cache-control", "no-store".to_string()),
                    ("accept-ranges", "bytes".to_string()),
                    ("content-range", format!("bytes {}-{}/{}", start, end, total)),
                    ("content-length", slice.len().to_string()),
                ],
                Body::from(slice),
            )
        }
        Some(RangeParse::Unsatisfiable) => text_response(
            StatusCode::RANGE_NOT_SATISFIABLE,
            "text/plain; charset=utf-8",
            &[
                ("cache-control", "no-store".to_string()),
                ("accept-ranges", "bytes".to_string()),
                ("content-range", format!("bytes */{}", total)),
            ],
            Body::empty(),
        ),
        _ => text_response(
            StatusCode::OK,
            mime,
            &[
                ("cache-control", "no-store".to_string()),
                ("accept-ranges", "bytes".to_string()),
                ("content-length", total.to_string()),
            ],
            Body::from(bytes),
        ),
    }
}

// ---------------------------------------------------------------------------
// Embedded web UI + unknown routes
// ---------------------------------------------------------------------------

async fn static_handler(
    State(_st): State<Arc<AppState>>,
    method: Method,
    uri: Uri,
) -> Response {
    let path = uri.path();
    if path == "/api" || path.starts_with("/api/") {
        return json_error(StatusCode::NOT_FOUND, "unknown API route");
    }
    if path == "/files" || path.starts_with("/files/") {
        return json_error(StatusCode::NOT_FOUND, "missing file path");
    }
    if method != Method::GET && method != Method::HEAD {
        return json_error(StatusCode::METHOD_NOT_ALLOWED, "method not allowed");
    }
    let rel = path.trim_start_matches('/');
    let rel = if rel.is_empty() { "index.html" } else { rel };
    if rel.split('/').any(|c| c == ".." || c == ".") {
        return json_error(StatusCode::NOT_FOUND, "not found");
    }
    match WebAssets::get(rel) {
        Some(content) => {
            let data = content.data.into_owned();
            let len = data.len();
            let body = if method == Method::HEAD {
                Body::empty()
            } else {
                Body::from(data)
            };
            let mut builder = Response::builder()
                .status(StatusCode::OK)
                .header(header::CONTENT_TYPE, mime_for_web(rel))
                .header(header::CACHE_CONTROL, "no-cache");
            if method == Method::HEAD {
                builder = builder.header(header::CONTENT_LENGTH, len.to_string());
            }
            builder.body(body).unwrap_or_else(|_| Response::new(Body::empty()))
        }
        None => json_error(StatusCode::NOT_FOUND, "not found"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{IndexResponse, RootInfo, Stats};
    use crate::scan::RootSpec;
    use axum::body::to_bytes;
    use axum::http::Request;
    use tower::ServiceExt;

    fn test_state(dir: &std::path::Path) -> (Arc<AppState>, Router) {
        let roots = vec![RootSpec {
            path: dir.to_path_buf(),
            label: "main".to_string(),
            is_main: true,
        }];
        let index = IndexResponse {
            generated_at: "2026-12-28T00:00:00Z".into(),
            generated_at_ms: 0,
            roots: vec![RootInfo {
                id: 0,
                label: "main".into(),
                path: dir.to_string_lossy().to_string(),
                branch: "main".into(),
                is_main: true,
            }],
            stats: Stats::default(),
            assets: Vec::new(),
            audio: Vec::new(),
        };
        let st = Arc::new(AppState::new(roots, index, dir.join("state").join("asset-viewer-state.json"), false));
        let app = router(st.clone());
        (st, app)
    }

    async fn body_string(resp: Response) -> String {
        let bytes = to_bytes(resp.into_body(), 16 * 1024 * 1024).await.unwrap_or_default();
        String::from_utf8_lossy(&bytes).to_string()
    }

    fn get(uri: &str) -> Request<Body> {
        Request::builder().method("GET").uri(uri).body(Body::empty()).unwrap()
    }

    #[test]
    fn rel_path_validation() {
        assert_eq!(validate_rel("aether/assets/models/x.glb").unwrap(), PathBuf::from("aether/assets/models/x.glb"));
        assert_eq!(validate_rel("a//b").unwrap(), PathBuf::from("a/b"));
        assert!(validate_rel("").is_err());
        assert!(validate_rel("/etc/passwd").is_err());
        assert!(validate_rel("../secret").is_err());
        assert!(validate_rel("a/../../b").is_err());
        assert!(validate_rel("a/..").is_err());
        assert!(validate_rel("..").is_err());
        assert!(validate_rel("C:/Windows/win.ini").is_err());
        assert!(validate_rel("a\\..\\b").is_err());
        assert!(validate_rel("a\0b").is_err());
        assert!(validate_rel("./").is_err());
        assert_eq!(validate_rel("./a/./b").unwrap(), PathBuf::from("a/b"));
    }

    #[test]
    fn range_parsing() {
        assert_eq!(parse_range("bytes=0-9", 100), RangeParse::Partial(0, 9));
        assert_eq!(parse_range("bytes=10-", 100), RangeParse::Partial(10, 99));
        assert_eq!(parse_range("bytes=-10", 100), RangeParse::Partial(90, 99));
        assert_eq!(parse_range("bytes=-500", 100), RangeParse::Partial(0, 99));
        assert_eq!(parse_range("bytes=50-9999", 100), RangeParse::Partial(50, 99));
        assert_eq!(parse_range("bytes=0-0", 100), RangeParse::Partial(0, 0));
        assert_eq!(parse_range("bytes=100-", 100), RangeParse::Unsatisfiable);
        assert_eq!(parse_range("bytes=5-2", 100), RangeParse::Unsatisfiable);
        assert_eq!(parse_range("bytes=-0", 100), RangeParse::Unsatisfiable);
        assert_eq!(parse_range("bytes=0-", 0), RangeParse::Unsatisfiable);
        assert_eq!(parse_range("bytes=0-1,5-6", 100), RangeParse::Full);
        assert_eq!(parse_range("items=0-1", 100), RangeParse::Full);
        assert_eq!(parse_range("bytes=abc-def", 100), RangeParse::Full);
        assert_eq!(parse_range("", 100), RangeParse::Full);
    }

    #[test]
    fn mime_mapping() {
        assert_eq!(mime_for_file("a.glb"), "model/gltf-binary");
        assert_eq!(mime_for_file("a.GLTF"), "model/gltf+json");
        assert_eq!(mime_for_file("a.wav"), "audio/wav");
        assert_eq!(mime_for_file("a.md"), "text/plain; charset=utf-8");
        assert_eq!(mime_for_file("a.tscn"), "text/plain; charset=utf-8");
        assert_eq!(mime_for_file("a.mjs"), "text/plain; charset=utf-8");
        assert_eq!(mime_for_file("a.unknown"), "application/octet-stream");
        assert_eq!(mime_for_web("index.html"), "text/html; charset=utf-8");
        assert_eq!(mime_for_web("app.js"), "text/javascript; charset=utf-8");
        assert_eq!(mime_for_web("style.css"), "text/css; charset=utf-8");
        assert_eq!(mime_for_web("x.wasm"), "application/wasm");
        assert_eq!(mime_for_web("a.svg"), "image/svg+xml");
    }

    #[tokio::test]
    async fn api_and_files_end_to_end() {
        let dir = crate::util::temp_dir("server");
        fs::create_dir_all(dir.join("aether/assets/models")).unwrap();
        fs::write(dir.join("aether/assets/models/hello.glb"), b"glTF-guard-0123456789").unwrap();
        fs::write(dir.join("notes.md"), b"# Notes\n").unwrap();
        fs::write(dir.join("outside.txt"), b"x").unwrap();
        let (st, app) = test_state(&dir);

        // GET /api/index
        let resp = app.clone().oneshot(get("/api/index")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let body = body_string(resp).await;
        assert!(body.contains("\"generated_at\""));
        assert!(body.contains("\"roots\""));

        // GET /api/state before anything is saved -> {}
        let resp = app.clone().oneshot(get("/api/state")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        assert_eq!(body_string(resp).await.trim(), "{}");

        // POST /api/state persists atomically and rejects non-objects.
        let req = Request::builder()
            .method("POST")
            .uri("/api/state")
            .header("content-type", "application/json")
            .body(Body::from(r#"{"notes":{"a":"b"},"viewed":{"x":true}}"#))
            .unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        assert!(body_string(resp).await.contains("\"ok\":true"));
        assert_eq!(load_state(&st.state_path)["notes"]["a"], "b");
        let req = Request::builder().method("POST").uri("/api/state").body(Body::from("[1,2,3]")).unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::BAD_REQUEST);
        let req = Request::builder().method("POST").uri("/api/state").body(Body::from("{not json")).unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

        // GET /api/state returns what was saved.
        let resp = app.clone().oneshot(get("/api/state")).await.unwrap();
        let body = body_string(resp).await;
        assert!(body.contains("\"notes\""));

        // Corrupt state file never crashes GET.
        fs::write(&st.state_path, b"{corrupt").unwrap();
        let resp = app.clone().oneshot(get("/api/state")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        assert_eq!(body_string(resp).await.trim(), "{}");

        // GET /api/export returns markdown.
        let resp = app.clone().oneshot(get("/api/export")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let ct = resp.headers().get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("");
        assert!(ct.starts_with("text/markdown"));
        assert!(body_string(resp).await.contains("# Aether Asset Viewer"));

        // GET /files/0/<rel> serves raw bytes with the right type.
        let resp = app.clone().oneshot(get("/files/0/aether/assets/models/hello.glb")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        assert_eq!(resp.headers().get(header::CONTENT_TYPE).unwrap(), "model/gltf-binary");
        assert_eq!(resp.headers().get(header::CACHE_CONTROL).unwrap(), "no-store");
        assert_eq!(body_string(resp).await, "glTF-guard-0123456789");

        // Range request -> 206 with the requested slice.
        let req = Request::builder()
            .uri("/files/0/aether/assets/models/hello.glb")
            .header("range", "bytes=5-9")
            .body(Body::empty())
            .unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::PARTIAL_CONTENT);
        assert_eq!(resp.headers().get(header::CONTENT_RANGE).unwrap(), "bytes 5-9/21");
        assert_eq!(body_string(resp).await, "guard");

        // Unsatisfiable range -> 416.
        let req = Request::builder()
            .uri("/files/0/aether/assets/models/hello.glb")
            .header("range", "bytes=500-600")
            .body(Body::empty())
            .unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::RANGE_NOT_SATISFIABLE);

        // Missing file, unknown root, traversal and dotdot all fail cleanly.
        let resp = app.clone().oneshot(get("/files/0/aether/assets/models/nope.glb")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
        let resp = app.clone().oneshot(get("/files/9/aether/assets/models/hello.glb")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
        let resp = app.clone().oneshot(get("/files/x/aether/assets/models/hello.glb")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::BAD_REQUEST);
        for bad in ["/files/0/../outside.txt", "/files/0/aether/../../outside.txt", "/files/0/%2e%2e/outside.txt", "/files/0//etc/passwd"] {
            let resp = app.clone().oneshot(get(bad)).await.unwrap();
            assert!(resp.status() == StatusCode::BAD_REQUEST || resp.status() == StatusCode::NOT_FOUND, "unexpected status for {bad}: {}", resp.status());
        }
        // Encoded traversal is rejected too.
        let resp = app.clone().oneshot(get("/files/0/..%2foutside.txt")).await.unwrap();
        assert!(resp.status() == StatusCode::BAD_REQUEST || resp.status() == StatusCode::NOT_FOUND);

        // Symlink escaping the root is blocked when symlinks are available.
        #[cfg(unix)]
        {
            let link = dir.join("escape.txt");
            if std::os::unix::fs::symlink(dir.parent().unwrap().join("definitely-outside.txt"), &link).is_ok() {
                let resp = app.clone().oneshot(get("/files/0/escape.txt")).await.unwrap();
                assert_eq!(resp.status(), StatusCode::NOT_FOUND);
            }
        }

        // Embedded web UI: GET / serves index.html, unknown paths 404.
        let resp = app.clone().oneshot(get("/")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let ct = resp.headers().get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
        assert!(ct.starts_with("text/html"), "ct={ct}");
        assert!(!body_string(resp).await.is_empty());
        let resp = app.clone().oneshot(get("/definitely-not-a-real-file.js")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
        let resp = app.clone().oneshot(get("/api/nope")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
        let body = body_string(resp).await;
        assert!(body.contains("\"error\""));

        // POST /api/reindex rebuilds using the stored roots.
        let resp = app.clone().oneshot(Request::builder().method("POST").uri("/api/reindex").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let body = body_string(resp).await;
        // `aether/assets/models/hello.glb` in the temp root is indexed as `base/hello`.
        assert!(body.contains("\"key\":\"base/hello\""), "body: {body}");
        assert!(body.contains("\"assets\":1"), "body: {body}");

        let _ = fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn state_body_limit_and_missing_state_dir() {
        let dir = crate::util::temp_dir("server-limit");
        let (st, app) = test_state(&dir);
        // Oversized body -> 413 and nothing written.
        let big = format!("{{\"pad\":\"{}\"}}", "x".repeat(MAX_STATE_BYTES + 1024));
        let req = Request::builder().method("POST").uri("/api/state").body(Body::from(big)).unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::PAYLOAD_TOO_LARGE);
        assert!(!st.state_path.exists());
        // Small body creates parent directories on save.
        let req = Request::builder()
            .method("POST")
            .uri("/api/state")
            .body(Body::from(r#"{"assets":{"a1-homes/stable":{"status":"ok"}}}"#))
            .unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        assert!(st.state_path.is_file());
        assert_eq!(load_state(&st.state_path)["assets"]["a1-homes/stable"]["status"], "ok");
        // Export reflects saved state.
        let resp = app.clone().oneshot(get("/api/export")).await.unwrap();
        assert!(body_string(resp).await.contains("a1-homes/stable"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn comments_api_and_export() {
        let dir = crate::util::temp_dir("server-comments");
        let (st, app) = test_state(&dir);

        // No state yet -> empty feed with the documented structure.
        let resp = app.clone().oneshot(get("/api/comments")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        assert_eq!(body_string(resp).await.trim(), r#"{"open":[],"resolved":[],"count_open":0,"count_resolved":0}"#);

        // Corrupt state file -> still an empty feed, never an error.
        fs::create_dir_all(st.state_path.parent().unwrap()).unwrap();
        fs::write(&st.state_path, b"{not json").unwrap();
        let resp = app.clone().oneshot(get("/api/comments")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        assert_eq!(body_string(resp).await.trim(), r#"{"open":[],"resolved":[],"count_open":0,"count_resolved":0}"#);

        // POST a state containing one open + one resolved comment (array shape) plus other review data.
        let body = r#"{
            "viewed": {"asset:base/thing": true},
            "status": {},
            "notes": {},
            "updated_at": 1798467599514,
            "comments": [
                {"id": "c1", "assetKey": "aether/assets/models/pairs/x", "state": "intact", "variant": "lod0", "clip": "idle",
                 "text": "Weapon clips through the shield", "status": "open", "created_at": 1798467599000},
                {"id": "c2", "assetKey": "aether/assets/models/pairs/x", "text": "Fixed normals", "status": "resolved", "created_at": 1798467598000}
            ]
        }"#;
        let req = Request::builder().method("POST").uri("/api/state").body(Body::from(body)).unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        // Comments were persisted verbatim alongside the rest of the state.
        let saved = load_state(&st.state_path);
        assert_eq!(saved["comments"].as_array().map(|a| a.len()), Some(2));
        assert_eq!(saved["viewed"]["asset:base/thing"], true);

        // GET /api/comments (default: both groups, counts, normalised fields).
        let resp = app.clone().oneshot(get("/api/comments")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let feed: Value = serde_json::from_str(&body_string(resp).await).unwrap();
        assert_eq!(feed["count_open"], 1);
        assert_eq!(feed["count_resolved"], 1);
        assert_eq!(feed["open"][0]["id"], "c1");
        assert_eq!(feed["open"][0]["assetKey"], "aether/assets/models/pairs/x");
        assert_eq!(feed["open"][0]["assetName"], "");
        assert_eq!(feed["open"][0]["clip"], "idle");
        assert_eq!(feed["open"][0]["state"], "intact");
        assert_eq!(feed["open"][0]["variant"], "lod0");
        assert_eq!(feed["open"][0]["text"], "Weapon clips through the shield");
        assert_eq!(feed["open"][0]["status"], "open");
        assert_eq!(feed["open"][0]["created_at"], 1_798_467_599_000u64);
        assert_eq!(feed["resolved"][0]["id"], "c2");
        assert_eq!(feed["resolved"][0]["status"], "resolved");

        // ?status=open / resolved / all
        let resp = app.clone().oneshot(get("/api/comments?status=open")).await.unwrap();
        let feed: Value = serde_json::from_str(&body_string(resp).await).unwrap();
        assert_eq!((feed["count_open"].as_u64(), feed["count_resolved"].as_u64()), (Some(1), Some(0)));
        assert_eq!(feed["resolved"].as_array().map(|a| a.len()), Some(0));
        assert_eq!(feed["open"].as_array().map(|a| a.len()), Some(1));
        let resp = app.clone().oneshot(get("/api/comments?status=resolved")).await.unwrap();
        let feed: Value = serde_json::from_str(&body_string(resp).await).unwrap();
        assert_eq!((feed["count_open"].as_u64(), feed["count_resolved"].as_u64()), (Some(0), Some(1)));
        assert_eq!(feed["open"].as_array().map(|a| a.len()), Some(0));
        let resp = app.clone().oneshot(get("/api/comments?status=all")).await.unwrap();
        let feed: Value = serde_json::from_str(&body_string(resp).await).unwrap();
        assert_eq!((feed["count_open"].as_u64(), feed["count_resolved"].as_u64()), (Some(1), Some(1)));

        // GET /api/export contains the Comments section at the top, open before resolved.
        let resp = app.clone().oneshot(get("/api/export")).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let md = body_string(resp).await;
        let cpos = md.find("## Comments").expect("comments section");
        let ppos = md.find("## Progress").expect("progress section");
        assert!(cpos < ppos, "comments must come before progress");
        let opos = md.find("### Open comments (1)").expect("open heading");
        let rpos = md.find("### Resolved comments (1)").expect("resolved heading");
        assert!(opos < rpos);
        assert!(md.contains("#### Comment `c1` — `aether/assets/models/pairs/x`"));
        assert!(md.contains("- Context: state `intact`, variant `lod0`, clip `idle`"));
        assert!(md.contains("  > Weapon clips through the shield"));
        assert!(md.contains("- Created: 1798467599000"));
        assert!(md.contains("#### Comment `c2` — `aether/assets/models/pairs/x`"));
        assert!(md.contains("  > Fixed normals"));

        // Map shape (id -> object) is accepted too and asset names resolve from the index.
        let body2 = r#"{"comments": {"k1": {"assetKey": "f2-world-b/icon_house", "text": "Blurry at 16px", "created_at": 5}}}"#;
        let req = Request::builder().method("POST").uri("/api/state").body(Body::from(body2)).unwrap();
        let resp = app.clone().oneshot(req).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        // Reindex so the temp root's files (if any) are in the index; here assetName stays empty for unknown key.
        let resp = app.clone().oneshot(get("/api/comments")).await.unwrap();
        let feed: Value = serde_json::from_str(&body_string(resp).await).unwrap();
        assert_eq!(feed["count_open"], 1);
        assert_eq!(feed["count_resolved"], 0);
        assert_eq!(feed["open"][0]["id"], "k1");
        assert_eq!(feed["open"][0]["status"], "open");
        assert_eq!(feed["open"][0]["text"], "Blurry at 16px");
        // Export still renders resolved-empty cleanly.
        let resp = app.clone().oneshot(get("/api/export")).await.unwrap();
        let md = body_string(resp).await;
        assert!(md.contains("### Open comments (1)"));
        assert!(md.contains("### Resolved comments (0)\n\n_None._"));
        let _ = fs::remove_dir_all(&dir);
    }
}
