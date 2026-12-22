# -*- coding: utf-8 -*-
"""勵學示範站驗收：兩端 × 五種寬度 × 主要路由，查 Console 錯誤、橫向溢出、點擊目標、小字；再跑一次跨分頁的送出→確認→審核流程。
用法：先開 server.py（8785），再 python _tests\\audit.py [--shots 截圖資料夾]"""
import argparse
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

import os
BASE = os.environ.get("LIXUE_BASE", "http://127.0.0.1:8785").rstrip("/")   # 測公開網址：LIXUE_BASE=https://karokeri.github.io/lixue-platform
RESOLVE = os.environ.get("LIXUE_RESOLVE", "")   # 選用：Chromium --host-resolver-rules 的值，例如 "MAP example.com 203.0.113.10"
ROOT = Path(__file__).resolve().parent.parent
WIDTHS = [(360, 780), (412, 915), (768, 1024), (1024, 768), (1280, 800)]
STUDENT = ["#/", "#/plan/p1", "#/plan/p2", "#/item/p1-log", "#/item/p2-log1112", "#/item/p3-eval", "#/item/p3-proof",
           "#/item/p4-post", "#/item/p2-app", "#/item/p1-app", "#/all", "#/apply", "#/notices", "#/notice/n7", "#/help", "#/money", "#/activities", "#/activity/a2"]
OFFICE = ["#/", "#/students", "#/student/s01", "#/review/p1-app", "#/review/p3-proof", "#/review/p2-log1112", "#/report", "#/notices", "#/deadlines", "#/payouts", "#/activities"]

MEASURE = r"""() => {
  const vw = window.innerWidth, out = {overflow: document.documentElement.scrollWidth - vw, small: [], tiny: [], wide: []};
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('dialog:not([open])'); };
  document.querySelectorAll('a[href], button, input:not([type=hidden]):not([type=file]), select, textarea, [data-act]').forEach(e => {
    if (!vis(e) || e.closest('.timeline .tl-text')) return;
    const r = e.getBoundingClientRect();
    if (e.type === 'checkbox' || e.type === 'radio') return;
    if (r.height < 36 && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline')) out.small.push((e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24) + ' ' + Math.round(r.height));
  });
  document.querySelectorAll('body *').forEach(e => {
    if (!vis(e)) return;
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (own && parseFloat(getComputedStyle(e).fontSize) < 12) out.tiny.push(e.textContent.trim().slice(0, 20));
    const r = e.getBoundingClientRect();
    if (r.right > vw + 1 && !e.closest('.table-wrap, .chips, .sidenav')) out.wide.push(e.tagName + '.' + e.className + ' ' + Math.round(r.right));
  });
  out.small = out.small.slice(0, 8); out.tiny = out.tiny.slice(0, 8); out.wide = out.wide.slice(0, 6);
  return out;
}"""


# 勵學學生在系統裡已經是「有資格的人」，畫面上不該再出現經濟身分或審查資格的字眼
LABEL_WORDS = ["經濟不利", "低收", "弱勢", "資格審查", "身分別", "家庭經濟"]
UNSAFE_JS = ["eval(", "new Function"]


def static_checks():
    bad = []
    stu = (ROOT / "index.html").read_text(encoding="utf-8") + (ROOT / "assets" / "student.js").read_text(encoding="utf-8")
    for pat in ["審核後台", "重設示範", "LX.reset"]:   # 學生端程式不該帶後台入口或重設資料的功能
        if pat in stu:
            bad.append(f"學生端出現「{pat}」")
    alljs = "".join((ROOT / "assets" / f).read_text(encoding="utf-8") for f in ["data.js", "student.js", "teacher.js", "sign.js"])
    for pat in LABEL_WORDS + UNSAFE_JS:
        if pat in alljs:
            bad.append(f"出現禁用字「{pat}」")
    pages = "".join((ROOT / f).read_text(encoding="utf-8") for f in ["sign.html", "docs/index.html"])
    bad += [f"簽名頁或文件頁出現禁用字「{pat}」" for pat in LABEL_WORDS if pat in pages]
    return bad


def run(shots=None, part="all"):
    problems = static_checks()
    with sync_playwright() as p:
        br = p.chromium.launch(args=[f"--host-resolver-rules={RESOLVE}"] if RESOLVE else [])
        for who, path, routes, key, val in [] if part == "flows" else [("學生", "/", STUDENT, "lx-student", "s01"),
                                            ("承辦", "/teacher/", OFFICE, "lx-teacher", "office")]:
            for w, h in WIDTHS:
                for scheme in ["light", "dark"] if w in (412, 1280) else ["light"]:
                    ctx = br.new_context(viewport={"width": w, "height": h}, color_scheme=scheme)
                    ctx.add_init_script(f"sessionStorage.setItem('{key}','{val}')")
                    pg = ctx.new_page()
                    errs = []
                    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                    pg.on("pageerror", lambda e: errs.append(str(e)))
                    if who == "學生":   # 簽名頁不用登入，借學生的分頁產生一條示範連結
                        pg.goto(BASE + "/")
                        sign = "sign.html#t=" + pg.evaluate("LX.createSignLink('p6-log')")
                    for r in routes + ([sign] if who == "學生" else []):
                        pg.goto(BASE + path + r)
                        pg.wait_for_timeout(250)
                        m = pg.evaluate(MEASURE)
                        tag = f"{who} {w} {scheme} {r}"
                        if m["overflow"] > 1 or m["wide"]:
                            problems.append(f"{tag} 橫向溢出 {m['overflow']}px {m['wide']}")
                        if m["small"] and w < 900:
                            problems.append(f"{tag} 點擊目標過小 {m['small']}")
                        if m["tiny"]:
                            problems.append(f"{tag} 小於 12px 的字 {m['tiny']}")
                        if shots and scheme == "light" and w in (412, 1280):
                            Path(shots).mkdir(parents=True, exist_ok=True)
                            name = re.sub(r"[^\w]+", "_", f"{who}_{w}_{r}")
                            pg.screenshot(path=str(Path(shots) / f"{name}.png"), full_page=True)
                    if errs:
                        problems.append(f"{who} {w} {scheme} Console 錯誤 {errs[:3]}")
                    ctx.close()
        if part != "screens":
            problems += e2e(br) + rules(br) + office_undo(br)
        br.close()
    return problems


def e2e(br):
    """學生修好退回的紀錄重送 → 承辦在另一分頁看到並通過；學生傳簽名連結 → 指導老師在 sign.html 手寫簽名 → 學生送出。"""
    bad = []
    ctx = br.new_context(viewport={"width": 412, "height": 915})
    stu = ctx.new_page()
    stu.goto(BASE + "/")
    stu.evaluate("localStorage.clear(); sessionStorage.setItem('lx-student','s01')")
    stu.goto(BASE + "/#/item/p2-log1112")
    stu.wait_for_timeout(300)
    # 用資料層直接修正那筆太短的紀錄（UI 的編輯面板另在截圖中人工檢查）
    stu.evaluate("""() => { const x = LX.item('p2-log1112'); const e = x.log.find(e => e.id === 'n3');
      LX.upsertLog('p2-log1112', Object.assign({}, e, {text: '熱化學單元：講解反應熱、生成熱與赫斯定律，帶學弟做課本第六章的六題計算，最後請他自己說明每一步為什麼要這樣算，並整理成錯題筆記。'})); }""")
    stu.reload(); stu.wait_for_timeout(300)
    btn = stu.locator(".actionbar .btn.primary")
    if btn.count() == 0 or btn.is_disabled():
        bad.append("E2E：修正後學生的重新送出按鈕不可按")
        return bad
    btn.click(); stu.wait_for_timeout(200)
    confirm = stu.locator("dialog[open] .btn.primary")
    if confirm.count() == 0:
        bad.append("E2E：沒有出現送出確認面板")
        return bad
    confirm.first.click(); stu.wait_for_timeout(300)
    st = stu.evaluate("LX.item('p2-log1112').state")
    if st != "submitted":
        bad.append(f"E2E：重送後狀態是 {st}，應為 submitted")
    tea = ctx.new_page()
    tea.add_init_script("sessionStorage.setItem('lx-teacher','office')")
    tea.goto(BASE + "/teacher/#/review/p2-log1112")
    tea.wait_for_timeout(400)
    ok = tea.locator(".review .btn.ok")
    if ok.count() == 0:
        bad.append("E2E：承辦審核頁沒有「通過」按鈕")
    else:
        ok.first.click(); tea.wait_for_timeout(400)
        if tea.evaluate("LX.item('p2-log1112').state") != "approved":
            bad.append("E2E：承辦按通過後狀態沒有變 approved")
        stu.wait_for_timeout(300)
        if stu.evaluate("LX.item('p2-log1112').state") != "approved":
            bad.append("E2E：學生分頁沒有同步到 approved")
    # 申請還在審核時，後續項目要說明原因並能點到申請，不能顯示「可以送出」
    pid = stu.evaluate("(() => { const a = LX.allItems().find(x => x.plan.type === 'cross' && x.plan.studentId === 's01' && x.key === 'app'); a.state = 'submitted'; LX.save(true); return a.planId; })()")
    stu.goto(BASE + f"/#/item/{pid}-log"); stu.reload(); stu.wait_for_timeout(300)
    go = stu.locator("[data-act='jump-missing'][data-mkey='app']")
    if not go.count() or "所有必填項目都已完成" in stu.inner_text("main"):
        bad.append("E2E：申請未通過時，學習紀錄頁沒有說明不能送出的原因")
    else:
        go.first.click(); stu.wait_for_timeout(300)
        if not stu.evaluate("location.hash").endswith(pid + "-app"):
            bad.append("E2E：點「申請通過後才能送出」沒有跳到申請")
    # 登入後的學生畫面不得有通往後台的連結
    stu.goto(BASE + "/#/"); stu.wait_for_timeout(300)
    if stu.evaluate("document.querySelectorAll('a[href*=\"teacher\"]').length") or "審核後台" in stu.inner_text("body"):
        bad.append("E2E：學生登入後的畫面出現後台連結")
    # 指導老師不用帳號：學生產生簽名連結 → 老師在 sign.html 手寫簽名 → 學生送出
    stu.evaluate("sessionStorage.setItem('lx-student','s03')")
    tok = stu.evaluate("LX.createSignLink('p6-log')")
    sg = ctx.new_page()
    sg.goto(BASE + "/sign.html#t=" + tok); sg.wait_for_timeout(500)
    pad = sg.locator("canvas.sign-pad")
    if pad.count() == 0:
        bad.append("E2E：簽名頁沒有簽名板 canvas.sign-pad")
    else:
        pad.first.scroll_into_view_if_needed(); sg.wait_for_timeout(200)
        bb = pad.first.bounding_box()
        sg.mouse.move(bb["x"] + 20, bb["y"] + bb["height"] / 2); sg.mouse.down()
        for k in range(1, 12):
            sg.mouse.move(bb["x"] + 20 + k * 18, bb["y"] + bb["height"] / 2 + (12 if k % 2 else -12), steps=3)
        sg.mouse.up()
        if not sg.locator("#sg-name").input_value().strip():
            sg.fill("#sg-name", "林怡君")
        sg.locator("[data-act='sign-submit']").first.click(); sg.wait_for_timeout(500)
        if sg.evaluate("LX.signStatus(LX.item('p6-log'))") != "valid":
            bad.append("E2E：老師在簽名頁簽完，項目的簽名狀態不是 valid")
        elif not stu.evaluate("LX.submit('p6-log').ok"):
            bad.append("E2E：簽完名後學生仍無法送出")
    # 簽名頁：失效的連結要顯示說明
    sg.goto(BASE + "/sign.html#t=not-a-token"); sg.reload(); sg.wait_for_timeout(400)
    if "失效" not in sg.inner_text("body"):
        bad.append("E2E：失效的簽名連結沒有說明")
    stu.evaluate("localStorage.clear()")
    ctx.close()
    return bad


RULES = """() => {
  const T = '這段紀錄寫了當天討論的題目、遇到的困難、怎麼一步一步解決，以及下次見面以前各自要先完成的練習，內容超過規定的最低字數，可以拿來測試時數的計算。';
  const bad = [], eq = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(name + '：得到 ' + JSON.stringify(got) + '，應為 ' + JSON.stringify(want)); };
  LX.reset();
  const p = LX.db.plans.find(x => x.type === 'cross' && x.studentId === 's01'), app = LX.item(p.id + '-app'), log = LX.item(p.id + '-log');
  app.state = 'submitted';
  log.state = 'draft';
  log.log = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map(d => ({ id: 'z' + d, date: '2026-11-' + String(d).padStart(2, '0'), hours: 3, text: T }));
  eq('申請還沒通過，學習紀錄不能送出', LX.submit(log.id).ok, false);
  LX.approve(app.id);
  eq('申請通過前的時數不計入整個計畫', LX.planLogStats(LX.plan(p.id)).counted, 0);
  const twice = [10, 14, 18, 22, 26].flatMap(d => [0, 1].map(k => ({ id: 'd' + d + k, date: '2026-10-' + d, start: '14:00', end: '15:00', text: T })));
  eq('同一段時間登錄兩次只算一次（5 小時不滿一單位）', LX.logStats('peer', twice, { from: '2026-10-01', to: '2026-10-31' }, '輔導者').counted, 0);
  eq('首尾相接不算重疊', LX.logStats('peer', [{ id: 'a', date: '2026-10-05', start: '14:00', end: '15:00', text: T }, { id: 'b', date: '2026-10-05', start: '15:00', end: '16:00', text: T }], { from: '2026-10-01', to: '2026-10-31' }, '輔導者').rows, {});
  eq('截止時間以台灣時間顯示', LX.fmtDate('2026-12-10T23:59', true), '12/10（四）23:59');
  eq('今天以台灣時間計算', LX.isoDay(LX.NOW), '2026-12-03');
  eq('月份要在 1 到 12', !!LX.createBatch('2026-13', LX.awards().filter(LX.payable).slice(0, 1).map(a => a.id)), false);
  LX.reset();
  return bad;
}"""


def rules(br):
    """認列規則的回歸檢查；換成其他時區的裝置，結果也要一樣。"""
    bad = []
    for tz in ("Asia/Taipei", "Asia/Tokyo", "America/New_York"):
        ctx = br.new_context(timezone_id=tz)
        pg = ctx.new_page()
        pg.goto(BASE + "/")
        bad += [f"規則（{tz}）{m}" for m in pg.evaluate(RULES)]
        ctx.close()
    return bad


def office_undo(br):
    """承辦按錯的補救：撤銷通過、恢復不認列、重新核定金額。"""
    bad = []
    ctx = br.new_context(viewport={"width": 412, "height": 915})
    pg = ctx.new_page()
    pg.goto(BASE + "/teacher/")
    pg.evaluate("sessionStorage.setItem('lx-teacher','office'); LX.reset()")
    iid = pg.evaluate("LX.awards().find(a => LX.payable(a) && LX.item(a.ref)).ref")
    pg.goto(BASE + "/teacher/#/review/" + iid); pg.reload(); pg.wait_for_timeout(400)
    pg.locator("summary", has_text="撤銷通過").click()
    pg.locator("[data-act='reopen']").click(); pg.wait_for_timeout(300)
    if pg.evaluate("id => LX.item(id).state", iid) != "approved":
        bad.append("撤銷通過：沒寫原因也能撤銷")
    pg.fill("#reopenWhy", "按錯項目"); pg.wait_for_timeout(700)
    pg.locator("[data-act='reopen']").click(); pg.wait_for_timeout(400)
    if pg.evaluate("id => [LX.item(id).state, LX.awards().some(a => a.ref === id)]", iid) != ["submitted", False]:
        bad.append("撤銷通過：項目沒有回到審核中，或勵學金沒有收回")
    paid = pg.evaluate("LX.awards().find(a => a.batchId && LX.item(a.ref)).ref")
    if pg.evaluate("id => LX.reopen(id, '測試原因').ok", paid):
        bad.append("撤銷通過：勵學金已排入批次仍可撤銷")
    rej = pg.evaluate("(() => { const a = LX.awards().find(a => a.review === 'pending'); LX.reviewCredits([a.id], 'reject', '測試原因'); return a.id; })()")
    amt = pg.evaluate("(() => { const a = LX.awards().find(a => a.amount == null); LX.setAwardAmount(a.id, 50); return a.id; })()")
    pg.goto(BASE + "/teacher/#/payouts"); pg.reload(); pg.wait_for_timeout(400)
    for act, aid, expr, name in [("revReopen", rej, "a.review === 'pending'", "恢復待確認"), ("clearAmt", amt, "a.amount == null", "重新核定")]:
        b = pg.locator(f"[data-act='{act}'][data-id='{aid}']")
        if not b.count():
            bad.append(f"{name}：撥款頁找不到按鈕")
            continue
        pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
        b.first.click(); pg.wait_for_timeout(700)
        if not pg.evaluate(f"id => LX.awards().filter(a => a.id === id).every(a => {expr})", aid):
            bad.append(f"{name}：按了沒有作用")
    m = pg.evaluate(MEASURE)
    if m["overflow"] > 1 or m["small"]:
        bad.append(f"撥款頁更正後版面有問題 {m}")
    pg.evaluate("localStorage.clear()")
    ctx.close()
    return bad


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots")
    ap.add_argument("--part", choices=["all", "screens", "flows"], default="all", help="兩段互不相依，可以同時跑")
    a = ap.parse_args()
    probs = run(a.shots, a.part)
    print(json.dumps(probs, ensure_ascii=False, indent=1) if probs else "全部通過")
    sys.exit(1 if probs else 0)
