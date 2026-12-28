//! Markdown review export built from the saved state JSON + current index.
//!
//! The frontend owns the exact shape of the review state, so extraction is deliberately
//! tolerant: it recognises the common shapes (flat `{ "<key>": {...} }`, `{ "assets": {...} }`,
//! per-key maps for `notes` / `status` / `viewed` / `favorite` / `tags` / `flags`, ...) and
//! renders whatever it finds without ever panicking on unexpected JSON.

use std::collections::{BTreeMap, HashMap};

use serde::Serialize;
use serde_json::Value;

use crate::model::*;
use crate::util::now_iso8601;

#[derive(Debug, Default, Clone)]
struct ReviewInfo {
    status: Option<String>,
    note: Option<String>,
    viewed: Option<bool>,
    /// Clip names marked viewed through `anim:<assetKey>:<clip>` keys.
    viewed_clips: Vec<String>,
    favorite: Option<bool>,
    rating: Option<String>,
    tags: Vec<String>,
    flags: Vec<String>,
    extra: Vec<(String, String)>,
}

impl ReviewInfo {
    fn is_empty(&self) -> bool {
        self.status.is_none()
            && self.note.is_none()
            && self.viewed.is_none()
            && self.viewed_clips.is_empty()
            && self.favorite.is_none()
            && self.rating.is_none()
            && self.tags.is_empty()
            && self.flags.is_empty()
            && self.extra.is_empty()
    }
}

/// The frontend stores viewed flags under unit keys:
/// `asset:<assetKey>` for whole assets / audio items and
/// `anim:<assetKey>:<clip>` for individual animation clips.
/// Returns `(record_key, optional_clip)`.
fn route_unit_key(raw: &str) -> (String, Option<String>) {
    if let Some(rest) = raw.strip_prefix("asset:") {
        return (rest.to_string(), None);
    }
    if let Some(rest) = raw.strip_prefix("anim:") {
        if let Some((asset_key, clip)) = rest.rsplit_once(':') {
            if !asset_key.is_empty() && !clip.is_empty() {
                return (asset_key.to_string(), Some(clip.to_string()));
            }
        }
        return (rest.to_string(), None);
    }
    (raw.to_string(), None)
}

fn value_to_short_string(v: &Value) -> String {
    match v {
        Value::String(s) => s.trim().to_string(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::Null => String::new(),
        other => serde_json::to_string(other).unwrap_or_default(),
    }
}

fn push_unique(list: &mut Vec<String>, item: &str) {
    let t = item.trim();
    if !t.is_empty() && !list.iter().any(|x| x == t) {
        list.push(t.to_string());
    }
}

fn set_note(info: &mut ReviewInfo, note: &str) {
    let t = note.trim();
    if t.is_empty() {
        return;
    }
    match &mut info.note {
        Some(existing) => {
            if !existing.contains(t) {
                existing.push('\n');
                existing.push_str(t);
            }
        }
        None => info.note = Some(t.to_string()),
    }
}

fn apply_tags(info: &mut ReviewInfo, v: &Value) {
    match v {
        Value::Array(arr) => {
            for item in arr {
                match item {
                    Value::String(s) => push_unique(&mut info.tags, s),
                    other => push_unique(&mut info.tags, &value_to_short_string(other)),
                }
            }
        }
        Value::String(s) => {
            for part in s.split(',') {
                push_unique(&mut info.tags, part);
            }
        }
        _ => {}
    }
}

fn apply_flags(info: &mut ReviewInfo, v: &Value) {
    match v {
        Value::Array(arr) => {
            for item in arr {
                match item {
                    Value::String(s) => push_unique(&mut info.flags, s),
                    Value::Object(m) => {
                        for (k, fv) in m {
                            if fv.as_bool().unwrap_or(false) {
                                push_unique(&mut info.flags, k);
                            }
                        }
                    }
                    _ => {}
                }
            }
        }
        Value::String(s) => push_unique(&mut info.flags, s),
        Value::Object(m) => {
            for (k, fv) in m {
                let on = match fv {
                    Value::Bool(b) => *b,
                    Value::Number(n) => n.as_f64().unwrap_or(0.0) != 0.0,
                    Value::String(s) => !s.trim().is_empty() && s != "false" && s != "none",
                    _ => false,
                };
                if on {
                    push_unique(&mut info.flags, k);
                }
            }
        }
        _ => {}
    }
}

fn parse_boolish(v: &Value) -> Option<bool> {
    match v {
        Value::Bool(b) => Some(*b),
        Value::Number(n) => Some(n.as_f64().unwrap_or(0.0) != 0.0),
        Value::String(s) => match s.trim().to_ascii_lowercase().as_str() {
            "true" | "yes" | "1" | "done" | "viewed" => Some(true),
            "false" | "no" | "0" | "unseen" => Some(false),
            _ => None,
        },
        _ => None,
    }
}

fn apply_status_value(info: &mut ReviewInfo, v: &Value) {
    match v {
        Value::String(s) => {
            let t = s.trim();
            if !t.is_empty() {
                info.status = Some(t.to_string());
            }
        }
        Value::Object(m) => {
            for k in ["status", "value", "state", "verdict", "review_status", "reviewStatus"] {
                if let Some(s) = m.get(k).and_then(Value::as_str) {
                    let t = s.trim();
                    if !t.is_empty() {
                        info.status = Some(t.to_string());
                        break;
                    }
                }
            }
        }
        _ => {}
    }
}

fn apply_note_value(info: &mut ReviewInfo, v: &Value) {
    match v {
        Value::String(s) => set_note(info, s),
        Value::Object(m) => {
            for k in ["note", "notes", "text", "body", "comment"] {
                if let Some(inner) = m.get(k) {
                    apply_note_value(info, inner);
                }
            }
            for k in ["status", "review_status", "verdict", "state"] {
                if let Some(inner) = m.get(k) {
                    apply_status_value(info, inner);
                }
            }
            if let Some(inner) = m.get("viewed") {
                if let Some(b) = parse_boolish(inner) {
                    info.viewed = Some(b);
                }
            }
            for k in ["favorite", "favourite", "fav", "starred", "star"] {
                if let Some(inner) = m.get(k) {
                    if let Some(b) = parse_boolish(inner) {
                        info.favorite = Some(b);
                    }
                }
            }
            if let Some(inner) = m.get("tags") {
                apply_tags(info, inner);
            }
            if let Some(inner) = m.get("flags") {
                apply_flags(info, inner);
            }
        }
        Value::Array(arr) => {
            for item in arr {
                apply_note_value(info, item);
            }
        }
        _ => {}
    }
}

/// Merge one per-asset object (or bare string) into the review info.
fn merge_record(info: &mut ReviewInfo, v: &Value) {
    match v {
        Value::String(s) => set_note(info, s),
        Value::Object(m) => {
            for (k, val) in m {
                let kl = k.to_ascii_lowercase();
                match kl.as_str() {
                    "status" | "review_status" | "reviewstatus" | "verdict" | "state" => {
                        apply_status_value(info, val)
                    }
                    "note" | "notes" | "comment" | "comments" => apply_note_value(info, val),
                    "viewed" | "seen" => {
                        if let Some(b) = parse_boolish(val) {
                            info.viewed = Some(b);
                        }
                    }
                    "favorite" | "favourite" | "fav" | "starred" | "star" => {
                        if let Some(b) = parse_boolish(val) {
                            info.favorite = Some(b);
                        }
                    }
                    "rating" | "stars" | "score" => {
                        let s = value_to_short_string(val);
                        if !s.is_empty() {
                            info.rating = Some(s);
                        }
                    }
                    "tags" => apply_tags(info, val),
                    "flags" => apply_flags(info, val),
                    _ => {
                        let s = value_to_short_string(val);
                        if !s.is_empty() && s != "null" && s != "[object]" {
                            info.extra.push((k.clone(), s));
                        }
                    }
                }
            }
        }
        _ => {}
    }
}

fn info_mut<'a>(map: &'a mut BTreeMap<String, ReviewInfo>, key: &str) -> &'a mut ReviewInfo {
    map.entry(key.to_string()).or_default()
}

/// Collect review info keyed by asset / audio key from an arbitrary state object.
fn collect_review(state: &Value) -> BTreeMap<String, ReviewInfo> {
    let mut out: BTreeMap<String, ReviewInfo> = BTreeMap::new();
    let Some(obj) = state.as_object() else {
        return out;
    };

    // 1. Per-asset records under state itself and common containers.
    for container in [Some(obj), obj.get("assets").and_then(Value::as_object), obj.get("items").and_then(Value::as_object), obj.get("reviews").and_then(Value::as_object), obj.get("review").and_then(Value::as_object), obj.get("audio").and_then(Value::as_object)] {
        let Some(container) = container else {
            continue;
        };
        for (k, v) in container {
            let kl = k.to_ascii_lowercase();
            // skip the global maps and containers; handled separately
            if matches!(
                kl.as_str(),
                "notes"
                    | "note"
                    | "comments"
                    | "status"
                    | "statuses"
                    | "review_status"
                    | "reviewstatus"
                    | "verdicts"
                    | "viewed"
                    | "seen"
                    | "favorite"
                    | "favourite"
                    | "favorites"
                    | "favourites"
                    | "favs"
                    | "starred"
                    | "stars"
                    | "tags"
                    | "flags"
                    | "assets"
                    | "items"
                    | "reviews"
                    | "review"
                    | "audio"
                    | "version"
                    | "schema"
                    | "updated_at"
                    | "updatedat"
            ) {
                continue;
            }
            if v.is_object() || v.is_string() {
                let (key, clip) = route_unit_key(k);
                let info = info_mut(&mut out, &key);
                merge_record(info, v);
                if let Some(clip) = clip {
                    if !info.viewed_clips.iter().any(|c| c == &clip) {
                        info.viewed_clips.push(clip);
                    }
                }
            }
        }
    }

    // 2. Global per-key maps.
    for note_key in ["notes", "note", "comments"] {
        if let Some(map) = obj.get(note_key).and_then(Value::as_object) {
            for (k, v) in map {
                let (key, _) = route_unit_key(k);
                apply_note_value(info_mut(&mut out, &key), v);
            }
        }
    }
    for status_key in ["status", "statuses", "review_status", "reviewStatus", "verdicts"] {
        if let Some(map) = obj.get(status_key).and_then(Value::as_object) {
            for (k, v) in map {
                let (key, _) = route_unit_key(k);
                apply_status_value(info_mut(&mut out, &key), v);
            }
        }
    }
    if let Some(viewed) = obj.get("viewed") {
        match viewed {
            Value::Object(map) => {
                for (k, v) in map {
                    let Some(on) = parse_boolish(v) else {
                        continue;
                    };
                    let (key, clip) = route_unit_key(k);
                    let info = info_mut(&mut out, &key);
                    match clip {
                        Some(clip) => {
                            if on {
                                if !info.viewed_clips.iter().any(|c| c == &clip) {
                                    info.viewed_clips.push(clip);
                                }
                            } else {
                                info.viewed_clips.retain(|c| c != &clip);
                            }
                        }
                        None => info.viewed = Some(on),
                    }
                }
            }
            Value::Array(arr) => {
                for v in arr {
                    if let Some(k) = v.as_str() {
                        let (key, clip) = route_unit_key(k);
                        let info = info_mut(&mut out, &key);
                        match clip {
                            Some(clip) => {
                                if !info.viewed_clips.iter().any(|c| c == &clip) {
                                    info.viewed_clips.push(clip);
                                }
                            }
                            None => info.viewed = Some(true),
                        }
                    }
                }
            }
            _ => {}
        }
    }
    for fav_key in ["favorites", "favourites", "favs", "starred", "stars"] {
        if let Some(fav) = obj.get(fav_key) {
            match fav {
                Value::Object(map) => {
                    for (k, v) in map {
                        if let Some(b) = parse_boolish(v) {
                            let (key, _) = route_unit_key(k);
                            info_mut(&mut out, &key).favorite = Some(b);
                        }
                    }
                }
                Value::Array(arr) => {
                    for v in arr {
                        if let Some(k) = v.as_str() {
                            let (key, _) = route_unit_key(k);
                            info_mut(&mut out, &key).favorite = Some(true);
                        }
                    }
                }
                _ => {}
            }
        }
    }
    if let Some(tags) = obj.get("tags").and_then(Value::as_object) {
        for (k, v) in tags {
            let (key, _) = route_unit_key(k);
            apply_tags(info_mut(&mut out, &key), v);
        }
    }
    if let Some(flags) = obj.get("flags").and_then(Value::as_object) {
        for (k, v) in flags {
            let (key, _) = route_unit_key(k);
            apply_flags(info_mut(&mut out, &key), v);
        }
    }

    out.retain(|_, info| !info.is_empty());
    out
}

fn category_title(cat: &str) -> &'static str {
    match cat {
        "building" => "Buildings",
        "world" => "World",
        "creature" => "Creatures",
        "character" => "Characters",
        "sky" => "Sky",
        "water" => "Water",
        "custom" => "Custom",
        "base" => "Base",
        "icon" => "Icons",
        "portrait" => "Portraits",
        _ => "Other",
    }
}

fn category_order(cat: &str) -> usize {
    match cat {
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

fn one_line(s: &str) -> String {
    s.replace(['\r', '\n'], " ").trim().to_string()
}

/// Clip progress for one animated asset plus whether it counts as fully viewed.
fn clip_progress(asset: &Asset, info: &ReviewInfo) -> (Option<String>, bool) {
    if asset.clips.is_empty() {
        return (None, info.viewed == Some(true));
    }
    let viewed: Vec<&str> = asset
        .clips
        .iter()
        .filter(|c| info.viewed_clips.iter().any(|v| v == *c))
        .map(|c| c.as_str())
        .collect();
    let line = if viewed.is_empty() {
        format!("Clips viewed: 0 / {}", asset.clips.len())
    } else {
        format!(
            "Clips viewed: {} / {} ({})",
            viewed.len(),
            asset.clips.len(),
            viewed.join(", ")
        )
    };
    let all = viewed.len() >= asset.clips.len();
    (Some(line), all || info.viewed == Some(true))
}

fn push_record(out: &mut String, title: &str, subtitle: &str, info: &ReviewInfo, extra_lines: &[String]) {
    out.push_str(&format!("### {}\n\n", one_line(title)));
    if !subtitle.is_empty() {
        out.push_str(&format!("- {}\n", subtitle));
    }
    if let Some(status) = &info.status {
        out.push_str(&format!("- Status: {}\n", one_line(status)));
    }
    if let Some(viewed) = info.viewed {
        out.push_str(&format!("- Viewed: {}\n", if viewed { "yes" } else { "no" }));
    }
    for line in extra_lines {
        out.push_str(&format!("- {}\n", line));
    }
    if let Some(fav) = info.favorite {
        out.push_str(&format!("- Favorite: {}\n", if fav { "yes" } else { "no" }));
    }
    if let Some(rating) = &info.rating {
        out.push_str(&format!("- Rating: {}\n", one_line(rating)));
    }
    if !info.tags.is_empty() {
        out.push_str(&format!("- Tags: {}\n", info.tags.join(", ")));
    }
    if !info.flags.is_empty() {
        out.push_str(&format!("- Flags: {}\n", info.flags.join(", ")));
    }
    for (k, v) in &info.extra {
        out.push_str(&format!("- {}: {}\n", one_line(k), one_line(v)));
    }
    if let Some(note) = &info.note {
        out.push_str("- Note:\n");
        for line in note.lines() {
            out.push_str(&format!("  > {}\n", line.trim_end()));
        }
    }
    out.push('\n');
}

/// Render the saved review state as plain Markdown.
pub fn export_markdown(index: &IndexResponse, state: &Value) -> String {
    let review = collect_review(state);
    let mut out = String::new();
    out.push_str("# Aether Asset Viewer — Review Export\n\n");
    out.push_str(&format!("- Index generated: {}\n", index.generated_at));
    out.push_str(&format!("- Export generated: {}\n", now_iso8601()));
    if index.roots.is_empty() {
        out.push_str("- Roots: (none)\n");
    } else {
        let roots: Vec<String> = index
            .roots
            .iter()
            .map(|r| {
                if r.branch.is_empty() {
                    format!("{} ({})", r.label, r.path)
                } else {
                    format!("{} (branch `{}`)", r.label, r.branch)
                }
            })
            .collect();
        out.push_str(&format!("- Roots: {}\n", roots.join(", ")));
    }
    let s = &index.stats;
    out.push_str(&format!(
        "- Index: {} assets, {} unique clips, {} audio clips\n\n",
        s.assets, s.clips, s.audio
    ));

    // Review comments first: open comments, then resolved comments.
    let comments_feed = collect_comments(state, index);
    out.push_str(&render_comments_section(&comments_feed));

    // Progress summary.
    out.push_str("## Progress\n\n");
    let reviewed_assets = index
        .assets
        .iter()
        .filter(|a| review.contains_key(&a.key))
        .count();
    let reviewed_audio = index
        .audio
        .iter()
        .filter(|a| review.contains_key(&a.key))
        .count();
    let viewed_assets = index
        .assets
        .iter()
        .filter(|a| match review.get(&a.key) {
            Some(info) => clip_progress(a, info).1,
            None => false,
        })
        .count();
    let status_counts = |infos: &mut dyn Iterator<Item = &ReviewInfo>| -> BTreeMap<String, usize> {
        let mut counts: BTreeMap<String, usize> = BTreeMap::new();
        for info in infos {
            if let Some(st) = &info.status {
                *counts.entry(st.clone()).or_insert(0) += 1;
            }
        }
        counts
    };
    let mut statuses = status_counts(&mut index.assets.iter().filter_map(|a| review.get(&a.key)));
    for (k, v) in status_counts(&mut index.audio.iter().filter_map(|a| review.get(&a.key))) {
        *statuses.entry(k).or_insert(0) += v;
    }
    out.push_str(&format!(
        "- Assets reviewed: {} / {} (viewed: {})\n",
        reviewed_assets,
        index.assets.len(),
        viewed_assets
    ));
    out.push_str(&format!(
        "- Audio reviewed: {} / {}\n",
        reviewed_audio,
        index.audio.len()
    ));
    if statuses.is_empty() {
        out.push_str("- Statuses: (none set)\n");
    } else {
        let parts: Vec<String> = statuses.iter().map(|(k, v)| format!("{}: {}", k, v)).collect();
        out.push_str(&format!("- Statuses: {}\n", parts.join(", ")));
    }
    out.push('\n');

    // Per-category totals + reviewed.
    let mut cats: Vec<String> = Vec::new();
    for a in &index.assets {
        if !cats.contains(&a.category) {
            cats.push(a.category.clone());
        }
    }
    cats.sort_by(|a, b| category_order(a).cmp(&category_order(b)).then_with(|| a.cmp(b)));
    if !cats.is_empty() {
        out.push_str("### Assets by category\n\n");
        out.push_str("| Category | Reviewed | Total |\n| :--- | ---: | ---: |\n");
        for c in &cats {
            let total = index.assets.iter().filter(|a| &a.category == c).count();
            let done = index
                .assets
                .iter()
                .filter(|a| &a.category == c && review.contains_key(&a.key))
                .count();
            out.push_str(&format!("| {} | {} | {} |\n", category_title(c), done, total));
        }
        out.push('\n');
    }

    // Reviewed assets grouped by category.
    let mut any_section = false;
    for c in &cats {
        let mut assets: Vec<&Asset> = index
            .assets
            .iter()
            .filter(|a| &a.category == c && review.contains_key(&a.key))
            .collect();
        assets.sort_by(|a, b| a.key.cmp(&b.key));
        if assets.is_empty() {
            continue;
        }
        any_section = true;
        out.push_str(&format!("## {}\n\n", category_title(c)));
        for a in assets {
            if let Some(info) = review.get(&a.key) {
                let subtitle = format!(
                    "`{}` — pair `{}`, root `{}`{}",
                    a.key,
                    a.pair,
                    a.root_label,
                    if a.branch.is_empty() {
                        String::new()
                    } else {
                        format!(" (branch `{}`)", a.branch)
                    }
                );
                let (clip_line, _) = clip_progress(a, info);
                let extra: Vec<String> = clip_line.into_iter().collect();
                push_record(&mut out, &a.name, &subtitle, info, &extra);
            }
        }
    }
    if !any_section {
        out.push_str("## Assets\n\n_No asset notes, statuses or viewed flags saved yet._\n\n");
    }

    // Audio.
    let audio_reviewed: Vec<&AudioItem> = index
        .audio
        .iter()
        .filter(|a| review.contains_key(&a.key))
        .collect();
    if !audio_reviewed.is_empty() {
        out.push_str("## Audio\n\n");
        for a in audio_reviewed {
            if let Some(info) = review.get(&a.key) {
                let subtitle = format!(
                    "`{}` — {} ({:.2} s), root `{}`",
                    a.key, a.name, a.duration_s, a.root_label
                );
                push_record(&mut out, &a.name, &subtitle, info, &[]);
            }
        }
    }

    // Any remaining keys (audio or unknown) that carry review data.
    let known: Vec<&str> = index
        .assets
        .iter()
        .map(|a| a.key.as_str())
        .chain(index.audio.iter().map(|a| a.key.as_str()))
        .collect();
    let unknown: Vec<(&String, &ReviewInfo)> = review
        .iter()
        .filter(|(k, _)| !known.iter().any(|x| x == k))
        .collect();
    if !unknown.is_empty() {
        out.push_str("## Other notes\n\n");
        for (k, info) in unknown {
            push_record(&mut out, k, "", info, &[]);
        }
    }

    out.push_str("---\n\n");
    out.push_str(&format!(
        "_Exported by Aether Asset Viewer from {} saved review record(s)._\n",
        review.len()
    ));
    out
}

// ---------------------------------------------------------------------------
// Review comments feed (`state.comments`: array of objects or map id -> object)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct CommentItem {
    pub id: String,
    #[serde(rename = "assetKey")]
    pub asset_key: String,
    #[serde(rename = "assetName")]
    pub asset_name: String,
    pub clip: Option<String>,
    pub state: Option<String>,
    pub variant: Option<String>,
    pub text: String,
    /// `open` or `resolved`.
    pub status: String,
    pub created_at: Value,
}

#[derive(Debug, Clone, Serialize)]
pub struct CommentsFeed {
    pub open: Vec<CommentItem>,
    pub resolved: Vec<CommentItem>,
    pub count_open: usize,
    pub count_resolved: usize,
}

impl CommentsFeed {
    /// Apply `?status=open|resolved|all` filtering to the returned arrays (and counts).
    pub fn filtered(mut self, status: Option<&str>) -> Self {
        match status.map(|s| s.trim().to_ascii_lowercase()).as_deref() {
            Some("open") | Some("opened") => {
                self.resolved.clear();
                self.count_resolved = 0;
            }
            Some("resolved") | Some("closed") | Some("done") => {
                self.open.clear();
                self.count_open = 0;
            }
            _ => {}
        }
        self
    }
}

fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = if m > 2 { m - 3 } else { m + 9 };
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

fn digits_u64(s: &[u8]) -> Option<u64> {
    if s.is_empty() || !s.iter().all(|b| b.is_ascii_digit()) {
        return None;
    }
    std::str::from_utf8(s).ok()?.parse::<u64>().ok()
}

/// Best-effort `created_at` -> unix milliseconds, for stable ordering.
fn created_at_ms(v: &Value) -> Option<u64> {
    match v {
        Value::Number(n) => {
            let n = n.as_u64().or_else(|| n.as_f64().filter(|f| *f >= 0.0).map(|f| f as u64))?;
            Some(if n < 100_000_000_000 { n.saturating_mul(1000) } else { n })
        }
        Value::String(s) => {
            let t = s.trim();
            if let Some(n) = digits_u64(t.as_bytes()) {
                return Some(if n < 100_000_000_000 { n.saturating_mul(1000) } else { n });
            }
            // `YYYY-MM-DD[T ]HH:MM:SS` (UTC assumed; trailing Z / offsets ignored for ordering)
            let b = t.as_bytes();
            if b.len() >= 19 && b[4] == b'-' && b[7] == b'-' && (b[10] == b'T' || b[10] == b' ') && b[13] == b':' && b[16] == b':' {
                let y = digits_u64(&b[0..4])? as i64;
                let mo = digits_u64(&b[5..7])? as i64;
                let d = digits_u64(&b[8..10])? as i64;
                let hh = digits_u64(&b[11..13])? as i64;
                let mm = digits_u64(&b[14..16])? as i64;
                let ss = digits_u64(&b[17..19])? as i64;
                let days = days_from_civil(y, mo, d);
                let secs = days * 86_400 + hh * 3600 + mm * 60 + ss;
                if secs >= 0 {
                    return Some(secs as u64 * 1000);
                }
            }
            None
        }
        _ => None,
    }
}

fn opt_text(v: Option<&Value>) -> Option<String> {
    match v? {
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() {
                None
            } else {
                Some(t.to_string())
            }
        }
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    }
}

fn first_field<'a>(obj: &'a serde_json::Map<String, Value>, keys: &[&str]) -> Option<&'a Value> {
    for k in keys {
        if let Some(v) = obj.get(*k) {
            if !v.is_null() {
                return Some(v);
            }
        }
    }
    None
}

fn normalize_comment(v: &Value, map_key: Option<&str>, seq: usize) -> Option<CommentItem> {
    let (obj, bare_text): (Option<&serde_json::Map<String, Value>>, Option<String>) = match v {
        Value::Object(m) => (Some(m), None),
        Value::String(s) => (None, Some(s.clone())),
        _ => return None,
    };
    let get = |keys: &[&str]| -> Option<&Value> { obj.and_then(|m| first_field(m, keys)) };
    let id = opt_text(get(&["id", "commentId", "comment_id"]))
        .or_else(|| map_key.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()))
        .unwrap_or_else(|| format!("c{}", seq));
    let raw_key = opt_text(get(&["assetKey", "asset_key", "key", "asset", "target"])).unwrap_or_default();
    let (asset_key, clip_from_key) = route_unit_key(&raw_key);
    let clip = opt_text(get(&["clip", "clipName", "clip_name"])).or(clip_from_key);
    let state = opt_text(get(&["state", "stateName"]));
    let variant = opt_text(get(&["variant"]));
    let text = opt_text(get(&["text", "comment", "body", "note", "message"]))
        .or(bare_text)
        .unwrap_or_default();
    let raw_status = opt_text(get(&["status"])).unwrap_or_else(|| "open".to_string());
    let status = match raw_status.to_ascii_lowercase().as_str() {
        "resolved" | "closed" | "done" | "fixed" | "complete" | "completed" => "resolved".to_string(),
        _ => "open".to_string(),
    };
    let created_at = get(&["created_at", "createdAt", "timestamp", "time", "created"])
        .cloned()
        .unwrap_or(Value::Null);
    // Junk objects with neither text nor an asset reference are skipped.
    if text.trim().is_empty() && asset_key.is_empty() {
        return None;
    }
    Some(CommentItem {
        id,
        asset_key,
        asset_name: String::new(),
        clip,
        state,
        variant,
        text,
        status,
        created_at,
    })
}

/// Normalise the review-state `comments` collection against the current index.
/// Accepts `state.comments` as an array of comment objects or as a map `id -> object`
/// (also `state.review.comments`); missing/corrupt data yields an empty feed.
pub fn collect_comments(state: &Value, index: &IndexResponse) -> CommentsFeed {
    let mut raw: Vec<CommentItem> = Vec::new();
    if let Some(root) = state.as_object() {
        let mut collections: Vec<&Value> = Vec::new();
        if let Some(c) = root.get("comments") {
            collections.push(c);
        }
        if let Some(c) = root.get("review").and_then(|r| r.get("comments")) {
            collections.push(c);
        }
        let mut seq = 0usize;
        for coll in collections {
            match coll {
                Value::Array(arr) => {
                    for v in arr {
                        seq += 1;
                        // Array entries must be comment objects; stray strings/numbers are ignored.
                        if v.is_object() {
                            if let Some(c) = normalize_comment(v, None, seq) {
                                raw.push(c);
                            }
                        }
                    }
                }
                Value::Object(map) => {
                    for (k, v) in map {
                        seq += 1;
                        if let Some(c) = normalize_comment(v, Some(k), seq) {
                            raw.push(c);
                        }
                    }
                }
                _ => {}
            }
        }
    }
    // De-duplicate by id (first occurrence wins).
    let mut seen_ids: Vec<String> = Vec::new();
    raw.retain(|c| {
        if seen_ids.iter().any(|id| id == &c.id) {
            false
        } else {
            seen_ids.push(c.id.clone());
            true
        }
    });

    // Resolve display names from the index (assets and audio items).
    let mut names: HashMap<&str, &str> = HashMap::new();
    for a in &index.assets {
        names.insert(a.key.as_str(), a.name.as_str());
    }
    for a in &index.audio {
        names.insert(a.key.as_str(), a.name.as_str());
    }
    for c in raw.iter_mut() {
        c.asset_name = names.get(c.asset_key.as_str()).map(|s| s.to_string()).unwrap_or_default();
    }

    let sort_key = |c: &CommentItem| (created_at_ms(&c.created_at), c.id.clone());
    let mut keyed: Vec<(Option<u64>, String, CommentItem)> = raw
        .into_iter()
        .map(|c| {
            let ms = created_at_ms(&c.created_at);
            (ms, sort_key(&c).1, c)
        })
        .collect();
    keyed.sort_by(|a, b| {
        let ord = match (a.0, b.0) {
            (Some(x), Some(y)) => x.cmp(&y),
            (Some(_), None) => std::cmp::Ordering::Less,
            (None, Some(_)) => std::cmp::Ordering::Greater,
            (None, None) => std::cmp::Ordering::Equal,
        };
        ord.then_with(|| a.1.cmp(&b.1))
    });
    let mut open: Vec<CommentItem> = Vec::new();
    let mut resolved: Vec<CommentItem> = Vec::new();
    for (_, _, c) in keyed {
        if c.status == "resolved" {
            resolved.push(c);
        } else {
            open.push(c);
        }
    }
    CommentsFeed {
        count_open: open.len(),
        count_resolved: resolved.len(),
        open,
        resolved,
    }
}

fn render_comment_list(out: &mut String, header: &str, comments: &[CommentItem]) {
    out.push_str(&format!("### {} ({})\n\n", header, comments.len()));
    if comments.is_empty() {
        out.push_str("_None._\n\n");
        return;
    }
    for c in comments {
        let title = if c.asset_name.is_empty() {
            format!("Comment `{}` — `{}`", c.id, c.asset_key)
        } else {
            format!("Comment `{}` — {} (`{}`)", c.id, c.asset_name, c.asset_key)
        };
        out.push_str(&format!("#### {}\n\n", one_line(&title)));
        let mut ctx: Vec<String> = Vec::new();
        if let Some(st) = &c.state {
            ctx.push(format!("state `{}`", st));
        }
        if let Some(v) = &c.variant {
            ctx.push(format!("variant `{}`", v));
        }
        if let Some(clip) = &c.clip {
            ctx.push(format!("clip `{}`", clip));
        }
        if !ctx.is_empty() {
            out.push_str(&format!("- Context: {}\n", ctx.join(", ")));
        }
        if !c.created_at.is_null() {
            out.push_str(&format!("- Created: {}\n", one_line(&value_to_short_string(&c.created_at))));
        }
        out.push_str(&format!("- Status: {}\n", c.status));
        out.push_str(&format!("- ID: `{}`\n", c.id));
        if c.text.trim().is_empty() {
            out.push_str("- Text: _(empty)_\n");
        } else {
            out.push_str("- Text:\n");
            for line in c.text.lines() {
                out.push_str(&format!("  > {}\n", line.trim_end()));
            }
        }
        out.push('\n');
    }
}

fn render_comments_section(feed: &CommentsFeed) -> String {
    let mut out = String::new();
    out.push_str("## Comments\n\n");
    if feed.open.is_empty() && feed.resolved.is_empty() {
        out.push_str("_No review comments saved yet._\n\n");
        return out;
    }
    render_comment_list(&mut out, "Open comments", &feed.open);
    render_comment_list(&mut out, "Resolved comments", &feed.resolved);
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Asset, AudioItem, IndexResponse, RootInfo, Stats};
    use serde_json::json;

    fn fixture_index() -> IndexResponse {
        let asset = |key: &str, name: &str, category: &str, pair: &str| Asset {
            key: key.to_string(),
            id: key.rsplit('/').next().unwrap_or(key).to_string(),
            name: name.to_string(),
            pair: pair.to_string(),
            category: category.to_string(),
            root_id: 1,
            root_label: pair.to_string(),
            branch: "pass1/test".to_string(),
            asset_dir_rel: "aether/assets/models/pairs/x".to_string(),
            kind: category.to_string(),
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
            all_roots: Vec::new(),
        };
        let audio = AudioItem {
            key: "audio:air_burst".to_string(),
            name: "air_burst.wav".to_string(),
            rel: "aether/assets/packs/audio/air_burst.wav".to_string(),
            url: "/files/0/aether/assets/packs/audio/air_burst.wav".to_string(),
            root_id: 0,
            root_label: "main".to_string(),
            branch: "main".to_string(),
            size: 100,
            duration_s: 1.5,
            group: "base".to_string(),
        };
        let mut stable = asset("a1-homes/stable", "Timber-framed stable", "building", "a1-homes");
        stable.clips = vec!["alpha".into(), "beta".into()];
        stable.has_animations = true;
        IndexResponse {
            generated_at: "2026-12-28T00:00:00Z".to_string(),
            generated_at_ms: 0,
            roots: vec![
                RootInfo { id: 0, label: "main".into(), path: "/repo".into(), branch: "main".into(), is_main: true },
                RootInfo { id: 1, label: "a1-homes".into(), path: "/wt/a1-homes".into(), branch: "pass1/a1-homes".into(), is_main: false },
            ],
            stats: Stats { assets: 2, audio: 1, buildings: 1, world: 1, ..Stats::default() },
            assets: vec![stable, asset("f2-world-b/well", "Well", "world", "f2-world-b")],
            audio: vec![audio],
        }
    }

    #[test]
    fn export_handles_frontend_unit_keys() {
        // Exact state shape persisted by the web UI:
        // { viewed: { "asset:<key>" | "anim:<assetKey>:<clip>": true }, status: { key: "approved"|"needs_fix" }, notes: { key: text }, updated_at }
        let index = fixture_index();
        let state = json!({
            "viewed": {
                "asset:f2-world-b/well": true,
                "anim:a1-homes/stable:alpha": true,
                "anim:a1-homes/stable:beta": true,
                "asset:audio:air_burst": true
            },
            "status": {"a1-homes/stable": "needs_fix", "audio:air_burst": "approved"},
            "notes": {"a1-homes/stable": "Check roof", "audio:air_burst": "Clip tail"},
            "updated_at": 1_798_467_599_514u64
        });
        let md = export_markdown(&index, &state);
        assert!(md.contains("### Timber-framed stable"));
        assert!(md.contains("- Status: needs_fix"));
        assert!(md.contains("  > Check roof"));
        assert!(md.contains("- Clips viewed: 2 / 2 (alpha, beta)"));
        assert!(md.contains("### Well"));
        assert!(md.contains("- Viewed: yes"));
        assert!(md.contains("Assets reviewed: 2 / 2 (viewed: 2)"));
        assert!(md.contains("Audio reviewed: 1 / 1"));
        assert!(md.contains("### air_burst.wav"));
        assert!(md.contains("- Status: approved"));
        assert!(md.contains("  > Clip tail"));
        assert!(!md.contains("## Other notes"));
    }

    #[test]
    fn export_partial_clip_progress() {
        let index = fixture_index();
        let state = json!({
            "viewed": {"anim:a1-homes/stable:alpha": true, "asset:f2-world-b/well": true},
            "status": {},
            "notes": {},
            "updated_at": 1
        });
        let md = export_markdown(&index, &state);
        assert!(md.contains("### Timber-framed stable"));
        assert!(md.contains("- Clips viewed: 1 / 2 (alpha)"));
        // stable is only partially viewed, well is fully viewed
        assert!(md.contains("Assets reviewed: 2 / 2 (viewed: 1)"));
    }

    #[test]
    fn export_handles_flat_and_nested_shapes() {
        let index = fixture_index();
        // Shape A: { assets: { key: {...} }, viewed: { key: true } }
        let state = json!({
            "version": 1,
            "assets": {
                "a1-homes/stable": {
                    "status": "approved",
                    "note": "Roof looks good\nsecond line",
                    "favorite": true,
                    "tags": ["hero", "village"],
                    "flags": {"needs_lod": true, "broken": false},
                    "rating": 5
                }
            },
            "viewed": {"a1-homes/stable": true, "f2-world-b/well": true},
            "notes": {"audio:air_burst": {"text": "too loud"}}
        });
        let md = export_markdown(&index, &state);
        assert!(md.contains("# Aether Asset Viewer — Review Export"));
        assert!(md.contains("## Buildings"));
        assert!(md.contains("### Timber-framed stable"));
        assert!(md.contains("- Status: approved"));
        assert!(md.contains("- Viewed: yes"));
        assert!(md.contains("- Favorite: yes"));
        assert!(md.contains("- Tags: hero, village"));
        assert!(md.contains("- Flags: needs_lod"));
        assert!(md.contains("  > Roof looks good"));
        assert!(md.contains("  > second line"));
        assert!(md.contains("Assets reviewed: 2 / 2 (viewed: 2)"));
        assert!(md.contains("Audio reviewed: 1 / 1"));
        assert!(md.contains("## Audio"));
        assert!(md.contains("### air_burst.wav"));
        assert!(md.contains("  > too loud"));
        assert!(md.contains("- Statuses: approved: 1"));
        // Well has only a viewed flag.
        assert!(md.contains("### Well"));
        // Well is a world asset, stable is a building.
        let b = md.find("## Buildings").unwrap();
        let w = md.find("## World").unwrap();
        assert!(b < w);
    }

    #[test]
    fn export_handles_flat_state_and_arrays() {
        let index = fixture_index();
        let state = json!({
            "a1-homes/stable": {"review_status": "needs_work", "comment": "Fix door clearance", "viewed": true},
            "favorites": ["f2-world-b/well"],
            "statuses": {"audio:air_burst": "ok"},
            "viewed": ["audio:air_burst"],
            "tags": {"f2-world-b/well": "prop, landmark"},
            "mystery/key": {"note": "outside the index", "status": "wip"}
        });
        let md = export_markdown(&index, &state);
        assert!(md.contains("- Status: needs_work"));
        assert!(md.contains("  > Fix door clearance"));
        assert!(md.contains("- Favorite: yes"));
        assert!(md.contains("- Tags: prop, landmark"));
        assert!(md.contains("### air_burst.wav"));
        assert!(md.contains("- Status: ok"));
        assert!(md.contains("## Other notes"));
        assert!(md.contains("mystery/key"));
        assert!(md.contains("Needs work") == false); // raw status preserved
    }

    #[test]
    fn export_tolerates_empty_or_weird_state() {
        let index = fixture_index();
        for state in [json!({}), json!(null), json!([1, 2, 3]), json!("text"), json!({"notes": "oops", "viewed": 7, "assets": [1, 2]})] {
            let md = export_markdown(&index, &state);
            assert!(md.contains("reviewed: 0 / 2") || md.contains("Assets reviewed: 0 / 2"));
            assert!(md.contains("_No asset notes, statuses or viewed flags saved yet._"));
        }
        // no roots at all
        let mut empty = fixture_index();
        empty.roots.clear();
        empty.assets.clear();
        empty.audio.clear();
        let md = export_markdown(&empty, &json!({}));
        assert!(md.contains("- Roots: (none)"));
        assert!(md.contains("reviewed: 0 / 0"));
    }

    #[test]
    fn export_notes_array_and_string_records() {
        let mut index = fixture_index();
        index.assets.push(Asset {
            key: "e1-dwarves/dwarf_guard".into(),
            id: "dwarf_guard".into(),
            name: "Dwarf Guard".into(),
            pair: "e1-dwarves".into(),
            category: "character".into(),
            root_id: 1,
            root_label: "e1-dwarves".into(),
            branch: "pass1/e1-dwarves".into(),
            asset_dir_rel: String::new(),
            kind: "character".into(),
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
            all_roots: Vec::new(),
        });
        let state = json!({
            "e1-dwarves/dwarf_guard": {"notes": ["first", "second"], "status": {"value": "polish"}},
            "a1-homes/stable": "just a bare string note"
        });
        let md = export_markdown(&index, &state);
        assert!(md.contains("## Characters"));
        assert!(md.contains("### Dwarf Guard"));
        assert!(md.contains("- Status: polish"));
        assert!(md.contains("  > first"));
        assert!(md.contains("  > second"));
        assert!(md.contains("  > just a bare string note"));
        assert!(md.contains("Assets reviewed: 2 / 3"));
    }

    #[test]
    fn review_extraction_never_panics_on_deep_json() {
        let state = json!({
            "assets": {"a1-homes/stable": {"note": {"weird": [1, {"a": true}]}, "flags": {"a": 1, "b": "yes", "c": 0}}},
            "notes": {"f2-world-b/well": 123, "x": null},
            "viewed": {"a1-homes/stable": "maybe", "f2-world-b/well": "yes"}
        });
        let review = collect_review(&state);
        let stable = review.get("a1-homes/stable").expect("stable parsed");
        assert!(stable.flags.contains(&"a".to_string()));
        assert!(stable.flags.contains(&"b".to_string()));
        assert!(!stable.flags.contains(&"c".to_string()));
        assert_eq!(review.get("f2-world-b/well").and_then(|i| i.viewed), Some(true));
        assert!(!review.contains_key("x"));
    }

    #[test]
    fn comments_normalization_array_and_map_shapes() {
        let index = fixture_index();
        // Array shape (what the web UI saves), incl. unit-prefixed keys and audio items.
        let state = json!({
            "comments": [
                {"id": "c1", "assetKey": "a1-homes/stable", "state": "intact", "variant": "lod0", "text": "Roof clips through wall", "status": "open", "created_at": 1_798_467_599_000u64},
                {"id": "c2", "assetKey": "anim:f2-world-b/well:spin", "clip": "spin", "text": "Hand clip marks", "status": "resolved", "created_at": "2026-12-28T10:00:00Z"},
                "bad entry",
                42,
                {"id": "c3", "assetKey": "audio:air_burst", "text": "Too loud", "created_at": 1_798_467_600_000u64}
            ]
        });
        let feed = collect_comments(&state, &index);
        assert_eq!((feed.count_open, feed.count_resolved), (2, 1));
        let c1 = &feed.open[0];
        assert_eq!(c1.id, "c1");
        assert_eq!(c1.asset_key, "a1-homes/stable");
        assert_eq!(c1.asset_name, "Timber-framed stable");
        assert_eq!(c1.state.as_deref(), Some("intact"));
        assert_eq!(c1.variant.as_deref(), Some("lod0"));
        assert_eq!(c1.clip, None);
        assert_eq!(c1.text, "Roof clips through wall");
        assert_eq!(c1.status, "open");
        assert_eq!(c1.created_at, json!(1_798_467_599_000u64));
        let c3 = &feed.open[1];
        assert_eq!(c3.asset_key, "audio:air_burst");
        assert_eq!(c3.asset_name, "air_burst.wav");
        assert_eq!(c3.status, "open"); // missing status defaults to open
        let c2 = &feed.resolved[0];
        assert_eq!(c2.id, "c2");
        assert_eq!(c2.asset_key, "f2-world-b/well");
        assert_eq!(c2.asset_name, "Well");
        assert_eq!(c2.clip.as_deref(), Some("spin"));
        assert_eq!(c2.status, "resolved");

        // Serialised JSON uses the documented camelCase names.
        let feed_json = serde_json::to_value(&feed).unwrap();
        assert_eq!(feed_json["count_open"], 2);
        assert_eq!(feed_json["count_resolved"], 1);
        assert_eq!(feed_json["open"][0]["assetKey"], "a1-homes/stable");
        assert_eq!(feed_json["open"][0]["assetName"], "Timber-framed stable");
        assert_eq!(feed_json["open"][0]["created_at"], 1_798_467_599_000u64);
        assert_eq!(feed_json["resolved"][0]["clip"], "spin");

        // Map shape: id -> object; ids fall back to the map key, status defaults to open.
        let map_state = json!({
            "comments": {
                "m1": {"assetKey": "f2-world-b/well", "text": "Older note", "status": "resolved", "created_at": 100},
                "m2": {"id": "custom-id", "asset_key": "a1-homes/stable", "comment": "No status field", "createdAt": "2026-12-28T09:00:00Z"},
                "m3": {"key": "unknown/thing", "body": "No index match"},
                "m4": "bare string comment"
            }
        });
        let feed = collect_comments(&map_state, &index);
        assert_eq!((feed.count_open, feed.count_resolved), (3, 1));
        assert_eq!(feed.resolved[0].id, "m1");
        assert_eq!(feed.resolved[0].asset_name, "Well");
        assert_eq!(feed.resolved[0].text, "Older note");
        assert_eq!(feed.open[0].id, "custom-id");
        assert_eq!(feed.open[0].text, "No status field");
        assert_eq!(feed.open[0].asset_key, "a1-homes/stable");
        assert_eq!(feed.open[1].id, "m3");
        assert_eq!(feed.open[1].asset_name, "");
        assert_eq!(feed.open[1].text, "No index match");
        assert_eq!(feed.open[2].id, "m4");
        assert_eq!(feed.open[2].text, "bare string comment");

        // Missing / corrupt shapes never panic.
        for s in [
            json!({}),
            json!({"comments": null}),
            json!({"comments": "oops"}),
            json!({"comments": [1, null, {}, {"id": 5}]}),
            json!({"comments": {"x": 3}}),
            json!(null),
        ] {
            let f = collect_comments(&s, &index);
            assert!(f.count_open + f.count_resolved <= 1);
        }

        // ?status filtering applied to a clone.
        let f = collect_comments(&state, &index).filtered(Some("open"));
        assert_eq!((f.count_open, f.count_resolved, f.resolved.len()), (2, 0, 0));
        let f = collect_comments(&state, &index).filtered(Some("resolved"));
        assert_eq!((f.count_open, f.count_resolved, f.open.len()), (0, 1, 0));
        let f = collect_comments(&state, &index).filtered(Some("all"));
        assert_eq!((f.count_open, f.count_resolved), (2, 1));
        let f = collect_comments(&state, &index).filtered(Some("bogus"));
        assert_eq!((f.count_open, f.count_resolved), (2, 1));
    }

    #[test]
    fn export_places_comments_section_before_progress_and_notes() {
        let index = fixture_index();
        let state = json!({
            "comments": [
                {"id": "c-open", "assetKey": "a1-homes/stable", "state": "intact", "variant": "lod0", "clip": "alpha", "text": "Wall clips\nsecond line", "status": "open", "created_at": 1_798_467_599_000u64},
                {"id": "c-res", "assetKey": "f2-world-b/well", "text": "Fixed", "status": "resolved", "created_at": 1_798_467_500_000u64}
            ],
            "status": {"a1-homes/stable": "needs_fix"},
            "notes": {"a1-homes/stable": "Check roof"}
        });
        let md = export_markdown(&index, &state);
        let comments_pos = md.find("## Comments").expect("comments heading");
        let progress_pos = md.find("## Progress").expect("progress heading");
        let buildings_pos = md.find("## Buildings").expect("buildings heading");
        assert!(comments_pos < progress_pos && progress_pos < buildings_pos, "section order");
        let open_pos = md.find("### Open comments (1)").expect("open heading");
        let resolved_pos = md.find("### Resolved comments (1)").expect("resolved heading");
        assert!(comments_pos < open_pos && open_pos < resolved_pos, "open before resolved");
        assert!(md.contains("#### Comment `c-open` — Timber-framed stable (`a1-homes/stable`)"));
        assert!(md.contains("- Context: state `intact`, variant `lod0`, clip `alpha`"));
        assert!(md.contains("- Created: 1798467599000"));
        assert!(md.contains("- Status: open"));
        assert!(md.contains("- ID: `c-open`"));
        assert!(md.contains("  > Wall clips"));
        assert!(md.contains("  > second line"));
        assert!(md.contains("#### Comment `c-res` — Well (`f2-world-b/well`)"));
        assert!(md.contains("- Status: resolved"));
        assert!(md.contains("- ID: `c-res`"));
        // Following sections still work.
        assert!(md.contains("- Status: needs_fix"));
        assert!(md.contains("  > Check roof"));
        // Open comment text appears before resolved comment text.
        assert!(md.find("c-open").unwrap() < md.find("c-res").unwrap());
        // Placeholder when no comments / corrupt comments.
        for s in [json!({}), json!({"comments": "corrupt"}), json!({"comments": []})] {
            let md2 = export_markdown(&index, &s);
            assert!(md2.contains("## Comments\n\n_No review comments saved yet._"));
            assert!(md2.find("## Comments").unwrap() < md2.find("## Progress").unwrap());
        }
        // Empty open group but resolved present.
        let md3 = export_markdown(&index, &json!({"comments": [{"id": "r", "assetKey": "f2-world-b/well", "text": "Done", "status": "resolved"}]}));
        assert!(md3.contains("### Open comments (0)\n\n_None._"));
        assert!(md3.contains("### Resolved comments (1)"));
    }
}
