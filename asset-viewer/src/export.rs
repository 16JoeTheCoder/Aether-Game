//! Markdown review export built from the saved state JSON + current index.
//!
//! The frontend owns the exact shape of the review state, so extraction is deliberately
//! tolerant: it recognises the common shapes (flat `{ "<key>": {...} }`, `{ "assets": {...} }`,
//! per-key maps for `notes` / `status` / `viewed` / `favorite` / `tags` / `flags`, ...) and
//! renders whatever it finds without ever panicking on unexpected JSON.

use std::collections::BTreeMap;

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
}
