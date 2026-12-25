///|
fn mime_for_path(path : String) -> String {
  let lower = path.to_lower()
  if lower.has_suffix(".html") || lower.has_suffix(".htm") {
    "text/html; charset=utf-8"
  } else if lower.has_suffix(".js") || lower.has_suffix(".mjs") {
    "application/javascript; charset=utf-8"
  } else if lower.has_suffix(".css") {
    "text/css; charset=utf-8"
  } else if lower.has_suffix(".wasm") {
    "application/wasm"
  } else if lower.has_suffix(".svg") {
    "image/svg+xml"
  } else if lower.has_suffix(".png") {
    "image/png"
  } else if lower.has_suffix(".jpg") || lower.has_suffix(".jpeg") {
    "image/jpeg"
  } else if lower.has_suffix(".gif") {
    "image/gif"
  } else if lower.has_suffix(".webp") {
    "image/webp"
  } else if lower.has_suffix(".ico") {
    "image/x-icon"
  } else if lower.has_suffix(".json") {
    "application/json; charset=utf-8"
  } else if lower.has_suffix(".woff2") {
    "font/woff2"
  } else if lower.has_suffix(".woff") {
    "font/woff"
  } else if lower.has_suffix(".ttf") {
    "font/ttf"
  } else if lower.has_suffix(".txt") {
    "text/plain; charset=utf-8"
  } else if lower.has_suffix(".map") {
    "application/json; charset=utf-8"
  } else {
    "application/octet-stream"
  }
}

///|
/// Check for path traversal attempts (`..`, backslash, NUL byte).
pub fn is_safe_relative_path(raw_path : String) -> Bool {
  let decoded = url_decode(raw_path)
  if decoded.contains("\\") || decoded.contains("\u{0000}") {
    return false
  }
  for seg in decoded.split("/") {
    let s = seg.to_owned()
    if s == ".." {
      return false
    }
  }
  true
}

///|
fn strip_leading_slash(s : String) -> String {
  let mut idx = 0
  while idx < s.length() && s[idx] == '/' {
    idx += 1
  }
  s[idx:].to_owned()
}

///|
fn join_static_path(root : String, rel : String) -> String {
  let mut clean_root = root
  while clean_root.length() > 1 && clean_root[clean_root.length() - 1] == '/' {
    clean_root = clean_root[:clean_root.length() - 1].to_owned()
  }
  if rel == "" {
    clean_root
  } else {
    "\{clean_root}/\{rel}"
  }
}

///|
async fn is_regular_file(path : String) -> Bool {
  let ex = @fs.exists(path) catch { _ => false }
  if !ex {
    return false
  }
  let k = @fs.kind(path) catch { _ => return false }
  k == @fs.Regular
}

///|
/// Serve a static asset from `static_dir`, or SPA fallback to `index.html`.
pub async fn serve_static(
  static_dir : String,
  pathname : String,
  is_head : Bool,
  conn : @http.ServerConnection,
) -> Unit {
  if !is_safe_relative_path(pathname) {
    let headers : Map[@http.CaseInsensitiveString, String] = Map([])
    headers[@http.CaseInsensitiveString("Content-Type")] = "text/plain; charset=utf-8"
    conn.send_response(400, "Bad Request", extra_headers=headers)
    if !is_head {
      conn.write("Invalid path")
    }
    conn.end_response()
    return
  }

  let decoded = url_decode(pathname)
  let normalized = if decoded.has_prefix("/apps/tables/") {
    decoded["/apps/tables/".length():].to_owned()
  } else if decoded == "/apps/tables" {
    ""
  } else {
    strip_leading_slash(decoded)
  }

  let candidate = if normalized == "" {
    join_static_path(static_dir, "index.html")
  } else {
    join_static_path(static_dir, normalized)
  }

  let target_path = if is_regular_file(candidate) {
    Some(candidate)
  } else if normalized.has_prefix("assets/") {
    // Missing fingerprinted asset should return 404, not index.html
    None
  } else {
    let fallback = join_static_path(static_dir, "index.html")
    if is_regular_file(fallback) {
      Some(fallback)
    } else {
      None
    }
  }

  match target_path {
    None => {
      let headers : Map[@http.CaseInsensitiveString, String] = Map([])
      headers[@http.CaseInsensitiveString("Content-Type")] = "text/plain; charset=utf-8"
      conn.send_response(404, "Not Found", extra_headers=headers)
      if !is_head {
        conn.write("Not Found")
      }
      conn.end_response()
    }
    Some(file_path) => {
      let data = @fs.read_file(file_path) catch {
        _ => {
          conn.send_response(500, "Internal Server Error")
          conn.end_response()
          return
        }
      }
      let bytes = data.binary()
      let headers : Map[@http.CaseInsensitiveString, String] = Map([])
      headers[@http.CaseInsensitiveString("Content-Type")] = mime_for_path(
        file_path,
      )
      headers[@http.CaseInsensitiveString("Content-Length")] = bytes
        .length()
        .to_string()
      if normalized.has_prefix("assets/") {
        headers[@http.CaseInsensitiveString("Cache-Control")] = "public, max-age=31536000, immutable"
      } else {
        headers[@http.CaseInsensitiveString("Cache-Control")] = "no-cache"
      }
      conn.send_response(200, "OK", extra_headers=headers)
      if !is_head {
        conn.write(bytes)
      }
      conn.end_response()
    }
  }
}
