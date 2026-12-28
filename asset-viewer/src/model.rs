//! JSON data model shared by the indexer and the HTTP API.

use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RootInfo {
    pub id: usize,
    pub label: String,
    pub path: String,
    pub branch: String,
    pub is_main: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Stats {
    pub assets: usize,
    pub clips: usize,
    pub audio: usize,
    pub buildings: usize,
    pub creatures: usize,
    pub characters: usize,
    pub world: usize,
    pub sky: usize,
    pub water: usize,
    pub custom: usize,
    pub base: usize,
    pub icons: usize,
    pub portraits: usize,
    /// Total animation entries across all GLB files (a clip used by 10 files counts 10).
    pub clips_total_entries: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IndexResponse {
    /// ISO-8601 UTC timestamp, e.g. `2026-12-28T21:30:00Z`.
    pub generated_at: String,
    /// Same instant as unix milliseconds.
    pub generated_at_ms: u64,
    pub roots: Vec<RootInfo>,
    pub stats: Stats,
    pub assets: Vec<Asset>,
    pub audio: Vec<AudioItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Asset {
    pub key: String,
    pub id: String,
    pub name: String,
    pub pair: String,
    pub category: String,
    pub root_id: usize,
    pub root_label: String,
    pub branch: String,
    pub asset_dir_rel: String,
    pub kind: String,
    pub states: Vec<StateGroup>,
    pub default_state: String,
    pub clips: Vec<String>,
    pub has_animations: bool,
    pub metadata: Value,
    pub placement: Value,
    pub renders: Vec<RenderFile>,
    pub previews: Vec<RenderFile>,
    pub docs: Vec<String>,
    pub builders: Vec<String>,
    /// Other root labels where this asset key was also found (canonical copy excluded).
    #[serde(default)]
    pub all_roots: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StateGroup {
    pub state: String,
    pub label: String,
    pub files: Vec<GlbFile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GlbFile {
    pub variant: String,
    pub lod: Option<u32>,
    pub url: String,
    pub rel: String,
    pub size: u64,
    pub tris: u64,
    pub skinned: bool,
    pub animations: Vec<AnimClip>,
    pub bounds_min: Option<[f64; 3]>,
    pub bounds_max: Option<[f64; 3]>,
    pub materials: usize,
    pub textures: usize,
    pub has_emissive: bool,
    pub sockets: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AnimClip {
    pub name: String,
    pub duration: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RenderFile {
    pub label: String,
    pub url: String,
    pub rel: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioItem {
    pub key: String,
    pub name: String,
    pub rel: String,
    pub url: String,
    pub root_id: usize,
    pub root_label: String,
    pub branch: String,
    pub size: u64,
    pub duration_s: f64,
    /// `structure` for `structure_*` WAVs, otherwise `base`.
    pub group: String,
}
