# 邊界一：大量資料。把 16 位學生複製成 400 位（約 2,400 個項目），量學生端與後台的速度、溢出、錯誤
import os
import sys

from playwright.sync_api import sync_playwright

B = os.environ.get("LIXUE_BASE", "http://127.0.0.1:8785").rstrip("/")
INFLATE = r"""(n) => {
  const db = LX.db; const baseS = db.students.slice(), baseP = db.plans.slice(), baseI = db.items.slice();
  for (let k = 1; k < n; k++) {
    baseS.forEach(s => db.students.push(Object.assign({}, s, { id: s.id + '_' + k, no: 'S9' + String(k).padStart(3, '0') + s.no.slice(-4), name: s.name + k })));
    baseP.forEach(p => {
      const np = Object.assign({}, p, { id: p.id + '_' + k, studentId: p.studentId + '_' + k });
      db.plans.push(np);
      baseI.filter(i => i.planId === p.id).forEach(i => db.items.push(JSON.parse(JSON.stringify(Object.assign({}, i, { id: np.id + '-' + i.key, planId: np.id })))));
    });
  }
  LX.save(true);
  return { students: db.students.length, items: db.items.length, kb: Math.round(localStorage.getItem(LX.STORAGE_KEY).length * 2 / 1024) };
}"""
def timed(pg, h):
    return pg.evaluate("""(h) => new Promise(r => { const t0 = performance.now(); location.hash = h;
        requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now() - t0)))); })""", h)
with sync_playwright() as p:
    br = p.chromium.launch()
    errs = []
    ctx = br.new_context(viewport={"width": 390, "height": 844})
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    cdp = ctx.new_cdp_session(pg); cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    pg.goto(B + "/"); pg.evaluate("localStorage.clear(); sessionStorage.setItem('lx-student','s01'); localStorage.setItem('lx-tour-s01','1')"); pg.reload(); pg.wait_for_timeout(500)
    info = pg.evaluate(INFLATE, 25); print("資料量", info)
    pg.reload(); pg.wait_for_timeout(800)
    print("學生端（CPU 降速 4 倍）首頁重載後換頁 ms：", {h: timed(pg, h) for h in ["#/all", "#/", "#/activities", "#/money", "#/item/p2-log1112"]})
    print("學生端溢出", pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
    # 後台
    t = ctx.new_page(); t.on("pageerror", lambda e: errs.append("T " + str(e)))
    cdp2 = ctx.new_cdp_session(t); cdp2.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    t.goto(B + "/teacher/"); t.evaluate("sessionStorage.setItem('lx-teacher','office')"); t.goto(B + "/teacher/#/"); t.wait_for_timeout(1500)
    res = {h: timed(t, h) for h in ["#/students", "#/", "#/payouts", "#/report", "#/deadlines", "#/notices", "#/activities"]}
    print("後台（CPU 降速 4 倍）換頁 ms：", res)
    t.goto(B + "/teacher/#/students"); t.wait_for_timeout(800)
    inp = t.locator("#stq"); inp.click()
    tt = t.evaluate("""() => new Promise(r => { const el = document.getElementById('stq'); const t0 = performance.now();
        el.value = '陳映潔1'; el.dispatchEvent(new Event('input', {bubbles: true}));
        requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now() - t0)))); })""")
    print("名冊搜尋一次 ms：", tt, "| 結果列數", t.locator("#stTable tbody tr").count())
    t.goto(B + "/teacher/#/payouts"); t.wait_for_timeout(800)
    tt2 = t.evaluate("""() => new Promise(r => { const c = document.getElementById('payAll'); const t0 = performance.now(); c.click();
        requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now() - t0)))); })""")
    print("撥款全選 ms：", tt2, "| 勾選", t.inner_text("#paySelInfo"))
    print("後台 360 溢出：", t.evaluate("document.documentElement.scrollWidth-innerWidth"))
    t.evaluate("localStorage.clear()")
    print("錯誤：", errs[:5])
    br.close()
sys.exit(1 if errs else 0)
