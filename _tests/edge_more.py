# 邊界二～四：儲存空間滿、Safari（WebKit）主要流程、純鍵盤操作
import os
import sys

from playwright.sync_api import sync_playwright

B = os.environ.get("LIXUE_BASE", "http://127.0.0.1:8785").rstrip("/")
out = []
def ok(k, v, note=""): out.append((k, bool(v), note))

def draw(pg, sel):
    c = pg.locator(sel).last; c.scroll_into_view_if_needed(); pg.wait_for_timeout(150)
    bb = c.bounding_box()
    pg.mouse.move(bb["x"] + 20, bb["y"] + bb["height"] / 2); pg.mouse.down()
    for k in range(1, 14):
        pg.mouse.move(bb["x"] + 20 + k * 16, bb["y"] + bb["height"] / 2 + (14 if k % 2 else -14), steps=3)
    pg.mouse.up()

with sync_playwright() as p:
    # ---------- 二、儲存空間滿 ----------
    br = p.chromium.launch(); errs = []
    pg = br.new_page(viewport={"width": 390, "height": 844}); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(B + "/"); pg.evaluate("localStorage.clear(); sessionStorage.setItem('lx-student','s01'); localStorage.setItem('lx-tour-s01','1')"); pg.reload()
    pg.goto(B + "/#/item/p3-eval"); pg.wait_for_timeout(600)
    pg.evaluate("""() => { const orig = Storage.prototype.setItem; window.__orig = orig;
        Storage.prototype.setItem = function (k, v) { if (k === LX.STORAGE_KEY) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); }; }""")
    ta = pg.locator("textarea").first; ta.click(); ta.type("儲存空間測試文字", delay=20); pg.wait_for_timeout(1500)
    body = pg.inner_text("body")
    ok("空間滿：畫面有存檔失敗警告", any(w in body for w in ["失敗", "無法儲存", "沒有存", "未能儲存", "空間"]), "")
    ok("空間滿：頁面沒有壞（無例外）", not errs, str(errs[:2]))
    ok("空間滿：記憶體中的內容仍在", "儲存空間測試文字" in pg.evaluate("JSON.stringify(LX.item('p3-eval').data)"))
    br.close()

    # ---------- 三、Safari（WebKit）主要流程 ----------
    wb = p.webkit.launch(); werrs = []
    ctx = wb.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True, accept_downloads=True)
    pg = ctx.new_page(); pg.on("pageerror", lambda e: werrs.append(str(e))); pg.on("console", lambda m: m.type == "error" and werrs.append(m.text))
    pg.goto(B + "/"); pg.evaluate("localStorage.clear(); sessionStorage.clear()"); pg.reload(); pg.wait_for_timeout(600)
    ok("WebKit：登入頁", "以東海大學帳號登入" in pg.inner_text("body"))
    pg.get_by_text("陳映潔", exact=False).first.click(); pg.wait_for_timeout(800)
    if pg.locator("dialog[open]").count():   # 首次導覽
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    ok("WebKit：首頁下一步卡", "下一步" in pg.inner_text("#app"))
    for r in ["#/", "#/activities", "#/activity/a2", "#/money", "#/item/p1-log", "#/notices", "#/help"]:
        pg.goto(B + "/" + r); pg.wait_for_timeout(500)
        ov = pg.evaluate("document.documentElement.scrollWidth-innerWidth")
        if ov > 0: ok("WebKit 溢出 " + r, False, f"{ov}px")
    pg.evaluate("sessionStorage.setItem('lx-student','s03')"); pg.goto(B + "/#/item/p6-log"); pg.reload(); pg.wait_for_timeout(700)
    pg.get_by_role("button", name="當面簽名").first.click(); pg.wait_for_timeout(500)
    draw(pg, "dialog[open] canvas.sign-pad")
    pg.locator("dialog[open] [data-act='sign-submit']").first.click(); pg.wait_for_timeout(600)
    ok("WebKit：當面簽名成功", pg.evaluate("LX.signStatus(LX.item('p6-log'))") == "valid")
    tok = pg.evaluate("LX.clearSign('p6-log'), LX.createSignLink('p6-log')")
    sg = ctx.new_page(); sg.on("pageerror", lambda e: werrs.append("sign " + str(e)))
    sg.goto(B + "/sign.html#t=" + tok); sg.wait_for_timeout(700)
    draw(sg, "canvas.sign-pad"); sg.locator("[data-act='sign-submit']").first.click(); sg.wait_for_timeout(600)
    ok("WebKit：簽名連結頁簽名成功", "已完成簽名" in sg.inner_text("body"))
    pg.evaluate("sessionStorage.setItem('lx-student','s01')"); pg.goto(B + "/#/activity/a3"); pg.reload(); pg.wait_for_timeout(600)
    cal = pg.locator("button:has-text('行事曆'), a:has-text('行事曆')")
    try:
        with pg.expect_download(timeout=5000) as dl: cal.first.click()
        ok("WebKit：行事曆下載", dl.value.suggested_filename.endswith(".ics"))
    except Exception as e:
        ok("WebKit：行事曆下載", False, str(e)[:80])
    ok("WebKit：零錯誤", not werrs, str(werrs[:3]))
    t = ctx.new_page(); t.on("pageerror", lambda e: werrs.append("T " + str(e)))
    t.goto(B + "/teacher/"); t.evaluate("sessionStorage.setItem('lx-teacher','office')"); t.goto(B + "/teacher/#/payouts"); t.wait_for_timeout(700)
    ok("WebKit：後台撥款頁可用、無溢出", "撥款批次" in t.inner_text("#app") and t.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0)
    pg.evaluate("localStorage.clear()"); wb.close()

    # ---------- 四、純鍵盤 ----------
    br = p.chromium.launch(); kerrs = []
    pg = br.new_page(viewport={"width": 1280, "height": 860}); pg.on("pageerror", lambda e: kerrs.append(str(e)))
    pg.goto(B + "/"); pg.evaluate("localStorage.clear(); sessionStorage.clear(); localStorage.setItem('lx-tour-s01','1')"); pg.reload(); pg.wait_for_timeout(500)
    reached = False
    for i in range(12):
        pg.keyboard.press("Tab")
        if "陳映潔" in (pg.evaluate("document.activeElement && document.activeElement.textContent") or ""):
            reached = True; break
    ok("鍵盤：Tab 能到學生身分按鈕", reached, f"按了 {i+1} 次")
    if reached:
        pg.keyboard.press("Enter"); pg.wait_for_timeout(700)
        ok("鍵盤：Enter 登入", pg.evaluate("sessionStorage.getItem('lx-student')") == "s01")
    vis = pg.evaluate("""() => { const b = document.querySelector('a,button'); b.focus(); const s = getComputedStyle(b);
        return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; }""")
    ok("鍵盤：焦點外框可見", vis)
    pg.goto(B + "/#/item/p1-log"); pg.wait_for_timeout(600)
    found = False
    for i in range(40):
        pg.keyboard.press("Tab")
        txt = pg.evaluate("document.activeElement && document.activeElement.textContent || ''")
        if "新增" in txt and "紀錄" in txt or txt.strip() == "新增一筆":
            found = True; break
    ok("鍵盤：Tab 能到新增紀錄按鈕", found, f"按了 {i+1} 次")
    if found:
        pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
        ok("鍵盤：Enter 開啟新增面板", pg.locator("dialog[open]").count() == 1)
        ok("鍵盤：面板開啟後焦點在面板內", pg.evaluate("!!(document.activeElement && document.activeElement.closest('dialog[open]'))"))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        ok("鍵盤：Esc 關閉面板", pg.locator("dialog[open]").count() == 0)
    ok("鍵盤：零錯誤", not kerrs, str(kerrs[:2]))
    pg.evaluate("localStorage.clear()"); br.close()

for k, v, n in out:
    print("OK " if v else "NG ", k, n)
sys.exit(1 if any(not v for _, v, _ in out) else 0)
