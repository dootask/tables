///|
fn json_get_obj(j : Json, key : String) -> Map[String, Json] {
  match j {
    Object(m) =>
      match m.get(key) {
        Some(Object(inner)) => inner
        _ => abort("expected object at key: " + key)
      }
    _ => abort("expected JSON object")
  }
}

///|
fn json_get_arr(j : Json, key : String) -> Array[Json] {
  match j {
    Object(m) =>
      match m.get(key) {
        Some(Array(arr)) => arr
        _ => abort("expected array at key: " + key)
      }
    _ => abort("expected JSON object")
  }
}

///|
fn json_get_str(m : Map[String, Json], key : String) -> String {
  match m.get(key) {
    Some(String(s)) => s
    _ => abort("expected string at key: " + key)
  }
}

///|
fn json_get_num(m : Map[String, Json], key : String) -> Double {
  match m.get(key) {
    Some(Number(n, ..)) => n
    _ => abort("expected number at key: " + key)
  }
}

///|
fn json_get_bool(m : Map[String, Json], key : String) -> Bool {
  match m.get(key) {
    Some(True) => true
    Some(False) => false
    _ => abort("expected bool at key: " + key)
  }
}

///|
fn bearer_headers(token : String) -> Map[@http.CaseInsensitiveString, String] {
  let h : Map[@http.CaseInsensitiveString, String] = Map([])
  h[@http.CaseInsensitiveString("Authorization")] = "Bearer \{token}"
  h
}

///|
fn json_bearer_headers(
  token : String,
) -> Map[@http.CaseInsensitiveString, String] {
  let h = bearer_headers(token)
  h[@http.CaseInsensitiveString("Content-Type")] = "application/json"
  h
}

///|
fn make_formula_cfg(
  expr : String,
  format : String,
  precision~ : Int = 2,
  currency? : String,
) -> Json {
  let obj : Map[String, Json] = Map([])
  obj["expression"] = Json::string(expr)
  obj["format"] = Json::string(format)
  obj["precision"] = Json::number(precision.to_double())
  if currency is Some(c) {
    obj["currency"] = Json::string(c)
  }
  Json::object(obj)
}

///|
test "base64 decode, url decode, admin id parsing, and path safety" {
  // Base64 standard & padded
  let b1 = @tables_server.decode_base64("SGVsbG8sIE1vb25CaXQh").unwrap()
  assert_eq(@utf8.decode(b1), "Hello, MoonBit!")
  let b2 = @tables_server.decode_base64("YQ==").unwrap()
  assert_eq(@utf8.decode(b2), "a")
  let b3 = @tables_server.decode_base64("YWI=").unwrap()
  assert_eq(@utf8.decode(b3), "ab")
  assert_true(@tables_server.decode_base64("%%%invalid%%%") is None)

  // URL decode + split_path_query
  let (path, q) = @tables_server.split_path_query(
    "/api/tables/tbl_1/events?token=abc%20123&k=v",
  )
  assert_eq(path, "/api/tables/tbl_1/events")
  assert_eq(q.get("token"), Some("abc 123"))
  assert_eq(q.get("k"), Some("v"))

  // Admin IDs
  assert_eq(@tables_server.parse_admin_ids("1, 42, bad, 99"), [1, 42, 99])
  assert_eq(@tables_server.parse_admin_ids(""), [])

  // Path traversal protection
  assert_true(@tables_server.is_safe_relative_path("/assets/index.js"))
  assert_true(@tables_server.is_safe_relative_path("/workbook/wb_123"))
  assert_false(@tables_server.is_safe_relative_path("/../etc/passwd"))
  assert_false(@tables_server.is_safe_relative_path("/assets/%2e%2e/secret"))
  assert_false(@tables_server.is_safe_relative_path("/foo\\bar"))
}

///|
async test "sqlite WAL migrations, auto-seeding, and skip_seed flag" {
  let tmp = @fs.tmpdir(prefix="tables_seed_")
  defer @fs.rmdir(tmp, recursive=true, allow_missing=true)

  // 1. Auto-seed enabled (default)
  let db1 = "\{tmp}/seeded.db"
  let store1 = @tables_server.Store::open(db1)
  defer store1.close()
  assert_eq(store1.journal_mode().to_lower(), "wal")
  @tables_server.seed_initial_workbooks(store1, false)
  let wbs = store1.list_workbooks()
  assert_eq(wbs.length(), 2)
  assert_eq(wbs[0].name, "采购与供应链台账")
  assert_eq(wbs[1].name, "轻量进销存管理")
  assert_eq(wbs[0].tables.length(), 1)
  assert_eq(wbs[0].tables[0].name, "采购申请明细")
  assert_eq(wbs[0].tables[0].record_count, 6)
  assert_eq(wbs[1].tables[0].name, "库存明细")
  assert_eq(wbs[1].tables[0].record_count, 6)

  // Idempotent re-seed does not duplicate workbooks
  @tables_server.seed_initial_workbooks(store1, false)
  assert_eq(store1.count_workbooks(), 2)

  // Verify live formula values on seeded procurement table
  let proc_tid = wbs[0].tables[0].id
  let proc_fields = store1.list_fields(proc_tid)
  let proc_records = store1.list_records(proc_tid, proc_fields)
  let mut total_fid = ""
  let mut status_fid = ""
  for f in proc_fields {
    if f.name == "含税总价" {
      total_fid = f.id
    } else if f.name == "预算状态" {
      status_fid = f.id
    }
  }
  assert_true(total_fid != "")
  assert_true(status_fid != "")
  // Row 0: 14999 * 4 * (1 - 0.05) * 1.13 = 64405.71
  let r0_total = match proc_records[0].computed.get(total_fid) {
    Some(Object(m)) => m
    _ => abort("missing computed total")
  }
  assert_eq(json_get_bool(r0_total, "ok"), true)
  assert_eq(json_get_num(r0_total, "value"), 64405.71)
  let r0_status = match proc_records[0].computed.get(status_fid) {
    Some(Object(m)) => m
    _ => abort("missing computed status")
  }
  assert_eq(json_get_bool(r0_status, "ok"), true)
  assert_eq(json_get_str(r0_status, "value"), "需总监审批")

  // Verify live formula values on seeded inventory table
  let inv_tid = wbs[1].tables[0].id
  let inv_fields = store1.list_fields(inv_tid)
  let inv_records = store1.list_records(inv_tid, inv_fields)
  let mut stock_fid = ""
  let mut alert_fid = ""
  for f in inv_fields {
    if f.name == "当前库存" {
      stock_fid = f.id
    } else if f.name == "库存预警" {
      alert_fid = f.id
    }
  }
  // Row 0: 180 + 120 - 95 = 205 >= 80 -> 库存健康
  // Row 1: 90 + 40 - 102 = 28 < 50 -> 低于安全库存
  // Row 2: 45 + 0 - 45 = 0 <= 0 -> 缺货停售
  let get_val = (rec : @tables_server.RecordItem, fid : String) => match
    rec.computed.get(fid) {
    Some(Object(m)) => m
    _ => abort("missing computed")
  }
  assert_eq(json_get_num(get_val(inv_records[0], stock_fid), "value"), 205.0)
  assert_eq(json_get_str(get_val(inv_records[0], alert_fid), "value"), "库存健康")
  assert_eq(json_get_num(get_val(inv_records[1], stock_fid), "value"), 28.0)
  assert_eq(json_get_str(get_val(inv_records[1], alert_fid), "value"), "低于安全库存")
  assert_eq(json_get_num(get_val(inv_records[2], stock_fid), "value"), 0.0)
  assert_eq(json_get_str(get_val(inv_records[2], alert_fid), "value"), "缺货停售")

  // 2. Skip-seed keeps database empty
  let db2 = "\{tmp}/empty.db"
  let store2 = @tables_server.Store::open(db2)
  defer store2.close()
  @tables_server.seed_initial_workbooks(store2, true)
  assert_eq(store2.count_workbooks(), 0)
}

///|
async test "all 5 built-in templates instantiate cleanly with zero formula errors" {
  let tmp = @fs.tmpdir(prefix="tables_tpl_")
  defer @fs.rmdir(tmp, recursive=true, allow_missing=true)
  let store = @tables_server.Store::open("\{tmp}/tpl.db")
  defer store.close()

  let metas = @tables_server.list_templates()
  assert_eq(metas.length(), 5)
  let expected_ids = [
    "procurement", "inventory", "content_calendar", "feature_tracker", "event_budget",
  ]
  for i, eid in expected_ids {
    assert_eq(metas[i].id, eid)
    let wb = @tables_server.create_workbook_with_template(
      store,
      "",
      "",
      "",
      template_id=eid,
      user_id=7,
    )
    assert_eq(wb.tables.length(), 1)
    let tid = wb.tables[0].id
    let fields = store.list_fields(tid)
    let records = store.list_records(tid, fields)
    assert_eq(fields.length(), metas[i].field_count)
    assert_eq(records.length(), metas[i].sample_rows)
    // Every formula field in every sample row must evaluate cleanly with ok == true
    for rec in records {
      for f in fields {
        if f.field_type == "formula" {
          match rec.computed.get(f.id) {
            Some(Object(m)) => assert_eq(json_get_bool(m, "ok"), true)
            _ => abort("missing formula computed value for " + f.name)
          }
        }
      }
    }
  }
}

///|
async test "store CRUD, optimistic locking 409, cascading formulas, and cycle rejection" {
  let tmp = @fs.tmpdir(prefix="tables_crud_")
  defer @fs.rmdir(tmp, recursive=true, allow_missing=true)
  let store = @tables_server.Store::open("\{tmp}/crud.db")
  defer store.close()

  let wb = store.insert_workbook("测试工作簿", "table", "描述", 10)
  let tbl = store.insert_table(wb.id, "订单表")
  let f_name = store.insert_field(
    tbl.id,
    "品名",
    "text",
    Json::object(Map([])),
    is_primary=true,
  )
  let f_price = store.insert_field(
    tbl.id,
    "单价",
    "number",
    Json::object(Map([])),
  )
  let f_qty = store.insert_field(
    tbl.id,
    "数量",
    "number",
    Json::object(Map([])),
  )
  let f_sub = store.insert_field(
    tbl.id,
    "小计",
    "formula",
    make_formula_cfg("{单价} * {数量}", "number", precision=2),
  )
  let f_tax = store.insert_field(
    tbl.id,
    "含税",
    "formula",
    make_formula_cfg("ROUND({小计} * 1.13, 2)", "currency", precision=2, currency="¥"),
  )

  // Reject self-reference cycle
  let mut self_cycle_rejected = false
  try {
    let _ = store.insert_field(
      tbl.id,
      "自引用",
      "formula",
      make_formula_cfg("{自引用} + 1", "number"),
    )
  } catch {
    BadRequest("CIRCULAR_REF", _) => self_cycle_rejected = true
    _ => ()
  }
  assert_true(self_cycle_rejected)

  // Reject indirect cycle via update_field: 小计 -> 含税 -> 小计
  let mut indirect_cycle_rejected = false
  try {
    let _ = store.update_field(
      f_sub.id,
      config=make_formula_cfg("{含税} + 10", "number"),
    )
  } catch {
    BadRequest("CIRCULAR_REF", _) => indirect_cycle_rejected = true
    _ => ()
  }
  assert_true(indirect_cycle_rejected)

  // Reject unknown field reference
  let mut unknown_rejected = false
  try {
    let _ = store.insert_field(
      tbl.id,
      "坏公式",
      "formula",
      make_formula_cfg("{不存在的列} * 2", "number"),
    )
  } catch {
    BadRequest("UNKNOWN_FIELD", _) => unknown_rejected = true
    _ => ()
  }
  assert_true(unknown_rejected)

  // Create record and verify chained formula cascade (单价*数量 -> 小计 -> 含税)
  let cells : Map[String, Json] = Map([])
  cells[f_name.id] = Json::string("服务器")
  cells[f_price.id] = Json::number(1000.0)
  cells[f_qty.id] = Json::number(3.0)
  let rec1 = store.insert_record(tbl.id, cells, 10)
  assert_eq(rec1.version, 1)
  match rec1.computed.get(f_sub.id) {
    Some(Object(m)) => assert_eq(json_get_num(m, "value"), 3000.0)
    _ => abort("missing sub")
  }
  match rec1.computed.get(f_tax.id) {
    Some(Object(m)) => assert_eq(json_get_num(m, "value"), 3390.0)
    _ => abort("missing tax")
  }

  // Optimistic lock success (version 1 -> 2)
  let patch1 : Map[String, Json] = Map([])
  patch1[f_qty.id] = Json::number(5.0)
  let rec2 = store.update_record(rec1.id, patch1, 11, expected_version=1)
  assert_eq(rec2.version, 2)
  match rec2.computed.get(f_tax.id) {
    Some(Object(m)) => assert_eq(json_get_num(m, "value"), 5650.0)
    _ => abort("missing updated tax")
  }

  // Optimistic lock conflict with stale version 1 -> Conflict("VERSION_CONFLICT", ..., Some(latest))
  let mut conflict_ok = false
  try {
    let _ = store.update_record(rec1.id, patch1, 12, expected_version=1)
  } catch {
    Conflict("VERSION_CONFLICT", _, Some(Object(latest))) =>
      conflict_ok = json_get_num(latest, "version") == 2.0
    _ => ()
  }
  assert_true(conflict_ok)

  // Field reorder
  let reordered = store.reorder_fields(
    tbl.id,
    [f_tax.id, f_sub.id, f_qty.id, f_price.id, f_name.id],
  )
  assert_eq(reordered[0].id, f_tax.id)
  assert_eq(reordered[4].id, f_name.id)

  // Cascade delete workbook removes table, fields, records
  store.delete_workbook(wb.id)
  assert_true(store.get_table(tbl.id) is None)
  assert_true(store.get_record(rec1.id) is None)
}

///|
async test "full HTTP loopback: auth, CRUD, formulas, exports, DooTask proxy, SSE, and static files" {
  let tmp = @fs.tmpdir(prefix="tables_http_")
  defer @fs.rmdir(tmp, recursive=true, allow_missing=true)

  // Prepare static directory with index.html + sample assets
  let static_dir = "\{tmp}/public"
  @fs.mkdir("\{static_dir}/assets", permission=0o755, recursive=true, allow_exist=true)
  @fs.write_file(
    "\{static_dir}/index.html",
    "<!doctype html><div id='root'>Tables SPA</div>",
    create_mode=@fs.CreateOrTruncate,
  )
  @fs.write_file(
    "\{static_dir}/assets/app.js",
    "console.log('tables');",
    create_mode=@fs.CreateOrTruncate,
  )
  @fs.write_file(
    "\{static_dir}/assets/engine.wasm",
    b"\x00asm\x01\x00\x00\x00",
    create_mode=@fs.CreateOrTruncate,
  )

  @async.with_task_group(group => {
    // 1. Mock DooTask upstream server
    let mock_dt = @http.Server(@socket.Addr::parse("127.0.0.1:0"))
    let dt_port = mock_dt.addr.port()
    let mut user_info_calls = 0
    let sent_dialog_msgs : Array[String] = []

    group.spawn_bg(no_wait=true, () => {
      defer mock_dt.close()
      mock_dt.run_forever((req, body_reader, conn) => {
        let req_body = body_reader.read_all().text()
        let auth_hdr = req.headers
          .get(@http.CaseInsensitiveString("Authorization"))
          .unwrap_or("")
        let headers : Map[@http.CaseInsensitiveString, String] = Map([])
        headers[@http.CaseInsensitiveString("Content-Type")] = "application/json"
        if req.path == "/api/users/info" {
          user_info_calls += 1
          if auth_hdr == "Bearer dta_valid_token" {
            conn.send_response(200, "OK", extra_headers=headers)
            conn.write(
              "{\"ret\":1,\"msg\":\"success\",\"data\":{\"userid\":42,\"nickname\":\"张三\",\"email\":\"zs@dootask.com\",\"userimg\":\"http://nginx/uploads/zs.png\",\"identity\":[\"admin\"],\"department\":[1],\"profession\":\"PM\",\"bot\":0,\"department_name\":\"产品\"}}",
            )
          } else {
            conn.send_response(200, "OK", extra_headers=headers)
            conn.write("{\"ret\":-1,\"msg\":\"invalid token\",\"data\":null}")
          }
        } else if req.path.has_prefix("/api/dialog/lists") {
          conn.send_response(200, "OK", extra_headers=headers)
          conn.write(
            "{\"ret\":1,\"msg\":\"success\",\"data\":{\"total\":1,\"data\":[{\"id\":88,\"name\":\"采购协同群\"}]}}",
          )
        } else if req.path == "/api/dialog/msg/sendtext" {
          sent_dialog_msgs.push(req_body)
          conn.send_response(200, "OK", extra_headers=headers)
          conn.write(
            "{\"ret\":1,\"msg\":\"success\",\"data\":{\"id\":9001,\"ok\":true}}",
          )
        } else {
          conn.send_response(404, "Not Found")
        }
        conn.end_response()
      })
    })

    // 2. Real DooTask Tables server
    let app = @tables_server.AppState::init({
      db_path: "\{tmp}/tables.db",
      static_dir,
      dootask_server: "http://127.0.0.1:\{dt_port}",
      admin_user_ids: [],
      skip_seed: false,
      dev_bypass_auth: false,
    })
    let srv = @http.Server(@socket.Addr::parse("127.0.0.1:0"))
    let port = srv.addr.port()
    let base = "http://127.0.0.1:\{port}"

    group.spawn_bg(no_wait=true, () => {
      defer app.close()
      defer srv.close()
      app.serve(srv)
    })

    // A. Public health endpoint
    let (h_resp, h_body) = @http.get("\{base}/api/health")
    assert_eq(h_resp.code, 200)
    let h_json = @json.parse(h_body.text())
    assert_eq(json_get_str(json_get_obj(h_json, "data"), "engine"), "moonbit-native")

    // B. Auth required -> 401 when missing or invalid
    let (u_resp, _) = @http.get("\{base}/api/ping")
    assert_eq(u_resp.code, 401)
    let (bad_resp, _) = @http.get(
      "\{base}/api/ping",
      headers=bearer_headers("dta_bad"),
    )
    assert_eq(bad_resp.code, 401)

    // C. Valid Bearer token -> /api/ping + 60s auth cache hit
    let hdr = bearer_headers("dta_valid_token")
    let jhdr = json_bearer_headers("dta_valid_token")
    let (p_resp, p_body) = @http.get("\{base}/api/ping", headers=hdr)
    assert_eq(p_resp.code, 200)
    let p_data = json_get_obj(@json.parse(p_body.text()), "data")
    assert_eq(json_get_num(p_data, "formula_functions"), 50.0)
    let p_user = match p_data.get("user") {
      Some(Object(u)) => u
      _ => abort("missing user")
    }
    assert_eq(json_get_num(p_user, "userid"), 42.0)
    assert_eq(json_get_str(p_user, "userimg"), "/uploads/zs.png")
    assert_eq(json_get_bool(p_user, "is_admin"), true)

    // Second authenticated request hits cache (user_info_calls stays 2: 1 failed + 1 valid)
    let (t_resp, t_body) = @http.get("\{base}/api/templates", headers=hdr)
    assert_eq(t_resp.code, 200)
    assert_eq(json_get_arr(@json.parse(t_body.text()), "data").length(), 5)
    assert_eq(user_info_calls, 2)

    // D. List seeded workbooks & create new workbook + bulk imported table
    let (w_resp, w_body) = @http.get("\{base}/api/workbooks", headers=hdr)
    assert_eq(w_resp.code, 200)
    let wbs = json_get_arr(@json.parse(w_body.text()), "data")
    assert_eq(wbs.length(), 2)

    let (cw_resp, cw_body) = @http.post(
      "\{base}/api/workbooks",
      "{\"name\":\"导入测试簿\",\"icon\":\"sheet\"}",
      headers=jhdr,
    )
    assert_eq(cw_resp.code, 201)
    let wb_id = json_get_str(json_get_obj(@json.parse(cw_body.text()), "data"), "id")

    // Bulk import table from parsed Excel/CSV payload
    let import_payload =
      #|{"name":"Excel导入表","fields":[{"key":"c0","name":"产品","type":"text"},{"key":"c1","name":"单价","type":"number"},{"key":"c2","name":"数量","type":"number"},{"key":"c3","name":"总价","type":"formula","config":{"expression":"{单价} * {数量}","format":"currency","currency":"¥"}}],"records":[{"cells":{"c0":"显卡","c1":4999,"c2":2}},{"产品":"内存","单价":699,"数量":4}]}
    let (ct_resp, ct_body) = @http.post(
      "\{base}/api/workbooks/\{wb_id}/tables",
      import_payload,
      headers=jhdr,
    )
    assert_eq(ct_resp.code, 201)
    let ct_data = json_get_obj(@json.parse(ct_body.text()), "data")
    let tbl_id = match ct_data.get("table") {
      Some(Object(tm)) => json_get_str(tm, "id")
      _ => abort("missing table")
    }
    let imported_fields = match ct_data.get("fields") {
      Some(Array(fs)) => fs
      _ => abort("missing fields")
    }
    let imported_recs = match ct_data.get("records") {
      Some(Array(rs)) => rs
      _ => abort("missing records")
    }
    assert_eq(imported_fields.length(), 4)
    assert_eq(imported_recs.length(), 2)

    // Find formula field id and verify imported row computed values
    let total_fld_id = match imported_fields[3] {
      Object(fm) => json_get_str(fm, "id")
      _ => abort("missing field")
    }
    let rec0_id = match imported_recs[0] {
      Object(rm) => {
        let comp = match rm.get("computed") {
          Some(Object(c)) => c
          _ => abort("missing computed")
        }
        let val_obj = match comp.get(total_fld_id) {
          Some(Object(v)) => v
          _ => abort("missing total computed")
        }
        assert_eq(json_get_num(val_obj, "value"), 9998.0)
        json_get_str(rm, "id")
      }
      _ => abort("missing rec0")
    }

    // E. Formula validation & functions endpoints + 400 on cycle via HTTP
    let (fv_resp, fv_body) = @http.post(
      "\{base}/api/formulas/validate",
      "{\"expression\":\"{单价} * {数量}\",\"fields\":[\"单价\",\"数量\"]}",
      headers=jhdr,
    )
    assert_eq(fv_resp.code, 200)
    assert_eq(
      json_get_bool(json_get_obj(@json.parse(fv_body.text()), "data"), "valid"),
      true,
    )

    let (ff_resp, ff_body) = @http.get("\{base}/api/formulas/functions", headers=hdr)
    assert_eq(ff_resp.code, 200)
    assert_eq(json_get_arr(@json.parse(ff_body.text()), "data").length(), 50)

    let (cyc_resp, _) = @http.post(
      "\{base}/api/tables/\{tbl_id}/fields",
      "{\"name\":\"循环列\",\"type\":\"formula\",\"config\":{\"expression\":\"{循环列} + 1\"}}",
      headers=jhdr,
    )
    assert_eq(cyc_resp.code, 400)

    // F. PATCH record with optimistic lock 409 conflict
    let (ok_patch, _) = @http.request(
      "\{base}/api/records/\{rec0_id}",
      @http.Patch,
      jhdr,
      "{\"cells\":{},\"version\":1}",
    )
    assert_eq(ok_patch.code, 200)
    let (conflict_patch, conflict_body) = @http.request(
      "\{base}/api/records/\{rec0_id}",
      @http.Patch,
      jhdr,
      "{\"cells\":{},\"version\":1}",
    )
    assert_eq(conflict_patch.code, 409)
    let err_obj = json_get_obj(@json.parse(conflict_body.text()), "error")
    assert_eq(json_get_str(err_obj, "code"), "VERSION_CONFLICT")
    assert_true(err_obj.get("latest") is Some(_))

    // G. Export relay: POST base64 -> GET raw bytes -> second GET 404
    let (ex_resp, ex_body) = @http.post(
      "\{base}/api/exports",
      "{\"filename\":\"report.xlsx\",\"content_base64\":\"UEsDBBQAAAAI\",\"mime\":\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\"}",
      headers=jhdr,
    )
    assert_eq(ex_resp.code, 201)
    let ex_data = json_get_obj(@json.parse(ex_body.text()), "data")
    let ex_token = json_get_str(ex_data, "token")
    assert_eq(
      json_get_str(ex_data, "download_path"),
      "/apps/tables/api/exports/\{ex_token}",
    )

    let (dl_resp, dl_body) = @http.get("\{base}/api/exports/\{ex_token}")
    assert_eq(dl_resp.code, 200)
    assert_eq(
      dl_resp.headers.get(@http.CaseInsensitiveString("Content-Type")),
      Some("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    )
    assert_true(
      dl_resp.headers
        .get(@http.CaseInsensitiveString("Content-Disposition"))
        .unwrap_or("")
        .contains("report.xlsx"),
    )
    assert_eq(dl_body.binary(), b"PK\x03\x04\x14\x00\x00\x00\x08")

    // Still downloadable within 60s TTL (multi-client / download-manager safe), unknown token -> 404
    let (dl2_resp, _) = @http.get("\{base}/api/exports/\{ex_token}")
    assert_eq(dl2_resp.code, 200)
    let (dl_missing, _) = @http.get("\{base}/api/exports/nonexistent_tok")
    assert_eq(dl_missing.code, 404)

    // H. DooTask collaboration helpers: dialogs + share-dialog
    let (dlg_resp, dlg_body) = @http.get("\{base}/api/dootask/dialogs", headers=hdr)
    assert_eq(dlg_resp.code, 200)
    assert_true(dlg_body.text().contains("采购协同群"))

    let (sh_resp, _) = @http.post(
      "\{base}/api/tables/\{tbl_id}/share-dialog",
      "{\"dialog_id\":88,\"title\":\"采购汇总\",\"summary\":\"共 2 条记录，总计 ¥12,794\"}",
      headers=jhdr,
    )
    assert_eq(sh_resp.code, 200)
    assert_eq(sent_dialog_msgs.length(), 1)
    assert_true(sent_dialog_msgs[0].contains("采购汇总"))

    // I. Real-time SSE: issue token -> connect stream -> create record -> receive live event
    let (st_resp, st_body) = @http.post("\{base}/api/sse-token", "{}", headers=jhdr)
    assert_eq(st_resp.code, 200)
    let sse_tok = json_get_str(
      json_get_obj(@json.parse(st_body.text()), "data"),
      "token",
    )
    let (sse_resp, sse_client) = @http.get_stream(
      "\{base}/api/tables/\{tbl_id}/events?token=\{sse_tok}",
    )
    defer sse_client.close()
    assert_eq(sse_resp.code, 200)
    let first_chunk = sse_client.read_until("\n\n").unwrap_or("")
    assert_true(first_chunk.contains("event: connected"))
    assert_true(first_chunk.contains(tbl_id))

    // Trigger a record creation and verify SSE subscriber receives record.created
    let (cr_resp, _) = @http.post(
      "\{base}/api/tables/\{tbl_id}/records",
      "{\"cells\":{}}",
      headers=jhdr,
    )
    assert_eq(cr_resp.code, 201)
    let event_chunk = sse_client.read_until("\n\n").unwrap_or("")
    assert_true(event_chunk.contains("event: record.created"))

    // J. Static file server + MIME types + SPA fallback + traversal guard
    let (idx_resp, idx_body) = @http.get("\{base}/")
    assert_eq(idx_resp.code, 200)
    assert_true(idx_body.text().contains("Tables SPA"))

    let (spa_resp, spa_body) = @http.get("\{base}/workbooks/wb_999")
    assert_eq(spa_resp.code, 200)
    assert_true(spa_body.text().contains("Tables SPA"))

    let (js_resp, _) = @http.get("\{base}/assets/app.js")
    assert_eq(js_resp.code, 200)
    assert_true(
      js_resp.headers
        .get(@http.CaseInsensitiveString("Content-Type"))
        .unwrap_or("")
        .contains("javascript"),
    )

    let (wasm_resp, _) = @http.get("\{base}/assets/engine.wasm")
    assert_eq(wasm_resp.code, 200)
    assert_eq(
      wasm_resp.headers.get(@http.CaseInsensitiveString("Content-Type")),
      Some("application/wasm"),
    )

    let (miss_asset, _) = @http.get("\{base}/assets/does-not-exist.js")
    assert_eq(miss_asset.code, 404)

    let (trav_resp, _) = @http.get("\{base}/%2e%2e/etc/passwd")
    assert_eq(trav_resp.code, 400)

    // K. Additional CRUD endpoints over HTTP: batch records, batch-delete, workbook/table/field PATCH & DELETE
    let (br_resp, br_body) = @http.post(
      "\{base}/api/tables/\{tbl_id}/records/batch",
      "{\"rows\":[{\"cells\":{}},{\"cells\":{}}]}",
      headers=jhdr,
    )
    assert_eq(br_resp.code, 201)
    assert_eq(
      json_get_num(json_get_obj(@json.parse(br_body.text()), "data"), "created"),
      2.0,
    )

    let (bd_resp, bd_body) = @http.post(
      "\{base}/api/tables/\{tbl_id}/records/batch-delete",
      "{\"ids\":[\"\{rec0_id}\"]}",
      headers=jhdr,
    )
    assert_eq(bd_resp.code, 200)
    assert_eq(
      json_get_num(json_get_obj(@json.parse(bd_body.text()), "data"), "deleted"),
      1.0,
    )

    let (pw_resp, pw_body) = @http.request(
      "\{base}/api/workbooks/\{wb_id}",
      @http.Patch,
      jhdr,
      "{\"name\":\"已重命名工作簿\"}",
    )
    assert_eq(pw_resp.code, 200)
    assert_eq(
      json_get_str(json_get_obj(@json.parse(pw_body.text()), "data"), "name"),
      "已重命名工作簿",
    )

    let (pt_resp, _) = @http.request(
      "\{base}/api/tables/\{tbl_id}",
      @http.Patch,
      jhdr,
      "{\"name\":\"已重命名数据表\",\"views\":[{\"id\":\"v1\",\"type\":\"grid\",\"name\":\"主视图\"}]}",
    )
    assert_eq(pt_resp.code, 200)

    let (df_resp, _) = @http.request(
      "\{base}/api/fields/\{total_fld_id}",
      @http.Delete,
      hdr,
      "",
    )
    assert_eq(df_resp.code, 200)

    let (dt_resp, _) = @http.request(
      "\{base}/api/tables/\{tbl_id}",
      @http.Delete,
      hdr,
      "",
    )
    assert_eq(dt_resp.code, 200)

    let (dw_resp, _) = @http.request(
      "\{base}/api/workbooks/\{wb_id}",
      @http.Delete,
      hdr,
      "",
    )
    assert_eq(dw_resp.code, 200)
  })
}
