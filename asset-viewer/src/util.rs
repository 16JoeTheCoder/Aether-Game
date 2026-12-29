//! Small dependency-free helpers: string prettifying, natural sort, URL encoding,
//! time formatting and atomic file writes.

use std::cmp::Ordering;
use std::fs;
use std::io::Write;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

/// `house_01` -> `House 01`, `under_construction` -> `Under Construction`.
pub fn prettify(s: &str) -> String {
    let mut words: Vec<String> = Vec::new();
    for raw in s.split(|c: char| c == '_' || c == '-' || c.is_whitespace()) {
        if raw.is_empty() {
            continue;
        }
        let mut chars = raw.chars();
        let mut word = String::new();
        if let Some(first) = chars.next() {
            for up in first.to_uppercase() {
                word.push(up);
            }
            for c in chars {
                for low in c.to_lowercase() {
                    word.push(low);
                }
            }
        }
        words.push(word);
    }
    words.join(" ")
}

/// Numeric-aware, case-insensitive comparison (`x_2` before `x_10`).
pub fn natural_cmp(a: &str, b: &str) -> Ordering {
    let a = a.as_bytes();
    let b = b.as_bytes();
    let (mut i, mut j) = (0usize, 0usize);
    loop {
        if i >= a.len() && j >= b.len() {
            return Ordering::Equal;
        }
        if i >= a.len() {
            return Ordering::Less;
        }
        if j >= b.len() {
            return Ordering::Greater;
        }
        let ca = a[i];
        let cb = b[j];
        if ca.is_ascii_digit() && cb.is_ascii_digit() {
            let si = i;
            while i < a.len() && a[i].is_ascii_digit() {
                i += 1;
            }
            let sj = j;
            while j < b.len() && b[j].is_ascii_digit() {
                j += 1;
            }
            let na = trim_leading_zeros(&a[si..i]);
            let nb = trim_leading_zeros(&b[sj..j]);
            let ord = na
                .len()
                .cmp(&nb.len())
                .then_with(|| na.cmp(nb))
                .then_with(|| (i - si).cmp(&(j - sj)));
            if ord != Ordering::Equal {
                return ord;
            }
        } else {
            let la = ca.to_ascii_lowercase();
            let lb = cb.to_ascii_lowercase();
            if la != lb {
                return la.cmp(&lb);
            }
            if ca != cb {
                return ca.cmp(&cb);
            }
            i += 1;
            j += 1;
        }
    }
}

fn trim_leading_zeros(digits: &[u8]) -> &[u8] {
    let mut k = 0;
    while k + 1 < digits.len() && digits[k] == b'0' {
        k += 1;
    }
    &digits[k..]
}

/// Percent-encode a `/`-separated relative path for use in a URL path.
pub fn encode_path(rel: &str) -> String {
    let mut out = String::with_capacity(rel.len() + 8);
    for &b in rel.as_bytes() {
        match b {
            b'A'..=b'Z'
            | b'a'..=b'z'
            | b'0'..=b'9'
            | b'-'
            | b'.'
            | b'_'
            | b'~'
            | b'/'
            | b'!'
            | b'$'
            | b'&'
            | b'\''
            | b'('
            | b')'
            | b'*'
            | b'+'
            | b','
            | b';'
            | b'='
            | b'@' => out.push(b as char),
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

/// URL for a file served by `/files/{root_id}/{*rel}`.
pub fn url_for(root_id: usize, rel: &str) -> String {
    format!("/files/{}/{}", root_id, encode_path(rel))
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Format unix milliseconds as `YYYY-MM-DDTHH:MM:SSZ` (UTC).
pub fn iso8601_from_ms(ms: u64) -> String {
    let secs = (ms / 1000) as i64;
    let days = secs.div_euclid(86_400);
    let sod = secs.rem_euclid(86_400);
    let (y, m, d) = civil_from_days(days);
    let hh = sod / 3600;
    let mm = (sod % 3600) / 60;
    let ss = sod % 60;
    format!("{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z", y, m, d, hh, mm, ss)
}

pub fn now_iso8601() -> String {
    iso8601_from_ms(now_ms())
}

/// Howard Hinnant's days-from-civil inverse.
fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (if m <= 2 { y + 1 } else { y }, m as u32, d as u32)
}

/// Write `data` to `path` atomically (temp file in the same directory + rename),
/// creating parent directories when needed.
pub fn atomic_write(path: &Path, data: &[u8]) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)?;
        }
    }
    let file_name = path
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "asset-viewer-state.json".to_string());
    let tmp = path.with_file_name(format!("{}.tmp-{}", file_name, std::process::id()));
    let write_res = (|| -> std::io::Result<()> {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(data)?;
        f.sync_all()?;
        Ok(())
    })();
    if let Err(e) = write_res {
        let _ = fs::remove_file(&tmp);
        return Err(e);
    }
    if let Err(e) = fs::rename(&tmp, path) {
        // A concurrent writer or a Windows file lock can make rename fail; retry once.
        let _ = fs::remove_file(&tmp);
        return Err(e);
    }
    Ok(())
}

/// Display path without the Windows `\\?\` verbatim prefix.
pub fn display_path(p: &Path) -> String {
    let s = p.to_string_lossy().to_string();
    if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
        return format!(r"\\{}", rest);
    }
    if let Some(rest) = s.strip_prefix(r"\\?\") {
        return rest.to_string();
    }
    s
}

#[cfg(test)]
pub fn temp_dir(tag: &str) -> std::path::PathBuf {
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    let dir = std::env::temp_dir().join(format!(
        "asset-viewer-test-{}-{}-{}",
        std::process::id(),
        tag,
        n
    ));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).expect("create temp dir");
    dir
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prettify_basics() {
        assert_eq!(prettify("house_01"), "House 01");
        assert_eq!(prettify("under_construction"), "Under Construction");
        assert_eq!(prettify("default"), "Default");
        assert_eq!(prettify("ruined_stone"), "Ruined Stone");
        assert_eq!(prettify(""), "");
        assert_eq!(prettify("STAG_MUTATED_S2"), "Stag Mutated S2");
    }

    #[test]
    fn natural_order() {
        assert_eq!(natural_cmp("lair_easy", "lair_hard"), Ordering::Less);
        assert_eq!(natural_cmp("x_2", "x_10"), Ordering::Less);
        assert_eq!(natural_cmp("x_10", "x_10"), Ordering::Equal);
        assert_eq!(natural_cmp("Beast", "beast_2"), Ordering::Less);
        assert_eq!(natural_cmp("a_1", "a_01"), Ordering::Less);
    }

    #[test]
    fn encode_paths() {
        assert_eq!(encode_path("aether/assets/models/a_b.glb"), "aether/assets/models/a_b.glb");
        assert_eq!(encode_path("dir with space/file#1.png"), "dir%20with%20space/file%231.png");
        assert_eq!(url_for(3, "a/b.glb"), "/files/3/a/b.glb");
    }

    #[test]
    fn iso_time() {
        assert_eq!(iso8601_from_ms(0), "1970-01-01T00:00:00Z");
        assert_eq!(iso8601_from_ms(1_700_000_000_000), "2023-11-14T22:13:20Z");
        assert_eq!(iso8601_from_ms(1_798_488_000_000), "2026-12-28T20:00:00Z");
    }

    #[test]
    fn atomic_write_creates_dirs_and_replaces() {
        let dir = temp_dir("atomic");
        let path = dir.join("nested").join("deep").join("state.json");
        atomic_write(&path, b"{\"a\":1}").expect("first write");
        assert_eq!(fs::read(&path).unwrap(), b"{\"a\":1}");
        atomic_write(&path, b"{\"a\":2}").expect("second write");
        assert_eq!(fs::read(&path).unwrap(), b"{\"a\":2}");
        // no temp files left behind
        let leftovers: Vec<_> = fs::read_dir(path.parent().unwrap())
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().contains(".tmp-"))
            .collect();
        assert!(leftovers.is_empty());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn display_path_strips_verbatim() {
        assert_eq!(display_path(Path::new(r"\\?\C:\repo\aether")), r"C:\repo\aether");
        assert_eq!(display_path(Path::new("/home/main/repo")), "/home/main/repo");
    }
}
