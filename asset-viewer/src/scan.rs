//! Fast, panic-free asset indexing: root discovery, GLB header parsing, WAV headers,
//! filename -> state/variant parsing, canonical de-duplication across worktrees, and
//! metadata / renders / docs / builders collection.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;

use serde_json::{Map, Value};

use crate::model::*;
use crate::util::*;

/// Root passed in from the CLI (absolute path, display label, main flag).
#[derive(Debug, Clone)]
pub struct RootSpec {
    pub path: PathBuf,
    pub label: String,
    pub is_main: bool,
}

/// Docs picked up from the pair tools directory, in this order.
const DOC_NAMES: &[&str] = &[
    "QWEN_NOTES.md",
    "log.md",
    "decision.md",
    "PICKUP.md",
    "HANDOFF.md",
    "COLLAPSE_STORY.md",
    "VILLAGE_LAYOUTS.md",
    "SKY_OBJECTS.md",
    "WATER_OBJECTS.md",
];

const STATE_ORDER: &[&str] = &[
    "under_construction",
    "intact",
    "damaged",
    "destroyed",
    "ruined",
    "ruined_stone",
    "broken",
    "rebuilt",
    "default",
];

// ---------------------------------------------------------------------------
// Generic parallel map (std only)
// ---------------------------------------------------------------------------

/// Run `f` over `items` on up to 16 scoped threads, preserving input order.
pub fn parallel_map<T, R, F>(items: Vec<T>, f: F) -> Vec<R>
where
    T: Send + Sync,
    R: Send,
    F: Fn(&T) -> R + Sync,
{
    let n = items.len();
    if n == 0 {
        return Vec::new();
    }
    let threads = std::thread::available_parallelism()
        .map(|v| v.get())
        .unwrap_or(4)
        .clamp(1, 16)
        .min(n);
    if threads <= 1 {
        return items.iter().map(&f).collect();
    }
    let collected: Mutex<Vec<(usize, R)>> = Mutex::new(Vec::with_capacity(n));
    let next = AtomicUsize::new(0);
    std::thread::scope(|scope| {
        for _ in 0..threads {
            scope.spawn(|| {
                let mut local: Vec<(usize, R)> = Vec::new();
                loop {
                    let i = next.fetch_add(1, Ordering::Relaxed);
                    if i >= n {
                        break;
                    }
                    local.push((i, f(&items[i])));
                }
                let mut guard = collected.lock().unwrap_or_else(|p| p.into_inner());
                guard.extend(local);
            });
        }
    });
    let mut all = collected.into_inner().unwrap_or_else(|p| p.into_inner());
    all.sort_by_key(|(i, _)| *i);
    all.into_iter().map(|(_, r)| r).collect()
}

// ---------------------------------------------------------------------------
// Filename parsing
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum VariantKind {
    Lod(u32),
    Limbs,
    Dismembered,
}

impl VariantKind {
    pub fn name(&self) -> String {
        match self {
            VariantKind::Lod(n) => format!("lod{}", n),
            VariantKind::Limbs => "limbs".to_string(),
            VariantKind::Dismembered => "dismembered".to_string(),
        }
    }
    pub fn lod(&self) -> Option<u32> {
        match self {
            VariantKind::Lod(n) => Some(*n),
            _ => None,
        }
    }
    fn token(t: &str) -> Option<VariantKind> {
        let lower = t.to_ascii_lowercase();
        if let Some(num) = lower.strip_prefix("lod") {
            if !num.is_empty() && num.chars().all(|c| c.is_ascii_digit()) {
                if let Ok(n) = num.parse::<u32>() {
                    return Some(VariantKind::Lod(n));
                }
            }
            return None;
        }
        match lower.as_str() {
            "limbs" => Some(VariantKind::Limbs),
            "dismembered" | "dismember" => Some(VariantKind::Dismembered),
            _ => None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedName {
    pub state: String,
    pub variant: String,
    pub lod: Option<u32>,
    /// `None` means the filename carried no variant token (variant `default`).
    pub variant_kind: Option<VariantKind>,
}

/// Parse a GLB file stem against its asset id.
///
/// - strips a leading `<id>_` prefix when present;
/// - `lod0|lod1|...` -> variant `lodN`; `limbs` -> `limbs`; `dismembered|dismember` -> `dismembered`;
/// - remaining tokens joined with `_` become the state (`default` when empty).
///
/// Returns `None` when the filename neither belongs to `id` nor carries a variant token
/// (e.g. `raw.glb`, `opt.glb`, `dwarf_rig.glb` sitting in an asset directory).
pub fn parse_glb_name(id: &str, file_stem: &str) -> Option<ParsedName> {
    let tokens: Vec<&str> = if file_stem == id {
        Vec::new()
    } else if let Some(rest) = file_stem
        .strip_prefix(id)
        .and_then(|r| r.strip_prefix('_'))
    {
        rest.split('_').filter(|s| !s.is_empty()).collect()
    } else {
        // Different prefix: accept only when it carries an explicit variant token.
        let all: Vec<&str> = file_stem.split('_').filter(|s| !s.is_empty()).collect();
        if !all.iter().any(|t| VariantKind::token(t).is_some()) {
            return None;
        }
        all
    };

    let mut kind: Option<VariantKind> = None;
    let mut rest: Vec<&str> = Vec::new();
    for t in tokens {
        if let Some(v) = VariantKind::token(t) {
            if kind.is_none() {
                kind = Some(v);
            }
            // extra variant tokens are ignored rather than leaking into the state
        } else {
            rest.push(t);
        }
    }
    let (variant, lod) = match &kind {
        Some(k) => (k.name(), k.lod()),
        None => ("default".to_string(), None),
    };
    let state = if rest.is_empty() {
        "default".to_string()
    } else {
        rest.join("_").to_ascii_lowercase()
    };
    Some(ParsedName {
        state,
        variant,
        lod,
        variant_kind: kind,
    })
}

// ---------------------------------------------------------------------------
// Ordering helpers
// ---------------------------------------------------------------------------

fn state_rank(state: &str) -> (usize, String) {
    match STATE_ORDER.iter().position(|s| *s == state) {
        Some(i) => (i, String::new()),
        None => (STATE_ORDER.len(), state.to_string()),
    }
}

fn variant_rank(p: &ParsedName) -> (u8, u32, String) {
    match &p.variant_kind {
        Some(VariantKind::Lod(n)) => (0, *n, String::new()),
        Some(VariantKind::Limbs) => (1, 0, String::new()),
        Some(VariantKind::Dismembered) => (2, 0, String::new()),
        None => (3, 0, String::new()),
    }
}

/// Category for a pair/id combination (the mapping is part of the asset contract).
pub fn category_for(pair: &str, id: &str) -> &'static str {
    match pair {
        "a1-homes" | "a2-civic" | "b1-work-a" => "building",
        "b2-work-b" => {
            if id == "mine_cart" {
                "world"
            } else {
                "building"
            }
        }
        "c1-faith-a" => {
            if id == "graveyard" || id == "ruined_castle" {
                "world"
            } else {
                "building"
            }
        }
        "c2-defence" => {
            if id.starts_with("barricade") {
                "world"
            } else {
                "building"
            }
        }
        "f1-world-a" => {
            if id == "dwarf_shrine" || id == "ruined_church" || id.starts_with("outpost_") {
                "building"
            } else {
                "world"
            }
        }
        "f2-world-b" => "world",
        "gate" => {
            if id == "house_01" {
                "building"
            } else {
                "creature"
            }
        }
        "d-creatures" => "creature",
        "e1-dwarves" => "character",
        "f3-sky" => "sky",
        "f3-water" => "water",
        "custom" | "shared" => "custom",
        "base" => "base",
        _ => "world",
    }
}

fn category_rank(c: &str) -> usize {
    match c {
        "building" => 0,
        "world" => 1,
        "creature" => 2,
        "character" => 3,
        "sky" => 4,
        "water" => 5,
        "custom" => 6,
        "base" => 7,
        "icon" => 8,
        "portrait" => 9,
        _ => 10,
    }
}

fn is_lod_token(t: &str) -> bool {
    let lower = t.to_ascii_lowercase();
    match lower.strip_prefix("lod") {
        Some(num) => !num.is_empty() && num.chars().all(|c| c.is_ascii_digit()),
        None => false,
    }
}

/// `elf_female_gear_lod0` -> `elf_female_gear`; `imp` -> `imp`.
fn base_name_from_stem(stem: &str) -> String {
    if let Some((prefix, last)) = stem.rsplit_once('_') {
        if is_lod_token(last) && !prefix.is_empty() {
            return prefix.to_string();
        }
    }
    stem.to_string()
}

/// Intermediate files that are never real asset states.
fn skip_glb_name(file_name: &str) -> bool {
    let lower = file_name.to_ascii_lowercase();
    if !lower.ends_with(".glb") || lower.starts_with("tmp_") || lower.starts_with('.') {
        return true;
    }
    let stem = &lower[..lower.len() - 4];
    if stem.is_empty()
        || stem == "raw"
        || stem == "opt"
        || stem.ends_with("_raw")
        || stem.ends_with("_tmp")
        || stem.ends_with("_rig")
    {
        return true;
    }
    false
}

// ---------------------------------------------------------------------------
// GLB parsing
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Default, PartialEq)]
pub struct GlbInfo {
    pub tris: u64,
    pub skinned: bool,
    pub animations: Vec<AnimClip>,
    pub bounds_min: Option<[f64; 3]>,
    pub bounds_max: Option<[f64; 3]>,
    pub materials: usize,
    pub textures: usize,
    pub has_emissive: bool,
    pub sockets: Vec<String>,
}

/// Parse a GLB file: header + JSON chunk only (never reads the binary buffer).
pub fn parse_glb_file(path: &Path) -> Result<GlbInfo, String> {
    let mut f = fs::File::open(path).map_err(|e| format!("open: {e}"))?;
    let mut header = [0u8; 12];
    f.read_exact(&mut header).map_err(|e| format!("header: {e}"))?;
    if &header[0..4] != b"glTF" {
        return Err("not a GLB (bad magic)".to_string());
    }
    let version = u32::from_le_bytes([header[4], header[5], header[6], header[7]]);
    if version != 2 {
        return Err(format!("unsupported glTF version {}", version));
    }
    let total_len = u32::from_le_bytes([header[8], header[9], header[10], header[11]]) as u64;
    if total_len < 20 {
        return Err("GLB too short".to_string());
    }
    let mut chunk_hdr = [0u8; 8];
    f.read_exact(&mut chunk_hdr).map_err(|e| format!("chunk header: {e}"))?;
    let chunk_len = u32::from_le_bytes([chunk_hdr[0], chunk_hdr[1], chunk_hdr[2], chunk_hdr[3]]) as usize;
    if &chunk_hdr[4..8] != b"JSON" {
        return Err("first GLB chunk is not JSON".to_string());
    }
    if chunk_len == 0 || chunk_len > 64 * 1024 * 1024 {
        return Err(format!("unreasonable JSON chunk size {}", chunk_len));
    }
    let mut buf = vec![0u8; chunk_len];
    f.read_exact(&mut buf).map_err(|e| format!("json chunk: {e}"))?;
    let mut end = buf.len();
    while end > 0 && matches!(buf[end - 1], 0 | b' ' | b'\n' | b'\r' | b'\t') {
        end -= 1;
    }
    if end == 0 {
        return Err("empty JSON chunk".to_string());
    }
    let json: Value = serde_json::from_slice(&buf[..end]).map_err(|e| format!("bad JSON: {e}"))?;
    Ok(extract_glb_info(&json))
}

/// Parse a `.glb` (binary header + JSON chunk) or `.gltf` (plain JSON) model file.
/// `.gltf` files are read best-effort; unsupported/broken JSON becomes an `Err`.
pub fn parse_model_file(path: &Path) -> Result<GlbInfo, String> {
    let is_gltf = path
        .extension()
        .map(|e| e.eq_ignore_ascii_case("gltf"))
        .unwrap_or(false);
    if is_gltf {
        let data = fs::read(path).map_err(|e| format!("open: {e}"))?;
        let json: Value = serde_json::from_slice(&data).map_err(|e| format!("bad glTF JSON: {e}"))?;
        if !json.is_object() {
            return Err("glTF JSON is not an object".to_string());
        }
        Ok(extract_glb_info(&json))
    } else {
        parse_glb_file(path)
    }
}

fn vec3_from_json(v: &Value) -> Option<[f64; 3]> {
    let arr = v.as_array()?;
    if arr.len() < 3 {
        return None;
    }
    let x = arr[0].as_f64()?;
    let y = arr[1].as_f64()?;
    let z = arr[2].as_f64()?;
    if x.is_finite() && y.is_finite() && z.is_finite() {
        Some([x, y, z])
    } else {
        None
    }
}

/// Extract summary info from a parsed glTF JSON document. Pure and panic-free.
pub fn extract_glb_info(json: &Value) -> GlbInfo {
    let mut info = GlbInfo::default();
    let accessors = json.get("accessors").and_then(Value::as_array);
    let accessor_count = |idx: u64| -> Option<u64> {
        accessors?
            .get(usize::try_from(idx).ok()?)?
            .get("count")?
            .as_u64()
    };

    // Meshes -> triangles + POSITION bounds.
    if let Some(meshes) = json.get("meshes").and_then(Value::as_array) {
        for mesh in meshes {
            let Some(prims) = mesh.get("primitives").and_then(Value::as_array) else {
                continue;
            };
            for prim in prims {
                let indexed = prim
                    .get("indices")
                    .and_then(Value::as_u64)
                    .and_then(accessor_count);
                let position_acc = prim
                    .get("attributes")
                    .and_then(|a| a.get("POSITION"))
                    .and_then(Value::as_u64);
                let count = indexed.or_else(|| position_acc.and_then(accessor_count));
                if let Some(c) = count {
                    info.tris = info.tris.saturating_add(c / 3);
                }
                if let (Some(acc), Some(accs)) = (position_acc, accessors) {
                    if let Some(a) = usize::try_from(acc).ok().and_then(|i| accs.get(i)) {
                        if let Some(mn) = a.get("min").and_then(vec3_from_json) {
                            info.bounds_min = Some(match info.bounds_min {
                                Some(cur) => [
                                    cur[0].min(mn[0]),
                                    cur[1].min(mn[1]),
                                    cur[2].min(mn[2]),
                                ],
                                None => mn,
                            });
                        }
                        if let Some(mx) = a.get("max").and_then(vec3_from_json) {
                            info.bounds_max = Some(match info.bounds_max {
                                Some(cur) => [
                                    cur[0].max(mx[0]),
                                    cur[1].max(mx[1]),
                                    cur[2].max(mx[2]),
                                ],
                                None => mx,
                            });
                        }
                    }
                }
            }
        }
    }

    info.skinned = json
        .get("skins")
        .and_then(Value::as_array)
        .map(|a| !a.is_empty())
        .unwrap_or(false);

    if let Some(anims) = json.get("animations").and_then(Value::as_array) {
        for (i, a) in anims.iter().enumerate() {
            let name = a
                .get("name")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .unwrap_or_else(|| format!("anim_{}", i));
            let mut duration = 0.0f64;
            if let Some(samplers) = a.get("samplers").and_then(Value::as_array) {
                for s in samplers {
                    if let Some(in_acc) = s.get("input").and_then(Value::as_u64) {
                        if let Some(mx) = accessors
                            .and_then(|accs| usize::try_from(in_acc).ok().and_then(|k| accs.get(k)))
                            .and_then(|acc| acc.get("max"))
                            .and_then(|m| m.get(0))
                            .and_then(Value::as_f64)
                        {
                            if mx.is_finite() && mx > duration {
                                duration = mx;
                            }
                        }
                    }
                }
            }
            match info.animations.iter_mut().find(|c| c.name == name) {
                Some(existing) => {
                    if duration > existing.duration {
                        existing.duration = duration;
                    }
                }
                None => info.animations.push(AnimClip { name, duration }),
            }
        }
    }

    info.materials = json
        .get("materials")
        .and_then(Value::as_array)
        .map(|a| a.len())
        .unwrap_or(0);
    info.textures = json
        .get("textures")
        .and_then(Value::as_array)
        .map(|a| a.len())
        .or_else(|| {
            json.get("images")
                .and_then(Value::as_array)
                .map(|a| a.len())
        })
        .unwrap_or(0);

    if let Some(mats) = json.get("materials").and_then(Value::as_array) {
        for m in mats {
            if let Some(f) = m.get("emissiveFactor").and_then(Value::as_array) {
                if f.iter().any(|x| {
                    x.as_f64()
                        .map(|n| n.is_finite() && n.abs() > 1e-6)
                        .unwrap_or(false)
                }) {
                    info.has_emissive = true;
                }
            }
            if let Some(strength) = m
                .pointer("/extensions/KHR_materials_emissive_strength/emissiveStrength")
                .and_then(Value::as_f64)
            {
                if strength.is_finite() && strength.abs() > 1e-6 {
                    info.has_emissive = true;
                }
            }
        }
    }

    if let Some(nodes) = json.get("nodes").and_then(Value::as_array) {
        for n in nodes {
            if let Some(name) = n.get("name").and_then(Value::as_str) {
                let is_socket = name.to_ascii_lowercase().contains("socket")
                    || matches!(name, "Head" | "Core" | "Lens" | "Beacon");
                if is_socket && !info.sockets.iter().any(|s| s == name) {
                    info.sockets.push(name.to_string());
                }
            }
        }
    }

    info
}

// ---------------------------------------------------------------------------
// WAV parsing
// ---------------------------------------------------------------------------

/// Best-effort WAV (RIFF/RF64) duration in seconds from header chunks only.
pub fn parse_wav_duration(bytes: &[u8]) -> Option<f64> {
    if bytes.len() < 12 {
        return None;
    }
    if &bytes[0..4] != b"RIFF" && &bytes[0..4] != b"RF64" {
        return None;
    }
    if &bytes[8..12] != b"WAVE" {
        return None;
    }
    let mut pos = 12usize;
    let mut byte_rate: u32 = 0;
    let mut sample_rate: u32 = 0;
    let mut channels: u16 = 0;
    let mut bits: u16 = 0;
    let mut block_align: u16 = 0;
    let mut data_size: Option<u64> = None;
    let mut guard = 0;
    while pos + 8 <= bytes.len() && guard < 512 {
        guard += 1;
        let id = &bytes[pos..pos + 4];
        let size = u32::from_le_bytes([
            bytes[pos + 4],
            bytes[pos + 5],
            bytes[pos + 6],
            bytes[pos + 7],
        ]) as u64;
        let body = pos + 8;
        if id == b"fmt " && body + 16 <= bytes.len() {
            channels = u16::from_le_bytes([bytes[body + 2], bytes[body + 3]]);
            sample_rate = u32::from_le_bytes([
                bytes[body + 4],
                bytes[body + 5],
                bytes[body + 6],
                bytes[body + 7],
            ]);
            byte_rate = u32::from_le_bytes([
                bytes[body + 8],
                bytes[body + 9],
                bytes[body + 10],
                bytes[body + 11],
            ]);
            block_align = u16::from_le_bytes([bytes[body + 12], bytes[body + 13]]);
            bits = u16::from_le_bytes([bytes[body + 14], bytes[body + 15]]);
        } else if id == b"data" {
            let avail = (bytes.len() - body) as u64;
            let sz = if size == 0 || size > avail { avail } else { size };
            data_size = Some(sz);
            break;
        }
        let padded = match size.checked_add(size & 1) {
            Some(v) => v,
            None => break,
        };
        match (body as u64).checked_add(padded) {
            Some(next) if next <= bytes.len() as u64 => pos = next as usize,
            _ => break,
        }
    }
    let data = data_size?;
    let mut rate = byte_rate as f64;
    if rate <= 0.0 && block_align > 0 {
        rate = sample_rate as f64 * block_align as f64;
    }
    if rate <= 0.0 {
        rate = sample_rate as f64 * channels as f64 * bits as f64 / 8.0;
    }
    if !(rate > 0.0) {
        return None;
    }
    let dur = data as f64 / rate;
    if dur.is_finite() {
        Some(dur)
    } else {
        None
    }
}

// ---------------------------------------------------------------------------
// Root discovery + branch detection
// ---------------------------------------------------------------------------

fn unique_label(base: &str, used: &mut Vec<String>) -> String {
    let mut label = base.to_string();
    let mut n = 2;
    while used.iter().any(|u| u == &label) {
        label = format!("{}-{}", base, n);
        n += 1;
    }
    used.push(label.clone());
    label
}

fn worktree_candidates(base: &Path, out: &mut Vec<PathBuf>) {
    let mut sibs: Vec<PathBuf> = Vec::new();
    if let Some(parent) = base.parent() {
        sibs.push(parent.join("Aether-Game-worktrees"));
    }
    sibs.push(base.join("Aether-Game-worktrees"));
    for sib in sibs {
        let Ok(rd) = fs::read_dir(&sib) else {
            continue;
        };
        let mut dirs: Vec<(String, PathBuf)> = Vec::new();
        for entry in rd.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let lower = name.to_ascii_lowercase();
            if name.starts_with('.') || lower == "asset-bible" || lower == "asset-viewer" {
                continue;
            }
            let p = entry.path();
            if !p.is_dir() {
                continue;
            }
            let has_assets = p.join("aether").join("assets").is_dir()
                || p.join("assets").is_dir()
                || p.join("aether").join("assets").join("packs").join("audio").is_dir();
            if has_assets {
                dirs.push((name, p));
            }
        }
        dirs.sort_by(|a, b| a.0.cmp(&b.0));
        out.extend(dirs.into_iter().map(|(_, p)| p));
    }
}

/// Resolve CLI roots (default: cwd), optionally add sibling worktrees.
/// The first root is labelled `main` / `is_main = true`; the rest use their directory name.
pub fn resolve_roots(cli_roots: &[PathBuf], all_worktrees: bool) -> Vec<RootSpec> {
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    let initial: Vec<PathBuf> = if cli_roots.is_empty() {
        vec![cwd.clone()]
    } else {
        cli_roots
            .iter()
            .map(|p| if p.is_absolute() { p.clone() } else { cwd.join(p) })
            .collect()
    };
    let mut paths: Vec<PathBuf> = Vec::new();
    for p in initial {
        let abs = p.canonicalize().unwrap_or(p);
        if !abs.is_dir() {
            eprintln!("warning: skipping root (not a directory): {}", display_path(&abs));
            continue;
        }
        if !paths.iter().any(|q| q == &abs) {
            paths.push(abs);
        }
    }
    if all_worktrees {
        let bases = paths.clone();
        let mut extra: Vec<PathBuf> = Vec::new();
        for base in &bases {
            worktree_candidates(base, &mut extra);
        }
        for c in extra {
            let c = c.canonicalize().unwrap_or(c);
            if c.is_dir() && !paths.iter().any(|q| q == &c) {
                paths.push(c);
            }
        }
    }
    let mut used: Vec<String> = Vec::new();
    let mut specs = Vec::new();
    for (i, p) in paths.into_iter().enumerate() {
        let base_label = if i == 0 {
            "main".to_string()
        } else {
            p.file_name()
                .map(|s| s.to_string_lossy().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| format!("root{}", i))
        };
        let label = unique_label(&base_label, &mut used);
        specs.push(RootSpec {
            path: p,
            label,
            is_main: i == 0,
        });
    }
    specs
}

/// Best-effort branch name from `<root>/.git` (dir or `gitdir: <path>` file) + `HEAD`.
pub fn detect_branch(root: &Path) -> String {
    let dot_git = root.join(".git");
    let gitdir: Option<PathBuf> = if dot_git.is_dir() {
        Some(dot_git)
    } else if dot_git.is_file() {
        fs::read_to_string(&dot_git).ok().and_then(|s| {
            let line = s.lines().next()?.trim();
            let rest = line.strip_prefix("gitdir:")?.trim();
            if rest.is_empty() {
                return None;
            }
            let p = PathBuf::from(rest);
            Some(if p.is_absolute() { p } else { root.join(p) })
        })
    } else {
        None
    };
    let Some(gitdir) = gitdir else {
        return String::new();
    };
    let Ok(head) = fs::read_to_string(gitdir.join("HEAD")) else {
        return String::new();
    };
    let head = head.trim();
    let Some(reference) = head.strip_prefix("ref:") else {
        return String::new();
    };
    let reference = reference.trim();
    reference
        .strip_prefix("refs/heads/")
        .map(|s| s.to_string())
        .unwrap_or_default()
}

// ---------------------------------------------------------------------------
// Occurrence collection
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
struct ScanCtx {
    root_id: usize,
    root_path: PathBuf,
}

#[derive(Debug, Clone)]
struct Occurrence {
    key: String,
    pair: String,
    id: String,
    category: String,
    root_id: usize,
    rel: String,
    size: u64,
    mtime_ms: u64,
    /// Basename (no `.json`) of the metadata file looked up in the asset directory.
    meta_stem: String,
    state: String,
    parsed: ParsedName,
    file_name: String,
}

struct FileStat {
    size: u64,
    mtime_ms: u64,
}

fn file_stat(path: &Path) -> Option<FileStat> {
    let md = fs::metadata(path).ok()?;
    if !md.is_file() {
        return None;
    }
    let mtime_ms = md
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    Some(FileStat {
        size: md.len(),
        mtime_ms,
    })
}

fn parent_rel(rel: &str) -> String {
    match rel.rsplit_once('/') {
        Some((p, _)) => p.to_string(),
        None => String::new(),
    }
}

fn file_name_of(rel: &str) -> &str {
    rel.rsplit('/').next().unwrap_or(rel)
}

#[allow(clippy::too_many_arguments)]
fn push_occ(
    out: &mut Vec<Occurrence>,
    ctx: &ScanCtx,
    rel: String,
    pair: &str,
    id: &str,
    category: &str,
    meta_stem: &str,
    name_for_parse: &str,
) {
    let file_name = file_name_of(&rel).to_string();
    if skip_glb_name(&file_name) {
        return;
    }
    let stem = &file_name[..file_name.len() - 4];
    let Some(parsed) = parse_glb_name(name_for_parse, stem) else {
        return;
    };
    let abs = ctx.root_path.join(&rel);
    let Some(st) = file_stat(&abs) else {
        return;
    };
    out.push(Occurrence {
        key: format!("{}/{}", pair, id),
        pair: pair.to_string(),
        id: id.to_string(),
        category: category.to_string(),
        root_id: ctx.root_id,
        rel,
        size: st.size,
        mtime_ms: st.mtime_ms,
        meta_stem: meta_stem.to_string(),
        state: parsed.state.clone(),
        parsed,
        file_name,
    });
}

fn is_skippable_dir_name(name: &str) -> bool {
    name.starts_with('.') || name.starts_with('_')
}

fn sorted_entries(dir: &Path) -> Vec<(String, PathBuf)> {
    let mut out: Vec<(String, PathBuf)> = Vec::new();
    let Ok(rd) = fs::read_dir(dir) else {
        return out;
    };
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        out.push((name, e.path()));
    }
    out.sort_by(|a, b| a.0.cmp(&b.0));
    out
}

/// Recursively collect `.glb` files under `dir`, limited to `depth` directory levels,
/// returning rel paths (relative to the root, prefixed with `rel_prefix`).
fn walk_glbs(dir: &Path, rel_prefix: &str, depth: usize, out: &mut Vec<String>) {
    for (name, path) in sorted_entries(dir) {
        if is_skippable_dir_name(&name) {
            continue;
        }
        let rel = format!("{}/{}", rel_prefix, name);
        if path.is_dir() {
            if depth > 0 {
                walk_glbs(&path, &rel, depth - 1, out);
            }
        } else if name.to_ascii_lowercase().ends_with(".glb") {
            out.push(rel);
        }
    }
}

fn scan_pair_asset_dir(
    out: &mut Vec<Occurrence>,
    ctx: &ScanCtx,
    pair: &str,
    asset_dir: &Path,
    rel_prefix: &str,
) {
    for (id, path) in sorted_entries(asset_dir) {
        if is_skippable_dir_name(&id) || !path.is_dir() {
            continue;
        }
        let rel_base = format!("{}/{}", rel_prefix, id);
        let mut files = Vec::new();
        walk_glbs(&path, &rel_base, 3, &mut files);
        let category = category_for(pair, &id);
        for rel in files {
            push_occ(out, ctx, rel, pair, &id, category, &id, &id);
        }
    }
}

fn scan_pairs_dir(
    out: &mut Vec<Occurrence>,
    ctx: &ScanCtx,
    pairs_dir: &Path,
    pairs_rel: &str,
) {
    if !pairs_dir.is_dir() {
        return;
    }
    for (pair, path) in sorted_entries(pairs_dir) {
        if is_skippable_dir_name(&pair) || !path.is_dir() {
            continue;
        }
        let rel_prefix = format!("{}/{}", pairs_rel, pair);
        scan_pair_asset_dir(out, ctx, &pair, &path, &rel_prefix);
    }
}

/// `custom/`, `shared_attachments/` and `raider_gear/`: files directly in the folder and
/// one or two levels below (`<name>/<name>_lod0.glb` in the layer-1 build folders).
fn scan_named_model_dir(
    out: &mut Vec<Occurrence>,
    ctx: &ScanCtx,
    dir: &Path,
    rel_dir: &str,
    pair: &str,
    category: &str,
) {
    if !dir.is_dir() {
        return;
    }
    let mut files = Vec::new();
    walk_glbs(dir, rel_dir, 2, &mut files);
    for rel in files {
        let fname = file_name_of(&rel);
        if skip_glb_name(fname) {
            continue;
        }
        let stem = &fname[..fname.len() - 4];
        let name = base_name_from_stem(stem);
        if name.is_empty() {
            continue;
        }
        push_occ(out, ctx, rel, pair, &name, category, &name, &name);
    }
}

/// Base assets living in per-model folders like `iron_man/iron_man_lod0.glb` or
/// `web_slinger/chest_emblem_lod0.glb`.
fn scan_base_model_dir(
    out: &mut Vec<Occurrence>,
    ctx: &ScanCtx,
    dir: &Path,
    rel_dir: &str,
    dir_name: &str,
) {
    if !dir.is_dir() {
        return;
    }
    let mut files = Vec::new();
    walk_glbs(dir, rel_dir, 2, &mut files);
    let dir_prefix = format!("{}_", dir_name);
    for rel in files {
        let fname = file_name_of(&rel);
        if skip_glb_name(fname) {
            continue;
        }
        let stem = &fname[..fname.len() - 4];
        let name = if stem == dir_name || stem.starts_with(&dir_prefix) {
            dir_name.to_string()
        } else {
            base_name_from_stem(stem)
        };
        if name.is_empty() {
            continue;
        }
        push_occ(out, ctx, rel, "base", &name, "base", &name, &name);
    }
}

fn scan_models_tree(
    out: &mut Vec<Occurrence>,
    ctx: &ScanCtx,
    models_dir: &Path,
    models_rel: &str,
    is_aether: bool,
) {
    if !models_dir.is_dir() {
        return;
    }
    // Files directly in the models directory: base/<name>_lodN.glb
    for (name, path) in sorted_entries(models_dir) {
        if is_skippable_dir_name(&name) {
            continue;
        }
        let rel = format!("{}/{}", models_rel, name);
        if path.is_file() {
            if skip_glb_name(&name) {
                continue;
            }
            let stem = &name[..name.len() - 4];
            let base = base_name_from_stem(stem);
            if !base.is_empty() {
                push_occ(out, ctx, rel, "base", &base, "base", &base, &base);
            }
            continue;
        }
        if !path.is_dir() {
            continue;
        }
        match name.as_str() {
            "pairs" => scan_pairs_dir(out, ctx, &path, &rel),
            "custom" => {
                scan_named_model_dir(out, ctx, &path, &rel, "custom", "custom");
            }
            "shared_attachments" => {
                scan_named_model_dir(out, ctx, &path, &rel, "shared", "custom");
            }
            "raider_gear" => {
                scan_named_model_dir(out, ctx, &path, &rel, "base", "base");
            }
            // Legacy layer-1 gate layout: `assets/models/gate/<id>/...`
            "gate" if !is_aether => {
                scan_pair_asset_dir(out, ctx, "gate", &path, &rel);
            }
            other => {
                scan_base_model_dir(out, ctx, &path, &rel, other);
            }
        }
    }
}

fn scan_mobs(out: &mut Vec<Occurrence>, ctx: &ScanCtx) {
    let rel_dir = "aether/assets/packs/mobs";
    let dir = ctx
        .root_path
        .join("aether")
        .join("assets")
        .join("packs")
        .join("mobs");
    if !dir.is_dir() {
        return;
    }
    for (name, path) in sorted_entries(&dir) {
        if !path.is_file() || skip_glb_name(&name) {
            continue;
        }
        let stem = &name[..name.len() - 4];
        let raw = base_name_from_stem(stem);
        if raw.is_empty() {
            continue;
        }
        let id = format!("pack_{}", raw);
        let rel = format!("{}/{}", rel_dir, name);
        push_occ(out, ctx, rel, "base", &id, "base", &id, &raw);
    }
}

// ---------------------------------------------------------------------------
// Generic 3D project mode
// ---------------------------------------------------------------------------

/// Directory names never descended into by the generic scanner.
const GENERIC_SKIP_DIRS: &[&str] = &[
    ".git",
    "node_modules",
    "target",
    ".godot",
    "dist",
    "build",
    "iron_aether_swarm_pack",
    "__pycache__",
];

/// Relative directories (from the root) skipped by the generic scanner.
const GENERIC_SKIP_RELS: &[&str] = &["assets/fresh untouched assets", "assets/engines", "asset-viewer/web/vendor"];

fn generic_dir_skipped(rel: &str, name: &str) -> bool {
    if name.starts_with('.') || GENERIC_SKIP_DIRS.contains(&name) {
        return true;
    }
    GENERIC_SKIP_RELS
        .iter()
        .any(|skip| rel == *skip || rel.starts_with(&format!("{}/", skip)))
}

fn join_rel(prefix: &str, name: &str) -> String {
    if prefix.is_empty() {
        name.to_string()
    } else {
        format!("{}/{}", prefix, name)
    }
}

/// Recursively collect generic `.glb` / `.gltf` rel paths under `dir`.
fn walk_generic_models(dir: &Path, rel_dir: &str, depth: usize, out: &mut Vec<String>) {
    if depth > 32 {
        return;
    }
    for (name, path) in sorted_entries(dir) {
        let rel = join_rel(rel_dir, &name);
        // `symlink_metadata`-style check: entry.file_type() does not follow symlinks,
        // so symlinked directories/files are skipped (no cycles, no escaping the root).
        let Ok(ft) = fs::symlink_metadata(&path).map(|m| m.file_type()) else {
            continue;
        };
        if ft.is_dir() {
            if generic_dir_skipped(&rel, &name) {
                continue;
            }
            walk_generic_models(&path, &rel, depth + 1, out);
        } else if ft.is_file() {
            let lower = name.to_ascii_lowercase();
            if lower.ends_with(".glb") || lower.ends_with(".gltf") {
                out.push(rel);
            }
        }
    }
}

/// Infer a generic category from the folder path components.
fn generic_category(folder_rel: &str) -> &'static str {
    for comp in folder_rel.split('/') {
        let c = comp.to_ascii_lowercase();
        match c.as_str() {
            "chars" | "characters" | "character" | "heroes" => return "character",
            "buildings" | "building" => return "building",
            "props" | "prop" => return "prop",
            "env" | "environment" | "world" => return "world",
            "sky" => return "sky",
            "water" => return "water",
            "animation" | "animations" | "anim" | "anims" => return "animation",
            _ => {}
        }
    }
    "asset"
}

/// Parse a generic model filename against its group id. Plain `<name>.glb` becomes
/// `default`/`lod0`; files without an explicit variant token default to `lod0`.
pub fn parse_generic_name(id: &str, stem: &str) -> ParsedName {
    let (state, mut parsed) = match parse_glb_name(id, stem) {
        Some(p) => (p.state.clone(), p),
        None => {
            // Foreign stem inside the folder: keep it as its own state (default/lod0).
            let state = {
                let s = stem.to_ascii_lowercase();
                if s.is_empty() {
                    "default".to_string()
                } else {
                    s
                }
            };
            (
                state,
                ParsedName {
                    state: "default".to_string(),
                    variant: "default".to_string(),
                    lod: None,
                    variant_kind: None,
                },
            )
        }
    };
    if parsed.variant == "default" {
        parsed.variant = "lod0".to_string();
        parsed.lod = Some(0);
        parsed.variant_kind = Some(VariantKind::Lod(0));
    }
    parsed.state = state;
    parsed
}

fn scan_generic(out: &mut Vec<Occurrence>, ctx: &ScanCtx, skip_aether_dirs: bool) {
    let existing: HashSet<String> = out
        .iter()
        .filter(|o| o.root_id == ctx.root_id)
        .map(|o| o.rel.clone())
        .collect();
    let mut files = Vec::new();
    walk_generic_models(&ctx.root_path, "", 0, &mut files);
    for rel in files {
        if existing.contains(&rel) {
            continue;
        }
        if skip_aether_dirs
            && (rel.starts_with("aether/assets/models/")
                || rel.starts_with("assets/models/")
                || rel.starts_with("aether/assets/packs/"))
        {
            continue;
        }
        let fname = file_name_of(&rel).to_string();
        if fname.starts_with('.') {
            continue;
        }
        let lower = fname.to_ascii_lowercase();
        let ext_len = if lower.ends_with(".gltf") { 5 } else { 4 };
        if fname.len() <= ext_len {
            continue;
        }
        let stem = &fname[..fname.len() - ext_len];
        let stem_lower = stem.to_ascii_lowercase();
        if lower.starts_with("tmp_") || stem_lower.is_empty() || stem_lower.ends_with("_raw") {
            continue;
        }
        let folder_rel = parent_rel(&rel);
        let (key_suffix, id) = if folder_rel.is_empty() {
            let name = base_name_from_stem(stem);
            if name.is_empty() {
                continue;
            }
            (name.clone(), name)
        } else {
            let folder_id = folder_rel
                .rsplit('/')
                .next()
                .unwrap_or(&folder_rel)
                .to_string();
            (folder_rel.clone(), folder_id)
        };
        if key_suffix.is_empty() || id.is_empty() {
            continue;
        }
        let abs = ctx.root_path.join(&rel);
        let Some(st) = file_stat(&abs) else {
            continue;
        };
        let parsed = parse_generic_name(&id, stem);
        let category = generic_category(&folder_rel);
        out.push(Occurrence {
            key: format!("generic/{}", key_suffix),
            pair: "generic".to_string(),
            id: id.clone(),
            category: category.to_string(),
            root_id: ctx.root_id,
            rel,
            size: st.size,
            mtime_ms: st.mtime_ms,
            meta_stem: id,
            state: parsed.state.clone(),
            parsed,
            file_name: fname,
        });
    }
}

fn collect_occurrences(root_id: usize, root: &RootSpec, force_generic: bool) -> Vec<Occurrence> {
    let ctx = ScanCtx {
        root_id,
        root_path: root.path.clone(),
    };
    let mut occs = Vec::new();
    let aether_models = root.path.join("aether").join("assets").join("models");
    let layer1_models = root.path.join("assets").join("models");
    let aether_structure = root.path.join("aether").join("assets").is_dir()
        || layer1_models.is_dir();
    scan_models_tree(&mut occs, &ctx, &aether_models, "aether/assets/models", true);
    scan_models_tree(&mut occs, &ctx, &layer1_models, "assets/models", false);
    scan_mobs(&mut occs, &ctx);
    // Generic scan: always for roots without an Aether layout (auto-fallback),
    // or when --generic was passed explicitly (skipping Aether-owned dirs/files).
    if force_generic || !aether_structure {
        scan_generic(&mut occs, &ctx, aether_structure);
    }
    occs
}

// ---------------------------------------------------------------------------
// Canonical selection
// ---------------------------------------------------------------------------

/// Score for picking the canonical copy among identical asset keys across roots.
fn canonical_score(pair: &str, root_label: &str, is_main: bool, rel: &str) -> i32 {
    let mut score = 0i32;
    let pair_bonus = root_label == pair
        || (pair == "d-creatures" && root_label == "gate")
        || (matches!(pair, "shared" | "custom" | "base") && is_main);
    if pair_bonus {
        score += 100;
    }
    if is_main {
        score += 40;
    }
    if rel.starts_with("aether/assets/models") {
        score += 20;
    } else if rel.starts_with("assets/models") {
        score -= 10;
    }
    score
}

/// Total order: higher score first, then newer mtime, then lower root id, then rel path.
fn occurrence_cmp(
    a: &Occurrence,
    a_root: &RootSpec,
    b: &Occurrence,
    b_root: &RootSpec,
) -> std::cmp::Ordering {
    let sa = canonical_score(&a.pair, &a_root.label, a_root.is_main, &a.rel);
    let sb = canonical_score(&b.pair, &b_root.label, b_root.is_main, &b.rel);
    sb.cmp(&sa)
        .then_with(|| b.mtime_ms.cmp(&a.mtime_ms))
        .then_with(|| a.root_id.cmp(&b.root_id))
        .then_with(|| a.rel.cmp(&b.rel))
}

/// Pick the canonical occurrence for one asset key. Returns `None` for an empty slice.
fn pick_canonical<'a>(
    group: &'a [Occurrence],
    roots: &[RootSpec],
) -> Option<&'a Occurrence> {
    let mut best: Option<&Occurrence> = None;
    for occ in group {
        let Some(root) = roots.get(occ.root_id) else {
            continue;
        };
        match best {
            None => best = Some(occ),
            Some(cur) => {
                if let Some(cur_root) = roots.get(cur.root_id) {
                    if occurrence_cmp(occ, root, cur, cur_root) == std::cmp::Ordering::Less {
                        best = Some(occ);
                    }
                }
            }
        }
    }
    best
}

struct CanonAsset {
    key: String,
    pair: String,
    id: String,
    category: String,
    canonical: Occurrence,
    members: Vec<Occurrence>,
    other_roots: Vec<String>,
}

// ---------------------------------------------------------------------------
// Metadata, placement, renders, docs, builders
// ---------------------------------------------------------------------------

fn read_json_best_effort(path: &Path) -> Option<Value> {
    let data = fs::read(path).ok()?;
    serde_json::from_slice::<Value>(&data).ok()
}

fn meta_str(meta: &Value, keys: &[&str]) -> Option<String> {
    let obj = meta.as_object()?;
    for k in keys {
        if let Some(s) = obj.get(*k).and_then(Value::as_str) {
            let t = s.trim();
            if !t.is_empty() {
                return Some(t.to_string());
            }
        }
    }
    None
}

fn fmt_num(v: f64) -> String {
    if !v.is_finite() {
        return "0".to_string();
    }
    if (v.fract()).abs() < 1e-9 {
        format!("{}", v as i64)
    } else {
        let s = format!("{:.2}", v);
        let s = s.trim_end_matches('0').trim_end_matches('.');
        s.to_string()
    }
}

fn compact_footprint(fp: &Value) -> String {
    match fp {
        Value::Object(m) => {
            let w = m
                .get("width")
                .or_else(|| m.get("wall_w"))
                .and_then(Value::as_f64);
            let d = m
                .get("depth")
                .or_else(|| m.get("wall_d"))
                .and_then(Value::as_f64);
            match (w, d) {
                (Some(w), Some(d)) => format!("{} x {} m", fmt_num(w), fmt_num(d)),
                _ => serde_json::to_string(fp).unwrap_or_default(),
            }
        }
        Value::String(s) => s.clone(),
        other => serde_json::to_string(other).unwrap_or_default(),
    }
}

/// Compact `placement` summary extracted from raw asset metadata (best-effort).
pub fn placement_from_metadata(meta: &Value) -> Value {
    let Some(obj) = meta.as_object() else {
        return Value::Null;
    };
    let mut out = Map::new();
    const KEYS: &[&str] = &[
        "region_tag",
        "height",
        "door_direction",
        "door_clearance",
        "waterline_y",
        "submerged_depth_m",
        "height_above_water_m",
        "sky_role",
        "lod1_begin_distance_m",
        "placement_note",
        "usage_note",
        "placement",
        "mood_palette",
        "palette_note",
        "silhouette_note",
        "interact",
        "scene",
        "pivot",
        "units",
        "size",
    ];
    for k in KEYS {
        if let Some(v) = obj.get(*k) {
            if !v.is_null() {
                out.insert((*k).to_string(), v.clone());
            }
        }
    }
    if let Some(fp) = obj.get("footprint") {
        if !fp.is_null() {
            out.insert("footprint".to_string(), Value::String(compact_footprint(fp)));
        }
    }
    if !out.contains_key("lod1_begin_distance_m") {
        if let Some(d) = obj
            .get("lod")
            .and_then(|l| l.get("begin_distance_m"))
            .filter(|v| !v.is_null())
        {
            out.insert("lod1_begin_distance_m".to_string(), d.clone());
        }
    }
    if !out.contains_key("height") {
        if let Some(h) = obj
            .get("footprint")
            .and_then(|f| f.get("height"))
            .filter(|v| v.is_number())
        {
            out.insert("height".to_string(), h.clone());
        } else if let Some(h) = obj
            .get("size")
            .and_then(|s| s.get(1))
            .filter(|v| v.is_number())
        {
            out.insert("height".to_string(), h.clone());
        }
    }
    for (k, v) in obj {
        let is_tris = k.starts_with("triangles_")
            || (k.starts_with("lod") && k.ends_with("_triangles"));
        if is_tris && v.is_number() {
            out.insert(k.clone(), v.clone());
        }
    }
    if out.is_empty() {
        Value::Null
    } else {
        Value::Object(out)
    }
}

fn tools_dir_rel(pair: &str) -> String {
    if pair == "gate" {
        "assets/tools/asset-pipeline/gate".to_string()
    } else {
        format!("assets/tools/asset-pipeline/pairs/{}", pair)
    }
}

fn renders_dir_rel(pair: &str) -> String {
    if pair == "gate" {
        "assets/tools/asset-pipeline/gate/renders".to_string()
    } else {
        format!("assets/tools/asset-pipeline/pairs/{}/renders", pair)
    }
}

/// List PNGs in the pair renders folder matching `<id>.png` or `<id>_*.png`.
fn list_renders(root_path: &Path, root_id: usize, pair: &str, id: &str) -> Vec<RenderFile> {
    let dir_rel = renders_dir_rel(pair);
    let dir = root_path.join(&dir_rel);
    let id_lower = id.to_ascii_lowercase();
    let exact = format!("{}.png", id_lower);
    let prefix = format!("{}_", id_lower);
    let mut items: Vec<(String, String)> = Vec::new();
    if let Ok(rd) = fs::read_dir(&dir) {
        for e in rd.flatten() {
            let is_file = e.file_type().map(|t| t.is_file()).unwrap_or(false);
            if !is_file {
                continue;
            }
            let fname = e.file_name().to_string_lossy().to_string();
            let lower = fname.to_ascii_lowercase();
            if !lower.ends_with(".png") {
                continue;
            }
            if lower == exact || lower.starts_with(&prefix) {
                items.push((fname.clone(), format!("{}/{}", dir_rel, fname)));
            }
        }
    }
    items.sort_by(|a, b| natural_cmp(&a.0, &b.0).then_with(|| a.0.cmp(&b.0)));
    items
        .into_iter()
        .map(|(fname, rel)| {
            let label = fname
                .get(..fname.len().saturating_sub(4))
                .unwrap_or(&fname)
                .to_string();
            RenderFile {
                label,
                url: url_for(root_id, &rel),
                rel,
            }
        })
        .collect()
}

/// List raster images (`.png`/`.jpg`/`.jpeg`/`.webp`) in `dir` (optionally recursing
/// `depth` levels) as `{label, url, rel}` entries, sorted naturally.
fn list_images_in_dir(
    dir: &Path,
    rel_prefix: &str,
    root_id: usize,
    depth: usize,
) -> Vec<RenderFile> {
    fn walk(dir: &Path, rel_prefix: &str, depth: usize, out: &mut Vec<(String, String)>) {
        let Ok(rd) = fs::read_dir(dir) else {
            return;
        };
        for e in rd.flatten() {
            let Ok(ft) = e.file_type() else {
                continue;
            };
            let fname = e.file_name().to_string_lossy().to_string();
            if fname.starts_with('.') {
                continue;
            }
            let rel = join_rel(rel_prefix, &fname);
            if ft.is_dir() {
                if depth > 0 {
                    walk(&e.path(), &rel, depth - 1, out);
                }
                continue;
            }
            if !ft.is_file() {
                continue;
            }
            let lower = fname.to_ascii_lowercase();
            let is_image = [".png", ".jpg", ".jpeg", ".webp"]
                .iter()
                .any(|ext| lower.ends_with(ext));
            if is_image {
                out.push((fname, rel));
            }
        }
    }
    let mut items: Vec<(String, String)> = Vec::new();
    walk(dir, rel_prefix, depth, &mut items);
    items.sort_by(|a, b| natural_cmp(&a.1, &b.1).then_with(|| a.1.cmp(&b.1)));
    items
        .into_iter()
        .map(|(fname, rel)| {
            let label = match fname.rsplit_once('.') {
                Some((stem, _)) => stem.to_string(),
                None => fname.clone(),
            };
            RenderFile {
                label,
                url: url_for(root_id, &rel),
                rel,
            }
        })
        .collect()
}

/// Builders (`build_*.mjs`) and docs present in the pair tools directory.
fn pair_docs_builders(root_path: &Path, pair: &str) -> (Vec<String>, Vec<String>) {
    let dir_rel = tools_dir_rel(pair);
    let dir = root_path.join(&dir_rel);
    let mut docs: Vec<String> = Vec::new();
    for name in DOC_NAMES {
        if dir.join(name).is_file() {
            docs.push(format!("{}/{}", dir_rel, name));
        }
    }
    let mut builders: Vec<String> = Vec::new();
    if let Ok(rd) = fs::read_dir(&dir) {
        for e in rd.flatten() {
            let is_file = e.file_type().map(|t| t.is_file()).unwrap_or(false);
            if !is_file {
                continue;
            }
            let fname = e.file_name().to_string_lossy().to_string();
            if fname.starts_with("build_") && fname.to_ascii_lowercase().ends_with(".mjs") {
                builders.push(fname);
            }
        }
    }
    builders.sort_by(|a, b| natural_cmp(a, b).then_with(|| a.cmp(b)));
    let builders = builders
        .into_iter()
        .map(|f| format!("{}/{}", dir_rel, f))
        .collect();
    (docs, builders)
}

// ---------------------------------------------------------------------------
// Asset building
// ---------------------------------------------------------------------------

fn build_asset(canon: &CanonAsset, roots: &[RootSpec], root_infos: &[RootInfo]) -> Asset {
    let occ = &canon.canonical;
    let Some(root) = roots.get(occ.root_id) else {
        // Should never happen; return a minimal placeholder rather than panicking.
        return Asset {
            key: canon.key.clone(),
            id: canon.id.clone(),
            name: prettify(&canon.id),
            pair: canon.pair.clone(),
            category: canon.category.clone(),
            root_id: occ.root_id,
            root_label: String::new(),
            branch: String::new(),
            asset_dir_rel: parent_rel(&occ.rel),
            kind: canon.category.clone(),
            states: Vec::new(),
            default_state: String::new(),
            clips: Vec::new(),
            has_animations: false,
            metadata: Value::Null,
            placement: Value::Null,
            renders: Vec::new(),
            previews: Vec::new(),
            docs: Vec::new(),
            builders: Vec::new(),
            all_roots: canon.other_roots.clone(),
        };
    };
    let root_info = root_infos.get(occ.root_id);
    let asset_dir_rel = parent_rel(&occ.rel);

    // One canonical directory can contain several files for the same (state, variant)
    // only through odd naming (e.g. `id_lod0` vs `id_default_lod0`); keep the shortest name.
    let mut members: Vec<&Occurrence> = canon.members.iter().collect();
    members.sort_by(|a, b| {
        a.file_name
            .len()
            .cmp(&b.file_name.len())
            .then_with(|| a.file_name.cmp(&b.file_name))
            .then_with(|| a.rel.cmp(&b.rel))
    });
    let mut seen_pairs: Vec<(String, String)> = Vec::new();
    let mut kept: Vec<&Occurrence> = Vec::new();
    for m in members {
        let sig = (m.state.clone(), m.parsed.variant.clone());
        if !seen_pairs.contains(&sig) {
            seen_pairs.push(sig);
            kept.push(m);
        }
    }

    // Parse GLBs (in parallel when many).
    let parsed_files: Vec<GlbFile> = parallel_map(kept.clone(), |m| {
        let abs = root.path.join(&m.rel);
        let mut gf = GlbFile {
            variant: m.parsed.variant.clone(),
            lod: m.parsed.lod,
            url: url_for(m.root_id, &m.rel),
            rel: m.rel.clone(),
            size: m.size,
            tris: 0,
            skinned: false,
            animations: Vec::new(),
            bounds_min: None,
            bounds_max: None,
            materials: 0,
            textures: 0,
            has_emissive: false,
            sockets: Vec::new(),
            error: None,
        };
        match parse_model_file(&abs) {
            Ok(info) => {
                gf.tris = info.tris;
                gf.skinned = info.skinned;
                gf.animations = info.animations;
                gf.bounds_min = info.bounds_min;
                gf.bounds_max = info.bounds_max;
                gf.materials = info.materials;
                gf.textures = info.textures;
                gf.has_emissive = info.has_emissive;
                gf.sockets = info.sockets;
            }
            Err(e) => {
                gf.error = Some(e);
            }
        }
        gf
    });

    // Group by state.
    let mut by_state: BTreeMap<String, Vec<(ParsedName, GlbFile)>> = BTreeMap::new();
    for (m, gf) in kept.iter().zip(parsed_files.into_iter()) {
        by_state
            .entry(m.state.clone())
            .or_default()
            .push((m.parsed.clone(), gf));
    }
    let mut state_keys: Vec<String> = by_state.keys().cloned().collect();
    state_keys.sort_by(|a, b| state_rank(a).cmp(&state_rank(b)).then_with(|| a.cmp(b)));
    let mut states: Vec<StateGroup> = Vec::new();
    for state in state_keys {
        let mut entries = by_state.remove(&state).unwrap_or_default();
        entries.sort_by(|a, b| {
            variant_rank(&a.0)
                .cmp(&variant_rank(&b.0))
                .then_with(|| a.0.variant.cmp(&b.0.variant))
                .then_with(|| a.1.rel.cmp(&b.1.rel))
        });
        let files: Vec<GlbFile> = entries.into_iter().map(|(_, gf)| gf).collect();
        states.push(StateGroup {
            label: prettify(&state),
            state,
            files,
        });
    }

    // Unique clip names in first-seen order.
    let mut clips: Vec<String> = Vec::new();
    for st in &states {
        for f in &st.files {
            for a in &f.animations {
                if !clips.iter().any(|c| c == &a.name) {
                    clips.push(a.name.clone());
                }
            }
        }
    }

    let default_state = if states.iter().any(|s| s.state == "intact") {
        "intact".to_string()
    } else if states.iter().any(|s| s.state == "default") {
        "default".to_string()
    } else if states.iter().any(|s| s.state == "ruined") {
        "ruined".to_string()
    } else {
        states.first().map(|s| s.state.clone()).unwrap_or_default()
    };

    // Metadata: `<asset_dir>/<id>.json`
    let is_generic = canon.pair == "generic";
    let asset_dir = root.path.join(&asset_dir_rel);
    let metadata = if is_generic {
        // Generic projects: `<id>.json`, `metadata.json` or `asset.json` next to the models.
        let mut found: Option<Value> = None;
        let candidates = [
            format!("{}.json", occ.meta_stem),
            "metadata.json".to_string(),
            "asset.json".to_string(),
        ];
        for file in candidates {
            if let Some(v) = read_json_best_effort(&asset_dir.join(file)) {
                found = Some(v);
                break;
            }
        }
        found.unwrap_or(Value::Null)
    } else {
        let meta_path = asset_dir.join(format!("{}.json", occ.meta_stem));
        read_json_best_effort(&meta_path).unwrap_or(Value::Null)
    };
    let name = meta_str(&metadata, &["name", "display_name"]).unwrap_or_else(|| prettify(&occ.id));
    let kind = meta_str(&metadata, &["kind", "role", "type"]).unwrap_or_else(|| canon.category.clone());
    let placement = placement_from_metadata(&metadata);

    let (renders, previews, docs, builders) = if is_generic {
        let renders = list_images_in_dir(
            &asset_dir.join("renders"),
            &join_rel(&asset_dir_rel, "renders"),
            occ.root_id,
            2,
        );
        let previews = list_images_in_dir(&asset_dir, &asset_dir_rel, occ.root_id, 0);
        (renders, previews, Vec::new(), Vec::new())
    } else {
        let renders = list_renders(&root.path, occ.root_id, &canon.pair, &occ.id);
        let (docs, builders) = pair_docs_builders(&root.path, &canon.pair);
        (renders, Vec::new(), docs, builders)
    };

    Asset {
        key: canon.key.clone(),
        id: occ.id.clone(),
        name,
        pair: canon.pair.clone(),
        category: canon.category.clone(),
        root_id: occ.root_id,
        root_label: root.label.clone(),
        branch: root_info.map(|r| r.branch.clone()).unwrap_or_default(),
        asset_dir_rel,
        kind,
        has_animations: !clips.is_empty(),
        states,
        default_state,
        clips,
        metadata,
        placement,
        renders,
        previews,
        docs,
        builders,
        all_roots: canon.other_roots.clone(),
    }
}

// ---------------------------------------------------------------------------
// Icons + boss portraits (f2-world-b)
// ---------------------------------------------------------------------------

fn canonical_root_for_pair(roots: &[RootSpec], pair: &str) -> Option<usize> {
    let mut best: Option<(i32, usize)> = None;
    for (i, r) in roots.iter().enumerate() {
        let aether_dir = r
            .path
            .join("aether")
            .join("assets")
            .join("models")
            .join("pairs")
            .join(pair);
        let layer1_dir = r
            .path
            .join("assets")
            .join("models")
            .join("pairs")
            .join(pair);
        let has_aether = aether_dir.is_dir();
        let has_layer1 = layer1_dir.is_dir();
        if !has_aether && !has_layer1 {
            continue;
        }
        let mut score = 0i32;
        if r.label == pair {
            score += 100;
        }
        if r.is_main {
            score += 40;
        }
        if has_aether {
            score += 20;
        } else {
            score -= 10;
        }
        // Prefer a root that actually carries the icons / portraits manifests.
        if aether_dir.join("icons").join("icons.json").is_file()
            || layer1_dir.join("icons").join("icons.json").is_file()
            || aether_dir.join("boss_portraits").join("boss_portraits.json").is_file()
            || layer1_dir.join("boss_portraits").join("boss_portraits.json").is_file()
        {
            score += 5;
        }
        let better = match best {
            None => true,
            Some((bs, bi)) => score > bs || (score == bs && i < bi),
        };
        if better {
            best = Some((score, i));
        }
    }
    best.map(|(_, i)| i)
}

fn collect_icon_like(
    roots: &[RootSpec],
    root_infos: &[RootInfo],
    pair_dir_root: usize,
    category: &str,
) -> Vec<Asset> {
    let Some(root) = roots.get(pair_dir_root) else {
        return Vec::new();
    };
    let Some(root_info) = root_infos.get(pair_dir_root) else {
        return Vec::new();
    };
    let (subdir, manifest, list_key, id_prefix) = if category == "icon" {
        ("icons", "icons.json", "icons", "icon_")
    } else {
        ("boss_portraits", "boss_portraits.json", "portraits", "boss_portrait_")
    };
    // Prefer the aether (Godot-ready) copy, fall back to the layer-1 build copy.
    let candidates = [
        format!("aether/assets/models/pairs/f2-world-b/{}", subdir),
        format!("assets/models/pairs/f2-world-b/{}", subdir),
    ];
    let mut found: Option<(String, Vec<Value>)> = None;
    for dir_rel in candidates {
        let manifest_path = root.path.join(&dir_rel).join(manifest);
        if let Some(json) = read_json_best_effort(&manifest_path) {
            let entries: Vec<Value> = json
                .get(list_key)
                .and_then(Value::as_array)
                .cloned()
                .unwrap_or_default();
            found = Some((dir_rel, entries));
            break;
        }
    }
    let Some((dir_rel, entries)) = found else {
        return Vec::new();
    };
    let (docs, builders) = pair_docs_builders(&root.path, "f2-world-b");
    let mut out: Vec<Asset> = Vec::new();
    for entry in entries {
        let Some(raw_id) = entry
            .get("id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
        else {
            continue;
        };
        if raw_id.contains('/') || raw_id.contains('\\') || raw_id.contains("..") {
            continue;
        }
        let asset_id = format!("{}{}", id_prefix, raw_id);
        let key = format!("f2-world-b/{}", asset_id);
        let name = meta_str(&entry, &["name", "display_name"]).unwrap_or_else(|| prettify(&asset_id));
        let kind = meta_str(&entry, &["kind", "role", "type"]).unwrap_or_else(|| category.to_string());
        let mut previews: Vec<RenderFile> = Vec::new();
        for ext in ["png", "svg"] {
            let rel = format!("{}/{}.{}", dir_rel, raw_id, ext);
            if root.path.join(&rel).is_file() {
                previews.push(RenderFile {
                    label: raw_id.clone(),
                    url: url_for(pair_dir_root, &rel),
                    rel,
                });
            }
        }
        let renders = list_renders(&root.path, pair_dir_root, "f2-world-b", &asset_id);
        let placement = placement_from_metadata(&entry);
        out.push(Asset {
            key,
            id: asset_id,
            name,
            pair: "f2-world-b".to_string(),
            category: category.to_string(),
            root_id: pair_dir_root,
            root_label: root.label.clone(),
            branch: root_info.branch.clone(),
            asset_dir_rel: dir_rel.clone(),
            kind,
            states: Vec::new(),
            default_state: String::new(),
            clips: Vec::new(),
            has_animations: false,
            metadata: entry,
            placement,
            renders,
            previews,
            docs: docs.clone(),
            builders: builders.clone(),
            all_roots: Vec::new(),
        });
    }
    out
}

// ---------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------

struct AudioCand {
    file_name: String,
    rel: String,
    size: u64,
    mtime_ms: u64,
    duration_s: f64,
    root_id: usize,
}

fn collect_audio(root_id: usize, root: &RootSpec) -> Vec<AudioCand> {
    let rel_dir = "aether/assets/packs/audio";
    let dir = root
        .path
        .join("aether")
        .join("assets")
        .join("packs")
        .join("audio");
    if !dir.is_dir() {
        return Vec::new();
    }
    let mut out = Vec::new();
    for (name, path) in sorted_entries(&dir) {
        let lower = name.to_ascii_lowercase();
        if !lower.ends_with(".wav") || name.starts_with('.') {
            continue;
        }
        if !path.is_file() {
            continue;
        }
        let Some(st) = file_stat(&path) else {
            continue;
        };
        let duration_s = fs::read(&path)
            .ok()
            .and_then(|bytes| parse_wav_duration(&bytes))
            .map(|d| (d * 1000.0).round() / 1000.0)
            .unwrap_or(0.0);
        out.push(AudioCand {
            rel: format!("{}/{}", rel_dir, name),
            file_name: name,
            size: st.size,
            mtime_ms: st.mtime_ms,
            duration_s,
            root_id,
        });
    }
    out
}

fn audio_score(c: &AudioCand, infos: &[RootInfo]) -> i32 {
    let Some(ri) = infos.get(c.root_id) else {
        return 0;
    };
    let mut s = 0i32;
    if c.file_name.to_ascii_lowercase().starts_with("structure_") {
        if ri.branch == "pass2/transition-audio" {
            s += 1000;
        }
    } else if ri.is_main {
        s += 1000;
    }
    if ri.is_main {
        s += 10;
    }
    s
}

fn audio_cmp(a: &AudioCand, b: &AudioCand, infos: &[RootInfo]) -> std::cmp::Ordering {
    audio_score(b, infos)
        .cmp(&audio_score(a, infos))
        .then_with(|| b.mtime_ms.cmp(&a.mtime_ms))
        .then_with(|| a.root_id.cmp(&b.root_id))
        .then_with(|| a.rel.cmp(&b.rel))
}

fn build_audio(
    root_infos: &[RootInfo],
    per_root: Vec<Vec<AudioCand>>,
) -> Vec<AudioItem> {
    let mut best: HashMap<String, AudioCand> = HashMap::new();
    for mut list in per_root {
        for cand in list.drain(..) {
            match best.get(&cand.file_name) {
                None => {
                    best.insert(cand.file_name.clone(), cand);
                }
                Some(cur) => {
                    if audio_cmp(&cand, cur, root_infos) == std::cmp::Ordering::Less {
                        best.insert(cand.file_name.clone(), cand);
                    }
                }
            }
        }
    }
    let mut items: Vec<AudioItem> = best
        .into_values()
        .map(|c| {
            let name = c.file_name.clone();
            let lower = name.to_ascii_lowercase();
            let stem = name
                .get(..name.len().saturating_sub(4))
                .unwrap_or(&name)
                .to_string();
            let group = if lower.starts_with("structure_") {
                "structure".to_string()
            } else {
                "base".to_string()
            };
            let info = root_infos.get(c.root_id);
            AudioItem {
                key: format!("audio:{}", stem),
                url: url_for(c.root_id, &c.rel),
                name,
                rel: c.rel,
                root_id: c.root_id,
                root_label: info.map(|r| r.label.clone()).unwrap_or_default(),
                branch: info.map(|r| r.branch.clone()).unwrap_or_default(),
                size: c.size,
                duration_s: c.duration_s,
                group,
            }
        })
        .collect();
    items.sort_by(|a, b| {
        a.group
            .cmp(&b.group)
            .then_with(|| a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()))
            .then_with(|| a.name.cmp(&b.name))
    });
    items
}

// ---------------------------------------------------------------------------
// build_index
// ---------------------------------------------------------------------------

/// Build the full asset index for `roots` (Aether scan; generic scan only for roots
/// without an Aether layout). Never panics on malformed files.
#[allow(dead_code)]
pub fn build_index(roots: &[RootSpec]) -> IndexResponse {
    build_index_with(roots, false)
}

/// Like [`build_index`], with `generic = true` also scanning non-Aether `.glb`/`.gltf`
/// files under Aether roots (files/dirs already owned by the Aether scan are skipped).
pub fn build_index_with(roots: &[RootSpec], generic: bool) -> IndexResponse {
    let root_list: Vec<&RootSpec> = roots.iter().collect();
    let branches: Vec<String> = parallel_map(root_list, |r| detect_branch(&r.path));
    let root_infos: Vec<RootInfo> = roots
        .iter()
        .enumerate()
        .map(|(i, r)| RootInfo {
            id: i,
            label: r.label.clone(),
            path: display_path(&r.path),
            branch: branches.get(i).cloned().unwrap_or_default(),
            is_main: r.is_main,
        })
        .collect();

    // 1. Collect occurrences per root in parallel.
    let indexed_roots: Vec<(usize, &RootSpec)> = roots.iter().enumerate().collect();
    let per_root: Vec<Vec<Occurrence>> = parallel_map(indexed_roots.clone(), |(i, r)| {
        collect_occurrences(*i, r, generic)
    });

    // 2. Group by key, pick canonical copy and same-directory members.
    let mut groups: BTreeMap<String, Vec<Occurrence>> = BTreeMap::new();
    for occs in per_root {
        for occ in occs {
            groups.entry(occ.key.clone()).or_default().push(occ);
        }
    }
    let mut canon_assets: Vec<CanonAsset> = Vec::new();
    for (key, group) in groups {
        let Some(canonical) = pick_canonical(&group, roots).cloned() else {
            continue;
        };
        let dir_rel = parent_rel(&canonical.rel);
        let members: Vec<Occurrence> = group
            .iter()
            .filter(|o| o.root_id == canonical.root_id && parent_rel(&o.rel) == dir_rel)
            .cloned()
            .collect();
        let mut other_ids: Vec<usize> = group
            .iter()
            .filter(|o| o.root_id != canonical.root_id)
            .map(|o| o.root_id)
            .collect();
        other_ids.sort_unstable();
        other_ids.dedup();
        let other_roots: Vec<String> = other_ids
            .into_iter()
            .filter_map(|i| root_infos.get(i).map(|r| r.label.clone()))
            .collect();
        canon_assets.push(CanonAsset {
            key,
            pair: canonical.pair.clone(),
            id: canonical.id.clone(),
            category: canonical.category.clone(),
            canonical,
            members,
            other_roots,
        });
    }

    // 3. Build GLB assets in parallel.
    let mut assets: Vec<Asset> = parallel_map(canon_assets, |c| build_asset(c, roots, &root_infos));

    // 4. Icons and boss portraits from the canonical f2-world-b root.
    if let Some(f2_root) = canonical_root_for_pair(roots, "f2-world-b") {
        assets.extend(collect_icon_like(roots, &root_infos, f2_root, "icon"));
        assets.extend(collect_icon_like(roots, &root_infos, f2_root, "portrait"));
    }

    assets.sort_by(|a, b| {
        category_rank(&a.category)
            .cmp(&category_rank(&b.category))
            .then_with(|| a.pair.cmp(&b.pair))
            .then_with(|| a.key.cmp(&b.key))
    });

    // 5. Audio.
    let audio_lists: Vec<Vec<AudioCand>> = parallel_map(indexed_roots, |(i, r)| {
        collect_audio(*i, r)
    });
    let audio = build_audio(&root_infos, audio_lists);

    // 6. Stats.
    let mut stats = Stats {
        assets: assets.len(),
        audio: audio.len(),
        ..Stats::default()
    };
    for a in &assets {
        stats.clips += a.clips.len();
        for st in &a.states {
            for f in &st.files {
                stats.clips_total_entries += f.animations.len();
            }
        }
        match a.category.as_str() {
            "building" => stats.buildings += 1,
            "creature" => stats.creatures += 1,
            "character" => stats.characters += 1,
            "world" => stats.world += 1,
            "sky" => stats.sky += 1,
            "water" => stats.water += 1,
            "custom" => stats.custom += 1,
            "base" => stats.base += 1,
            "icon" => stats.icons += 1,
            "portrait" => stats.portraits += 1,
            _ => {}
        }
    }

    let ms = now_ms();
    IndexResponse {
        generated_at: iso8601_from_ms(ms),
        generated_at_ms: ms,
        roots: root_infos,
        stats,
        assets,
        audio,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn pn(state: &str, variant: &str, lod: Option<u32>, kind: Option<VariantKind>) -> ParsedName {
        ParsedName {
            state: state.to_string(),
            variant: variant.to_string(),
            lod,
            variant_kind: kind,
        }
    }

    #[test]
    fn filename_parsing_examples() {
        assert_eq!(
            parse_glb_name("house_cottage_small", "house_cottage_small_under_construction_lod0"),
            Some(pn("under_construction", "lod0", Some(0), Some(VariantKind::Lod(0))))
        );
        assert_eq!(
            parse_glb_name("bull_mutated_s1", "bull_mutated_s1_lod0"),
            Some(pn("default", "lod0", Some(0), Some(VariantKind::Lod(0))))
        );
        assert_eq!(
            parse_glb_name("wolf_mutated", "wolf_mutated_limbs"),
            Some(pn("default", "limbs", None, Some(VariantKind::Limbs)))
        );
        assert_eq!(
            parse_glb_name("prop_lantern_post", "prop_lantern_post_lod0"),
            Some(pn("default", "lod0", Some(0), Some(VariantKind::Lod(0))))
        );
        assert_eq!(
            parse_glb_name("ruined_church", "ruined_church_ruined_lod0"),
            Some(pn("ruined", "lod0", Some(0), Some(VariantKind::Lod(0))))
        );
        assert_eq!(
            parse_glb_name("stag_mutated_s2", "stag_mutated_s2_dismembered"),
            Some(pn("default", "dismembered", None, Some(VariantKind::Dismembered)))
        );
        assert_eq!(
            parse_glb_name("wolf_mutated", "wolf_mutated_dismember"),
            Some(pn("default", "dismembered", None, Some(VariantKind::Dismembered)))
        );
        assert_eq!(
            parse_glb_name("stable", "stable_under_construction_lod1"),
            Some(pn("under_construction", "lod1", Some(1), Some(VariantKind::Lod(1))))
        );
        // no variant token -> default variant
        assert_eq!(
            parse_glb_name("imp", "imp"),
            Some(pn("default", "default", None, None))
        );
        assert_eq!(
            parse_glb_name("demo_mannequin", "demo_mannequin_baked"),
            Some(pn("baked", "default", None, None))
        );
        assert_eq!(
            parse_glb_name("sky_cloud_bank", "sky_cloud_bank_lod2"),
            Some(pn("default", "lod2", Some(2), Some(VariantKind::Lod(2))))
        );
        // multi-word states
        assert_eq!(
            parse_glb_name("x", "x_ruined_stone_lod0"),
            Some(pn("ruined_stone", "lod0", Some(0), Some(VariantKind::Lod(0))))
        );
    }

    #[test]
    fn filename_parsing_skips_foreign_files() {
        assert_eq!(parse_glb_name("dwarf_guard", "raw"), None);
        assert_eq!(parse_glb_name("dwarf_guard", "opt"), None);
        assert_eq!(parse_glb_name("dwarf_guard", "dwarf_rig"), None);
        // foreign prefix with a lod token is accepted
        assert_eq!(
            parse_glb_name("stable", "other_prop_lod1"),
            Some(pn("other_prop", "lod1", Some(1), Some(VariantKind::Lod(1))))
        );
        assert!(skip_glb_name("tmp_thing.glb"));
        assert!(skip_glb_name(".hidden.glb"));
        assert!(skip_glb_name("stable_intact_lod1_raw.glb"));
        assert!(skip_glb_name("raw.glb"));
        assert!(!skip_glb_name("stable_intact_lod1.glb"));
        assert!(skip_glb_name("stable_intact_lod1.glb.import"));
        assert!(skip_glb_name("dwarf_rig.glb"));
    }

    #[test]
    fn variant_and_state_ordering() {
        let mut names = vec![
            pn("intact", "lod2", Some(2), Some(VariantKind::Lod(2))),
            pn("intact", "limbs", None, Some(VariantKind::Limbs)),
            pn("intact", "lod0", Some(0), Some(VariantKind::Lod(0))),
            pn("intact", "dismembered", None, Some(VariantKind::Dismembered)),
            pn("intact", "default", None, None),
            pn("intact", "lod1", Some(1), Some(VariantKind::Lod(1))),
        ];
        names.sort_by(|a, b| variant_rank(a).cmp(&variant_rank(b)));
        let order: Vec<String> = names.iter().map(|n| n.variant.clone()).collect();
        assert_eq!(order, ["lod0", "lod1", "lod2", "limbs", "dismembered", "default"]);

        let mut states = vec!["default", "ruined_stone", "intact", "zzz", "under_construction", "damaged", "rebuilt", "broken", "destroyed", "ruined"];
        states.sort_by(|a, b| state_rank(a).cmp(&state_rank(b)));
        assert_eq!(
            states,
            ["under_construction", "intact", "damaged", "destroyed", "ruined", "ruined_stone", "broken", "rebuilt", "default", "zzz"]
        );
    }

    #[test]
    fn categories_follow_contract() {
        assert_eq!(category_for("a1-homes", "stable"), "building");
        assert_eq!(category_for("b2-work-b", "mine_cart"), "world");
        assert_eq!(category_for("b2-work-b", "windmill"), "building");
        assert_eq!(category_for("c1-faith-a", "graveyard"), "world");
        assert_eq!(category_for("c1-faith-a", "ruined_castle"), "world");
        assert_eq!(category_for("c1-faith-a", "chapel"), "building");
        assert_eq!(category_for("c2-defence", "barricade_cart"), "world");
        assert_eq!(category_for("c2-defence", "gate_house"), "building");
        assert_eq!(category_for("f1-world-a", "dwarf_shrine"), "building");
        assert_eq!(category_for("f1-world-a", "outpost_watchpost"), "building");
        assert_eq!(category_for("f1-world-a", "ruined_church"), "building");
        assert_eq!(category_for("f1-world-a", "prop_well"), "world");
        assert_eq!(category_for("f1-world-a", "village_dwarf"), "world");
        assert_eq!(category_for("f2-world-b", "well"), "world");
        assert_eq!(category_for("gate", "house_01"), "building");
        assert_eq!(category_for("gate", "wolf_mutated"), "creature");
        assert_eq!(category_for("d-creatures", "stag_mutated_s2"), "creature");
        assert_eq!(category_for("e1-dwarves", "dwarf_guard"), "character");
        assert_eq!(category_for("f3-sky", "rift_moon"), "sky");
        assert_eq!(category_for("f3-water", "shipwreck_boat"), "water");
        assert_eq!(category_for("custom", "arc_turret"), "custom");
        assert_eq!(category_for("shared", "storm_crown"), "custom");
        assert_eq!(category_for("base", "iron_man"), "base");
    }

    fn glb_bytes(json: &Value) -> Vec<u8> {
        let mut chunk = serde_json::to_vec(json).unwrap();
        while chunk.len() % 4 != 0 {
            chunk.push(b' ');
        }
        let total = 12 + 8 + chunk.len();
        let mut out = Vec::with_capacity(total);
        out.extend_from_slice(b"glTF");
        out.extend_from_slice(&2u32.to_le_bytes());
        out.extend_from_slice(&(total as u32).to_le_bytes());
        out.extend_from_slice(&(chunk.len() as u32).to_le_bytes());
        out.extend_from_slice(b"JSON");
        out.extend_from_slice(&chunk);
        out
    }

    #[test]
    fn glb_extract_synthetic() {
        let json_doc = json!({
            "asset": {"version": "2.0"},
            "accessors": [
                {"count": 36},                                   // 0: indices -> 12 tris
                {"count": 24, "min": [-1.0, 0.0, -2.0], "max": [1.0, 3.5, 2.0]}, // 1: POSITION
                {"count": 8, "min": [-4.0, -1.0, -0.5], "max": [2.0, 5.0, 0.5]},  // 2: POSITION (second prim)
                {"count": 10, "max": [0.5]},                     // 3: sampler input a
                {"count": 20, "max": [2.25]}                     // 4: sampler input b
            ],
            "meshes": [{
                "primitives": [
                    {"indices": 0, "attributes": {"POSITION": 1}},
                    {"attributes": {"POSITION": 2}}              // non-indexed -> 8/3 = 2 tris
                ]
            }],
            "skins": [{"joints": [0, 1]}],
            "animations": [
                {"name": "idle", "samplers": [{"input": 3}, {"input": 4}]},
                {"name": "idle", "samplers": [{"input": 3}]},
                {"name": "run", "samplers": [{"input": 3}]},
                {"samplers": []}
            ],
            "materials": [
                {"emissiveFactor": [0, 0, 0]},
                {"emissiveFactor": [0.1, 0, 0], "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 2.0}}}
            ],
            "textures": [{"source": 0}, {"source": 1}],
            "nodes": [
                {"name": "Root"},
                {"name": "WeaponSocket_R"},
                {"name": "Head"},
                {"name": "Core"},
                {"name": "Beacon"},
                {"name": "Lens"},
                {"name": "WeaponSocket_R"}
            ]
        });
        let info = extract_glb_info(&json_doc);
        assert_eq!(info.tris, 12 + 2);
        assert!(info.skinned);
        assert_eq!(
            info.animations,
            vec![
                AnimClip { name: "idle".into(), duration: 2.25 },
                AnimClip { name: "run".into(), duration: 0.5 },
                AnimClip { name: "anim_3".into(), duration: 0.0 },
            ]
        );
        assert_eq!(info.bounds_min, Some([-4.0, -1.0, -2.0]));
        assert_eq!(info.bounds_max, Some([2.0, 5.0, 2.0]));
        assert_eq!(info.materials, 2);
        assert_eq!(info.textures, 2);
        assert!(info.has_emissive);
        assert_eq!(info.sockets, vec!["WeaponSocket_R", "Head", "Core", "Beacon", "Lens"]);

        // Write to disk as a real GLB and parse through the file reader.
        let dir = temp_dir("glb");
        let path = dir.join("synthetic.glb");
        fs::write(&path, glb_bytes(&json_doc)).unwrap();
        let from_file = parse_glb_file(&path).expect("parse synthetic glb");
        assert_eq!(from_file, info);

        // Corrupt / truncated files produce Err, never a panic.
        fs::write(&path, b"not a glb at all").unwrap();
        assert!(parse_glb_file(&path).is_err());
        fs::write(&path, b"glTF\x02\x00\x00\x00\x14\x00\x00\x00\x08\x00\x00\x00JSON").unwrap();
        assert!(parse_glb_file(&path).is_err());
        let bad_json = {
            let mut b = Vec::new();
            b.extend_from_slice(b"glTF");
            b.extend_from_slice(&2u32.to_le_bytes());
            b.extend_from_slice(&28u32.to_le_bytes());
            b.extend_from_slice(&8u32.to_le_bytes());
            b.extend_from_slice(b"JSON");
            b.extend_from_slice(b"{oops   ");
            b
        };
        fs::write(&path, &bad_json).unwrap();
        assert!(parse_glb_file(&path).is_err());
        assert!(parse_glb_file(&dir.join("missing.glb")).is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn glb_empty_document_defaults() {
        let info = extract_glb_info(&json!({}));
        assert_eq!(info, GlbInfo::default());
        // Wrong-typed fields never panic.
        let weird = json!({
            "accessors": {"x": 1}, "meshes": [{"primitives": [{"indices": "nope", "attributes": {"POSITION": 999}}]}],
            "skins": "yes", "animations": [{"name": 5, "samplers": [{"input": 42}]}],
            "materials": [{"emissiveFactor": "bad"}], "nodes": [{"name": 7}], "textures": 3
        });
        let info = extract_glb_info(&weird);
        assert_eq!(info.tris, 0);
        assert_eq!(info.animations.len(), 1);
        assert_eq!(info.animations[0].name, "anim_0");
    }

    #[test]
    fn wav_duration_parsing() {
        fn wav(sample_rate: u32, channels: u16, bits: u16, data_len: u32) -> Vec<u8> {
            let block_align = channels * bits / 8;
            let byte_rate = sample_rate * block_align as u32;
            let mut v = Vec::new();
            v.extend_from_slice(b"RIFF");
            v.extend_from_slice(&(36 + data_len).to_le_bytes());
            v.extend_from_slice(b"WAVE");
            v.extend_from_slice(b"fmt ");
            v.extend_from_slice(&16u32.to_le_bytes());
            v.extend_from_slice(&1u16.to_le_bytes());
            v.extend_from_slice(&channels.to_le_bytes());
            v.extend_from_slice(&sample_rate.to_le_bytes());
            v.extend_from_slice(&byte_rate.to_le_bytes());
            v.extend_from_slice(&block_align.to_le_bytes());
            v.extend_from_slice(&bits.to_le_bytes());
            v.extend_from_slice(b"data");
            v.extend_from_slice(&data_len.to_le_bytes());
            v.resize(v.len() + data_len as usize, 0);
            v
        }
        // 44100 Hz stereo 16-bit, 53248 bytes -> 53248 / 176400 = 0.3018 s
        let d = parse_wav_duration(&wav(44100, 2, 16, 53248)).unwrap();
        assert!((d - 0.3018).abs() < 1e-3, "dur={d}");
        // 48000 Hz mono 16-bit, exactly 2 s
        let d = parse_wav_duration(&wav(48000, 1, 16, 192000)).unwrap();
        assert!((d - 2.0).abs() < 1e-9, "dur={d}");
        // Truncated data chunk -> uses available bytes instead of failing.
        let mut trunc = wav(8000, 1, 8, 8000);
        trunc.truncate(44 + 4000);
        let d = parse_wav_duration(&trunc).unwrap();
        assert!((d - 0.5).abs() < 1e-9, "dur={d}");
        // Bogus inputs -> None, never panic.
        assert_eq!(parse_wav_duration(b""), None);
        assert_eq!(parse_wav_duration(b"RIFF"), None);
        assert_eq!(parse_wav_duration(b"RIFF\x00\x00\x00\x00WAVEfmt "), None);
        assert_eq!(parse_wav_duration(b"OggS\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"), None);
        let mut no_data = wav(8000, 1, 8, 0);
        no_data.truncate(36);
        no_data[4..8].copy_from_slice(&28u32.to_le_bytes());
        assert_eq!(parse_wav_duration(&no_data), None);
    }

    fn root(label: &str, is_main: bool) -> RootSpec {
        RootSpec {
            path: PathBuf::from(format!("/tmp/{}", label)),
            label: label.to_string(),
            is_main,
        }
    }

    fn occ(key_pair: &str, root_id: usize, rel: &str, mtime_ms: u64) -> Occurrence {
        let parsed = pn("default", "lod0", Some(0), Some(VariantKind::Lod(0)));
        Occurrence {
            key: format!("{}/thing", key_pair),
            pair: key_pair.to_string(),
            id: "thing".to_string(),
            category: "world".to_string(),
            root_id,
            rel: rel.to_string(),
            size: 1,
            mtime_ms,
            meta_stem: "thing".to_string(),
            state: "default".to_string(),
            parsed,
            file_name: "thing_lod0.glb".to_string(),
        }
    }

    #[test]
    fn canonical_scores_match_contract() {
        // pair root wins over main
        assert_eq!(canonical_score("a1-homes", "a1-homes", false, "aether/assets/models/pairs/a1-homes/x/y.glb"), 120);
        assert_eq!(canonical_score("a1-homes", "main", true, "aether/assets/models/pairs/a1-homes/x/y.glb"), 60);
        // d-creatures on gate root
        assert_eq!(canonical_score("d-creatures", "gate", false, "aether/assets/models/pairs/d-creatures/x/y.glb"), 120);
        // layer-1 build copy is penalised and never aether-preferred
        assert_eq!(canonical_score("a1-homes", "a1-homes", false, "assets/models/pairs/a1-homes/x/y.glb"), 90);
        // custom/shared/base only get the pair bonus on the main root
        assert_eq!(canonical_score("custom", "main", true, "aether/assets/models/custom/a_lod0.glb"), 160);
        assert_eq!(canonical_score("custom", "a1-homes", false, "aether/assets/models/custom/a_lod0.glb"), 20);
        assert_eq!(canonical_score("shared", "main", true, "assets/models/shared_attachments/s/s_lod0.glb"), 130);
        assert_eq!(canonical_score("base", "main", true, "aether/assets/models/iron_man_lod0.glb"), 160);
        // unrelated root
        assert_eq!(canonical_score("f3-sky", "f3-water", false, "aether/assets/models/pairs/f3-sky/x/y.glb"), 20);
        assert_eq!(canonical_score("f2-world-b", "f3-water", false, "assets/models/pairs/f2-world-b/x/y.glb"), -10);
    }

    #[test]
    fn canonical_dedupe_picks_pair_root_then_newest() {
        let roots = vec![
            root("main", true),
            root("gate", false),
            root("a1-homes", false),
            root("f3-sky", false),
        ];
        // gate/house_01 inherited by a1-homes and main copies: gate worktree wins.
        let group = vec![
            occ("gate", 0, "aether/assets/models/pairs/gate/house_01/house_01_intact_lod0.glb", 999),
            occ("gate", 2, "aether/assets/models/pairs/gate/house_01/house_01_intact_lod0.glb", 1000),
            occ("gate", 1, "aether/assets/models/pairs/gate/house_01/house_01_intact_lod0.glb", 5),
            occ("gate", 1, "assets/models/pairs/gate/house_01/house_01_intact_lod0.glb", 2000),
        ];
        let best = pick_canonical(&group, &roots).unwrap();
        assert_eq!(best.root_id, 1);
        assert_eq!(best.rel, "aether/assets/models/pairs/gate/house_01/house_01_intact_lod0.glb");

        // Two worktrees with identical score: newest mtime wins, then tie-break is deterministic.
        // (roots 2 = a1-homes and 3 = f3-sky both score 20 for a pair neither of them owns)
        let g2 = vec![
            occ("f3-water", 2, "aether/assets/models/pairs/f3-water/x/thing_lod0.glb", 100),
            occ("f3-water", 3, "aether/assets/models/pairs/f3-water/x/thing_lod0.glb", 200),
        ];
        assert_eq!(pick_canonical(&g2, &roots).unwrap().root_id, 3);
        let g3 = vec![
            occ("f3-water", 3, "aether/assets/models/pairs/f3-water/x/thing_lod0.glb", 200),
            occ("f3-water", 2, "aether/assets/models/pairs/f3-water/x/thing_lod0.glb", 200),
        ];
        assert_eq!(pick_canonical(&g3, &roots).unwrap().root_id, 2);

        // main wins custom/shared/base copies even when another worktree copy is newer.
        let g4 = vec![
            occ("base", 2, "aether/assets/models/x/thing_lod0.glb", 5000),
            occ("base", 0, "aether/assets/models/thing_lod0.glb", 1),
        ];
        assert_eq!(pick_canonical(&g4, &roots).unwrap().root_id, 0);
        assert!(pick_canonical(&[], &roots).is_none());
    }

    #[test]
    fn placement_extraction() {
        let meta = json!({
            "asset_id": "stable",
            "name": "Timber stable",
            "kind": "building",
            "region_tag": "temperate_village",
            "footprint": {"width": 14.77, "depth": 8.73, "wall_w": 12, "wall_d": 6},
            "door_direction": "+Z",
            "door_clearance": {"x_min": -0.6, "x_max": 0.6, "z": 3, "height": 2.3},
            "lod": {"begin_distance_m": 45},
            "states": {"intact": {"triangles_lod0": 14740}},
            "triangles_lod0": 14740,
            "lod1_triangles": 3840,
            "unrelated": "ignored"
        });
        let p = placement_from_metadata(&meta);
        assert_eq!(p["region_tag"], "temperate_village");
        assert_eq!(p["footprint"], "14.77 x 8.73 m");
        assert_eq!(p["door_direction"], "+Z");
        assert_eq!(p["door_clearance"]["z"], 3);
        assert_eq!(p["lod1_begin_distance_m"], 45);
        assert_eq!(p["triangles_lod0"], 14740);
        assert_eq!(p["lod1_triangles"], 3840);
        assert!(p.get("unrelated").is_none());
        // footprint.height fallback -> height
        let p2 = placement_from_metadata(&json!({"footprint": {"width": 2, "depth": 3, "height": 4.5}}));
        assert_eq!(p2["footprint"], "2 x 3 m");
        assert_eq!(p2["height"], 4.5);
        assert_eq!(placement_from_metadata(&Value::Null), Value::Null);
        assert_eq!(placement_from_metadata(&json!({"asset_id": "x"})), Value::Null);
    }

    #[test]
    fn branch_detection_reads_gitdir_file_and_dir() {
        let dir = temp_dir("branch");
        // Plain .git directory
        let r1 = dir.join("r1");
        fs::create_dir_all(r1.join(".git")).unwrap();
        fs::write(r1.join(".git").join("HEAD"), "ref: refs/heads/main\n").unwrap();
        assert_eq!(detect_branch(&r1), "main");
        // Linked worktree: .git file -> gitdir -> HEAD
        let r2 = dir.join("r2");
        fs::create_dir_all(&r2).unwrap();
        let gitdir = dir.join("realgit").join("worktrees").join("r2");
        fs::create_dir_all(&gitdir).unwrap();
        fs::write(gitdir.join("HEAD"), "ref: refs/heads/pass2/transition-audio\n").unwrap();
        fs::write(r2.join(".git"), format!("gitdir: {}\n", gitdir.display())).unwrap();
        assert_eq!(detect_branch(&r2), "pass2/transition-audio");
        // Detached HEAD -> ""
        fs::write(gitdir.join("HEAD"), "0123456789abcdef0123456789abcdef01234567\n").unwrap();
        assert_eq!(detect_branch(&r2), "");
        // No git -> ""
        let r3 = dir.join("r3");
        fs::create_dir_all(&r3).unwrap();
        assert_eq!(detect_branch(&r3), "");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn all_worktrees_discovery_and_index_smoke() {
        let dir = temp_dir("worktrees");
        let main = dir.join("repo");
        let siblings = dir.join("Aether-Game-worktrees");
        // main root
        fs::create_dir_all(main.join("aether/assets/models")).unwrap();
        fs::create_dir_all(main.join("aether/assets/packs/audio")).unwrap();
        // pair worktree
        let a1 = siblings.join("a1-homes");
        fs::create_dir_all(a1.join("aether/assets/models/pairs/a1-homes/stable")).unwrap();
        fs::create_dir_all(dir.join("a1-git")).unwrap();
        fs::write(dir.join("a1-git/HEAD"), "ref: refs/heads/pass1/a1-homes\n").unwrap();
        fs::write(a1.join(".git"), format!("gitdir: {}\n", dir.join("a1-git").display())).unwrap();
        fs::create_dir_all(a1.join("assets/tools/asset-pipeline/pairs/a1-homes/renders")).unwrap();
        fs::write(a1.join("assets/tools/asset-pipeline/pairs/a1-homes/build_stable.mjs"), "//").unwrap();
        fs::write(a1.join("assets/tools/asset-pipeline/pairs/a1-homes/log.md"), "notes").unwrap();
        // ignored dirs that still have assets/
        fs::create_dir_all(siblings.join("asset-bible/assets")).unwrap();
        fs::create_dir_all(siblings.join("asset-viewer/assets")).unwrap();
        fs::create_dir_all(siblings.join("transition-audio/aether/assets/packs/audio")).unwrap();
        fs::create_dir_all(siblings.join("not-a-repo")).unwrap();
        fs::write(siblings.join("transition-audio/.git"), format!("gitdir: {}\n", dir.join("ta-git").display())).unwrap();
        fs::create_dir_all(dir.join("ta-git")).unwrap();
        fs::write(dir.join("ta-git/HEAD"), "ref: refs/heads/pass2/transition-audio\n").unwrap();

        let specs = resolve_roots(&[main.clone()], true);
        let labels: Vec<&str> = specs.iter().map(|s| s.label.as_str()).collect();
        assert_eq!(labels[0], "main");
        assert!(specs[0].is_main);
        assert!(labels.contains(&"a1-homes"));
        assert!(labels.contains(&"transition-audio"));
        assert!(!labels.contains(&"asset-bible"));
        assert!(!labels.contains(&"asset-viewer"));
        assert!(!labels.contains(&"not-a-repo"));
        // Dedupe when the base root is itself a worktree.
        let specs2 = resolve_roots(&[a1.clone()], true);
        let a1_count = specs2.iter().filter(|s| s.path == a1.canonicalize().unwrap()).count();
        assert_eq!(a1_count, 1);

        // Synthetic GLB for stable.
        let glb_json = json!({
            "asset": {"version": "2.0"},
            "accessors": [{"count": 36}, {"count": 12, "min": [0, 0, 0], "max": [2, 4, 3]}],
            "meshes": [{"primitives": [{"indices": 0, "attributes": {"POSITION": 1}}]}],
            "materials": [{"emissiveFactor": [0, 0, 0]}],
            "nodes": [{"name": "Root"}]
        });
        let stable_dir = a1.join("aether/assets/models/pairs/a1-homes/stable");
        fs::write(stable_dir.join("stable_intact_lod0.glb"), glb_bytes(&glb_json)).unwrap();
        fs::write(stable_dir.join("stable_intact_lod1.glb"), b"broken").unwrap();
        fs::write(stable_dir.join("stable_under_construction_lod0.glb"), glb_bytes(&glb_json)).unwrap();
        fs::write(stable_dir.join("stable_intact_lod1_raw.glb"), glb_bytes(&glb_json)).unwrap();
        fs::write(stable_dir.join("stable.json"), r#"{"name":"Timber-framed stable","region_tag":"village","footprint":{"width":12,"depth":6}}"#).unwrap();
        fs::write(a1.join("assets/tools/asset-pipeline/pairs/a1-homes/renders/stable_intact_quad.png"), b"png").unwrap();
        fs::write(a1.join("assets/tools/asset-pipeline/pairs/a1-homes/renders/stable_intact_lod0_quad.png"), b"png").unwrap();
        fs::write(a1.join("assets/tools/asset-pipeline/pairs/a1-homes/renders/other_quad.png"), b"png").unwrap();
        // Inherited copy of stable in another worktree (main) must not win.
        let inherited = main.join("aether/assets/models/pairs/a1-homes/stable");
        fs::create_dir_all(&inherited).unwrap();
        fs::write(inherited.join("stable_intact_lod0.glb"), glb_bytes(&glb_json)).unwrap();
        // mobs + base model in main
        fs::create_dir_all(main.join("aether/assets/packs/mobs")).unwrap();
        fs::write(main.join("aether/assets/packs/mobs/imp.glb"), glb_bytes(&glb_json)).unwrap();
        fs::write(main.join("aether/assets/models/iron_man_lod0.glb"), glb_bytes(&glb_json)).unwrap();
        // audio: base wav in main, structure wav in transition-audio
        let mk_wav = |rate: u32, len: u32| -> Vec<u8> {
            let mut v = Vec::new();
            v.extend_from_slice(b"RIFF");
            v.extend_from_slice(&(36 + len).to_le_bytes());
            v.extend_from_slice(b"WAVEfmt ");
            v.extend_from_slice(&16u32.to_le_bytes());
            v.extend_from_slice(&1u16.to_le_bytes());
            v.extend_from_slice(&1u16.to_le_bytes());
            v.extend_from_slice(&rate.to_le_bytes());
            v.extend_from_slice(&(rate * 2).to_le_bytes());
            v.extend_from_slice(&2u16.to_le_bytes());
            v.extend_from_slice(&16u16.to_le_bytes());
            v.extend_from_slice(b"data");
            v.extend_from_slice(&len.to_le_bytes());
            v.resize(v.len() + len as usize, 0);
            v
        };
        fs::create_dir_all(a1.join("aether/assets/packs/audio")).unwrap();
        fs::write(main.join("aether/assets/packs/audio/air_burst.wav"), mk_wav(44100, 44100 * 2 * 2)).unwrap();
        fs::write(siblings.join("transition-audio/aether/assets/packs/audio/structure_repair.wav"), mk_wav(48000, 48000 * 2 * 2)).unwrap();
        fs::write(a1.join("aether/assets/packs/audio/air_burst.wav"), b"not a wav").unwrap();
        fs::write(a1.join("aether/assets/packs/audio/structure_repair.wav"), mk_wav(8000, 8000 * 2)).unwrap();

        let index = build_index(&specs);
        assert_eq!(index.roots.len(), specs.len());
        let stable = index.assets.iter().find(|a| a.key == "a1-homes/stable").expect("stable asset");
        assert_eq!(stable.root_label, "a1-homes");
        assert_eq!(stable.branch, "pass1/a1-homes");
        assert_eq!(stable.category, "building");
        assert_eq!(stable.name, "Timber-framed stable");
        assert_eq!(stable.default_state, "intact");
        let state_names: Vec<&str> = stable.states.iter().map(|s| s.state.as_str()).collect();
        assert_eq!(state_names, ["under_construction", "intact"]);
        let intact = &stable.states[1];
        assert_eq!(intact.label, "Intact");
        assert_eq!(intact.files.len(), 2); // lod0 + broken lod1 (kept with error)
        assert_eq!(intact.files[0].variant, "lod0");
        assert_eq!(intact.files[0].tris, 12);
        assert!(intact.files[0].error.is_none());
        assert!(intact.files[1].error.is_some());
        assert_eq!(intact.files[1].variant, "lod1");
        assert_eq!(stable.placement["footprint"], "12 x 6 m");
        assert_eq!(stable.placement["region_tag"], "village");
        let render_labels: Vec<&str> = stable.renders.iter().map(|r| r.label.as_str()).collect();
        assert_eq!(render_labels, ["stable_intact_lod0_quad", "stable_intact_quad"]);
        assert_eq!(stable.docs, ["assets/tools/asset-pipeline/pairs/a1-homes/log.md"]);
        assert_eq!(stable.builders, ["assets/tools/asset-pipeline/pairs/a1-homes/build_stable.mjs"]);
        assert!(stable.all_roots.contains(&"main".to_string()));
        assert_eq!(stable.root_id, index.roots.iter().position(|r| r.label == "a1-homes").unwrap());

        let imp = index.assets.iter().find(|a| a.key == "base/pack_imp").expect("pack mob");
        assert_eq!(imp.id, "pack_imp");
        assert_eq!(imp.category, "base");
        assert_eq!(imp.states[0].files[0].variant, "default");
        let iron = index.assets.iter().find(|a| a.key == "base/iron_man").expect("iron man");
        assert_eq!(iron.pair, "base");
        assert_eq!(iron.states[0].files[0].variant, "lod0");

        let names: Vec<&str> = index.audio.iter().map(|a| a.name.as_str()).collect();
        assert_eq!(names, ["air_burst.wav", "structure_repair.wav"]);
        let air = index.audio.iter().find(|a| a.name == "air_burst.wav").unwrap();
        assert_eq!(air.root_label, "main");
        assert_eq!(air.group, "base");
        assert!((air.duration_s - 2.0).abs() < 1e-6, "dur {}", air.duration_s);
        let repair = index.audio.iter().find(|a| a.name == "structure_repair.wav").unwrap();
        assert_eq!(repair.root_label, "transition-audio");
        assert_eq!(repair.group, "structure");
        assert!((repair.duration_s - 2.0).abs() < 1e-6, "dur {}", repair.duration_s);
        assert_eq!(repair.key, "audio:structure_repair");

        assert_eq!(index.stats.buildings, 1);
        assert_eq!(index.stats.base, 2);
        assert_eq!(index.stats.assets, index.assets.len());
        assert_eq!(index.stats.audio, 2);
        assert_eq!(index.stats.clips, 0);
        assert!(index.generated_at.ends_with('Z'));

        // The JSON serialises cleanly and can be parsed back.
        let text = serde_json::to_string(&index).expect("serialize index");
        let back: IndexResponse = serde_json::from_str(&text).expect("deserialize index");
        assert_eq!(back.assets.len(), index.assets.len());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn generic_name_parsing_and_categories() {
        let p = parse_generic_name("hero", "hero");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("default", "lod0", Some(0)));
        let p = parse_generic_name("hero", "hero_lod1");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("default", "lod1", Some(1)));
        let p = parse_generic_name("hero", "hero_attack");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("attack", "lod0", Some(0)));
        let p = parse_generic_name("hero", "hero_run_lod2");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("run", "lod2", Some(2)));
        let p = parse_generic_name("hero", "villain");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("villain", "lod0", Some(0)));
        let p = parse_generic_name("hero", "villain_lod1");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("villain", "lod1", Some(1)));
        let p = parse_generic_name("wolf", "wolf_limbs");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("default", "limbs", None));
        let p = parse_generic_name("wolf", "wolf_ruined_dismembered");
        assert_eq!((p.state.as_str(), p.variant.as_str(), p.lod), ("ruined", "dismembered", None));

        assert_eq!(generic_category(""), "asset");
        assert_eq!(generic_category("characters/hero"), "character");
        assert_eq!(generic_category("Chars/hero"), "character");
        assert_eq!(generic_category("buildings/house"), "building");
        assert_eq!(generic_category("props/crate"), "prop");
        assert_eq!(generic_category("env/tree"), "world");
        assert_eq!(generic_category("environment/tree"), "world");
        assert_eq!(generic_category("world/rock"), "world");
        assert_eq!(generic_category("sky/cloud"), "sky");
        assert_eq!(generic_category("water/wave"), "water");
        assert_eq!(generic_category("animation/walk"), "animation");
        assert_eq!(generic_category("anim/walk"), "animation");
        assert_eq!(generic_category("misc/whatever"), "asset");
    }

    #[test]
    fn generic_mode_indexes_arbitrary_project_and_explicit_generic_on_aether() {
        let dir = temp_dir("generic");
        // ---------------- non-Aether project: automatic generic fallback ----------------
        let proj = dir.join("any-project");
        fs::create_dir_all(proj.join("characters/hero/renders")).unwrap();
        fs::create_dir_all(proj.join("props/crate")).unwrap();
        fs::create_dir_all(proj.join("sky/skybox")).unwrap();
        fs::create_dir_all(proj.join("models")).unwrap();
        fs::create_dir_all(proj.join("node_modules/pkg")).unwrap();
        fs::create_dir_all(proj.join("build")).unwrap();
        fs::create_dir_all(proj.join("dist")).unwrap();
        fs::create_dir_all(proj.join(".hidden")).unwrap();
        let glb_json = json!({
            "accessors": [
                {"count": 36},
                {"count": 12, "min": [-1.0, 0.0, -1.0], "max": [1.0, 2.0, 1.0]},
                {"count": 30, "max": [1.5]}
            ],
            "meshes": [{"primitives": [{"indices": 0, "attributes": {"POSITION": 1}}]}],
            "animations": [{"name": "idle", "samplers": [{"input": 2}]}],
            "nodes": [{"name": "Root"}]
        });
        let good = glb_bytes(&glb_json);
        fs::write(proj.join("characters/hero/hero.glb"), &good).unwrap();
        fs::write(proj.join("characters/hero/hero_lod1.glb"), &good).unwrap();
        fs::write(proj.join("characters/hero/hero_attack.glb"), &good).unwrap();
        fs::write(proj.join("characters/hero/hero_raw.glb"), &good).unwrap(); // intermediate: skipped
        fs::write(proj.join("characters/hero/hero.png"), b"png").unwrap();
        fs::write(proj.join("characters/hero/hero_turn.webp"), b"webp").unwrap();
        fs::write(proj.join("characters/hero/renders/turn_01.png"), b"png").unwrap();
        fs::write(proj.join("characters/hero/renders/turn_02.jpg"), b"jpg").unwrap();
        fs::write(proj.join("characters/hero/hero.json"), r#"{"name":"Hero Unit","kind":"character"}"#).unwrap();
        fs::write(proj.join("props/crate/crate.glb"), &good).unwrap();
        fs::write(proj.join("props/crate/crate_lod1.glb"), &good).unwrap();
        fs::write(proj.join("props/crate/crate_lod2.glb"), b"broken glb").unwrap();
        fs::write(proj.join("props/crate/crate.png"), b"png").unwrap();
        fs::write(proj.join("props/crate/metadata.json"), r#"{"name":"Supply Crate"}"#).unwrap();
        fs::write(proj.join("sky/skybox/skybox.glb"), &good).unwrap();
        fs::write(
            proj.join("models/thing.gltf"),
            r#"{"accessors":[{"count":12},{"count":6,"min":[0,0,0],"max":[1,1,1]}],"meshes":[{"primitives":[{"indices":0,"attributes":{"POSITION":1}}]}]}"#,
        )
        .unwrap();
        fs::write(proj.join("root_prop.glb"), &good).unwrap();
        fs::write(proj.join("root_prop_lod1.glb"), &good).unwrap();
        // Ignored locations
        fs::write(proj.join("node_modules/pkg/a.glb"), &good).unwrap();
        fs::write(proj.join("build/b.glb"), &good).unwrap();
        fs::write(proj.join("dist/c.glb"), &good).unwrap();
        fs::write(proj.join(".hidden/d.glb"), &good).unwrap();

        let specs = resolve_roots(&[proj.clone()], false);
        let index = build_index(&specs);
        let keys: Vec<&str> = index.assets.iter().map(|a| a.key.as_str()).collect();
        // Sorted by category rank (character, sky, then uncategorised "asset"/"prop"), then key.
        assert_eq!(
            keys,
            [
                "generic/characters/hero",
                "generic/sky/skybox",
                "generic/models",
                "generic/props/crate",
                "generic/root_prop"
            ]
        );

        let hero = index.assets.iter().find(|a| a.key == "generic/characters/hero").unwrap();
        assert_eq!(hero.pair, "generic");
        assert_eq!(hero.id, "hero");
        assert_eq!(hero.category, "character");
        assert_eq!(hero.kind, "character");
        assert_eq!(hero.name, "Hero Unit");
        assert_eq!(hero.asset_dir_rel, "characters/hero");
        assert_eq!(hero.default_state, "default");
        let st: Vec<(&str, Vec<(&str, Option<u32>, u64)>)> = hero
            .states
            .iter()
            .map(|s| {
                (
                    s.state.as_str(),
                    s.files.iter().map(|f| (f.variant.as_str(), f.lod, f.tris)).collect(),
                )
            })
            .collect();
        assert_eq!(
            st,
            vec![
                ("default", vec![("lod0", Some(0), 12), ("lod1", Some(1), 12)]),
                ("attack", vec![("lod0", Some(0), 12)]),
            ]
        );
        assert_eq!(hero.clips, ["idle"]);
        assert!(hero.has_animations);
        let prev: Vec<&str> = hero.previews.iter().map(|p| p.rel.as_str()).collect();
        assert_eq!(prev, ["characters/hero/hero.png", "characters/hero/hero_turn.webp"]);
        let rnd: Vec<&str> = hero.renders.iter().map(|r| r.rel.as_str()).collect();
        assert_eq!(rnd, ["characters/hero/renders/turn_01.png", "characters/hero/renders/turn_02.jpg"]);
        assert_eq!(hero.renders[0].url, format!("/files/0/characters/hero/renders/turn_01.png"));
        assert!(hero.docs.is_empty() && hero.builders.is_empty());
        assert_eq!(hero.metadata["name"], "Hero Unit");

        let crate_a = index.assets.iter().find(|a| a.key == "generic/props/crate").unwrap();
        assert_eq!(crate_a.category, "prop");
        assert_eq!(crate_a.name, "Supply Crate");
        assert_eq!(crate_a.states[0].files.len(), 3);
        assert!(crate_a.states[0].files[0].error.is_none());
        assert!(crate_a.states[0].files[1].error.is_none());
        assert!(crate_a.states[0].files[2].error.is_some(), "broken lod2 keeps an error field");
        assert_eq!(crate_a.previews.len(), 1);
        assert_eq!(crate_a.previews[0].rel, "props/crate/crate.png");
        assert!(crate_a.renders.is_empty());
        assert_eq!(crate_a.asset_dir_rel, "props/crate");

        let sky = index.assets.iter().find(|a| a.key == "generic/sky/skybox").unwrap();
        assert_eq!(sky.category, "sky");
        assert_eq!(sky.id, "skybox");
        assert_eq!(sky.states[0].files[0].variant, "lod0");

        let gltf_asset = index.assets.iter().find(|a| a.key == "generic/models").unwrap();
        assert_eq!(gltf_asset.category, "asset");
        assert_eq!(gltf_asset.id, "models");
        assert_eq!(gltf_asset.states[0].state, "thing");
        assert_eq!(gltf_asset.states[0].files[0].variant, "lod0");
        assert_eq!(gltf_asset.states[0].files[0].tris, 4);
        assert_eq!(gltf_asset.states[0].files[0].bounds_min, Some([0.0, 0.0, 0.0]));
        assert!(gltf_asset.states[0].files[0].error.is_none());
        assert_eq!(gltf_asset.asset_dir_rel, "models");

        let root_prop = index.assets.iter().find(|a| a.key == "generic/root_prop").unwrap();
        assert_eq!(root_prop.category, "asset");
        assert_eq!(root_prop.asset_dir_rel, "");
        let variants: Vec<&str> = root_prop.states[0].files.iter().map(|f| f.variant.as_str()).collect();
        assert_eq!(variants, ["lod0", "lod1"]);

        assert_eq!(index.stats.assets, 5);
        assert_eq!(index.stats.characters, 1);
        assert_eq!(index.stats.sky, 1);
        assert_eq!(index.stats.clips, 4); // hero, crate, skybox, models? no: models gltf has no animation
        // No Aether leftovers / ignored dirs
        assert!(index.assets.iter().all(|a| a.pair == "generic"));
        assert!(index.audio.is_empty());

        // ---------------- --generic explicitly on an Aether root ----------------
        let aether_root = dir.join("aether-root");
        let pair_dir = aether_root.join("aether/assets/models/pairs/a1-homes/stable");
        fs::create_dir_all(&pair_dir).unwrap();
        fs::create_dir_all(aether_root.join("aether/assets/models")).unwrap();
        fs::write(aether_root.join("aether/assets/models/iron_man_lod0.glb"), &good).unwrap();
        fs::write(pair_dir.join("stable_intact_lod0.glb"), &good).unwrap();
        fs::write(pair_dir.join("stable_intact_lod1_raw.glb"), &good).unwrap(); // raw under Aether dirs: never generic
        fs::create_dir_all(aether_root.join("extras/rover")).unwrap();
        fs::write(aether_root.join("extras/rover/rover.glb"), &good).unwrap();
        fs::write(aether_root.join("extras/rover/rover_lod1.glb"), &good).unwrap();
        fs::create_dir_all(aether_root.join("iron_aether_swarm_pack/x")).unwrap();
        fs::write(aether_root.join("iron_aether_swarm_pack/x/x.glb"), &good).unwrap();
        let a_specs = resolve_roots(&[aether_root.clone()], false);

        // Without --generic: Aether keys only, stray GLBs ignored.
        let plain = build_index_with(&a_specs, false);
        let plain_keys: Vec<&str> = plain.assets.iter().map(|a| a.key.as_str()).collect();
        assert_eq!(plain_keys, ["a1-homes/stable", "base/iron_man"]);

        // With --generic: identical Aether assets plus generic/extras/rover.
        let with_generic = build_index_with(&a_specs, true);
        let gen_keys: Vec<&str> = with_generic.assets.iter().map(|a| a.key.as_str()).collect();
        assert_eq!(gen_keys, ["a1-homes/stable", "base/iron_man", "generic/extras/rover"]);
        for key in ["a1-homes/stable", "base/iron_man"] {
            let a = plain.assets.iter().find(|x| x.key == key).unwrap();
            let b = with_generic.assets.iter().find(|x| x.key == key).unwrap();
            assert_eq!(a.states.len(), b.states.len());
            assert_eq!(a.clips, b.clips);
            assert_eq!(a.default_state, b.default_state);
        }
        let rover = with_generic.assets.iter().find(|a| a.key == "generic/extras/rover").unwrap();
        assert_eq!(rover.pair, "generic");
        assert_eq!(rover.category, "asset");
        assert_eq!(rover.states[0].files.len(), 2);
        assert_eq!(with_generic.stats.assets, 3);
        assert_eq!(with_generic.stats.buildings, 1);
        assert_eq!(with_generic.stats.base, 1);

        let _ = fs::remove_dir_all(&dir);
    }
}
