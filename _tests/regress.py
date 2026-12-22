# -*- coding: utf-8 -*-
"""回歸測試：曾經出過錯、而且會影響金額、時數、簽名或學生打的字的情況。
用法：先開 server.py（8785），再 python _tests/regress.py；測別的網址用環境變數 LIXUE_BASE。"""
import os
import sys

from playwright.sync_api import sync_playwright

BASE = os.environ.get("LIXUE_BASE", "http://127.0.0.1:8785").rstrip("/")
OUT = []
FULL = "() => { Storage.prototype.setItem = () => { throw new DOMException('x', 'QuotaExceededError'); }; }"   # 模擬儲存空間滿


def ok(name, cond, note=""):
    OUT.append((name, bool(cond), note))


RULES = r"""() => {
  const R = {}, T = '這是測試用的學習內容'.repeat(6);
  const stats = id => { const x = LX.item(id); return LX.logStats(x.plan.type, x.log, x.def, x.plan.role); };
  // 撤銷申請再恢復：時數不變；撤銷後改退回重送：用新的通過日
  const before = stats('p1-log').counted;
  LX.reopen('p1-app', '按錯了'); LX.approve('p1-app', '');
  R['撤銷申請後恢復通過，時數不變'] = [before > 0 && stats('p1-log').counted === before, before];
  LX.reopen('p1-app', '內容有誤'); LX.returnItem('p1-app', 'office', '請修正學習時程的內容'); LX.submit('p1-app', ''); LX.approve('p1-app', '');
  R['撤銷後退回重送，用新的通過日'] = [LX.approvedDay(LX.item('p1-app')) === LX.isoDay(LX.NOW), ''];
  LX.reset();
  // 每週上限跨月份：10/26 那一週橫跨兩份紀錄
  const pl = LX.db.plans.find(p => p.type === 'peer' && p.role === '受輔者'), a = pl.id + '-log10', b = pl.id + '-log1112';
  const put = (id, rows) => { const x = LX.item(id); x.state = 'draft'; x.log = rows.map((r, i) => ({ id: id + i, date: r[0], start: r[1], end: r[2], text: T + i })); };
  LX.db.awards = LX.db.awards.filter(x => x.planId !== pl.id);
  put(a, [['2026-10-26', '09:00', '12:00'], ['2026-10-27', '09:00', '12:00'], ['2026-10-28', '09:00', '12:00'], ['2026-10-29', '09:00', '10:00']]);
  LX.submit(a, ''); LX.approve(a, '');
  put(b, [['2026-11-01', '09:00', '12:00'], ['2026-11-03', '09:00', '12:00'], ['2026-11-04', '09:00', '12:00'], ['2026-11-05', '09:00', '10:00']]);
  const sb = stats(b);
  R['每週上限跨兩份紀錄一起算'] = [sb.counted === 0 && sb.issues.some(m => /每週上限/.test(m)), JSON.stringify(sb.months)];
  LX.reset();
  // 時間一定往後走
  const x = LX.item('p1-log'); LX.db.clock = LX.NOW.getTime() + 3600000; LX.comment(x.id, 'student', '甲'); LX.comment(x.id, 'student', '乙');
  const t = LX.item('p1-log').thread.slice(-2); R['後發生的事時間比較晚'] = [t[0].at > '2026-12-03T11:30' && t[1].at > t[0].at, t.map(o => o.at).join(' ')];
  LX.reset();
  // 簽名只能綁定老師看過的內容
  const sid = 'p6-log', h = LX.contentHash(LX.item(sid)), img = 'data:image/png;base64,AA';
  LX.item(sid).log[0].text += '改過';
  const r1 = LX.signItem(sid, { name: '林怡君', img, seen: h }), r2 = LX.signItem(sid, { name: '林怡君', img, seen: LX.contentHash(LX.item(sid)) });
  R['內容改過就不能用舊畫面簽名'] = [!r1.ok && r1.changed && r2.ok, r1.msg];
  const e1 = LX.item(sid).log[1]; LX.removeLog(sid, e1.id); const st = LX.signStatus(LX.item(sid)); LX.restoreLog(sid, e1, 1);
  R['刪除紀錄再復原，簽名仍有效'] = [st === 'stale' && LX.signStatus(LX.item(sid)) === 'valid', st];
  R['改已被刪除的紀錄會回報失敗'] = [LX.upsertLog(sid, { id: 'nope', date: '2026-11-20', hours: 1, text: 'x' }) === null, ''];
  LX.reset();
  // 審核只能審看到的那一次送出
  const seen = LX.item('p3-proof').submittedAt; LX.withdraw('p3-proof'); LX.submit('p3-proof', '');
  R['學生重送後，舊畫面不能按通過'] = [LX.approve('p3-proof', '', seen) === false && LX.approve('p3-proof', '', LX.item('p3-proof').submittedAt) === true, ''];
  // 匯入
  const row = (amount, date) => [{ studentNo: 'S00030418', ref: 'z1', facet: '職涯輔導', title: '測試講座', amount, date: date || '2026-12-01' }];
  const U = '實習與學生成就中心', aw = () => LX.awards().find(o => /:z1$/.test(o.ref));
  LX.importCredits(U, row(6000)); LX.reviewCredits([aw().id], 'reject', '金額打錯');
  const same = LX.importCredits(U, row(6000)).added, fix = LX.importCredits(U, row(600)).added;
  R['不認列後可用正確金額重匯'] = [same === 0 && fix === 1 && aw().amount === 600 && aw().review === 'pending', ''];
  LX.reviewCredits([aw().id], 'ok'); LX.reviewCredits([aw().id], 'reopen');
  R['誤按通過的匯入可退回待確認'] = [aw().review === 'pending' && !LX.payable(aw()), ''];
  R['未來日期的活動不能匯入'] = [LX.importCredits(U, [Object.assign(row(500, '2027-01-01')[0], { ref: 'z2' })]).added === 0, ''];
  // 撥款批次
  LX.reviewCredits([aw().id], 'ok');
  const ids = LX.awards().filter(LX.payable).map(o => o.id), bt = LX.createBatch('2026-12', ids), sig = LX.checkBatch(bt.id).sig;
  LX.removeFromBatch(ids[0]);
  const s1 = LX.markBatch(bt.id, 'sent', null, { seen: sig }), s2 = LX.markBatch(bt.id, 'sent', null, { seen: LX.checkBatch(bt.id).sig });
  R['清冊核對後被改過就不能送出'] = [s1 === false && s2 === true, ''];
  const p1 = LX.markBatch(bt.id, 'paid', '2036-12-03'), p2 = LX.markBatch(bt.id, 'paid', '2026-12-03');
  R['入帳日不能是未來'] = [p1 === false && p2 === true, ''];
  R['系統算出的金額不能手動蓋掉'] = [LX.setAwardAmount(LX.awards().find(o => !o.batchId && o.amount != null && !o.manual && !/^ext/.test(o.ref))?.id || 'x', 1) === false, ''];
  LX.reset();
  // 名冊：時數與金額一致
  const bad = LX.payoutRows('peer').filter(r => r.done && r.amount !== r.counted / 10 * LX.PLAN_TYPES.peer.unitAmount[r.plan.role]);
  R['組伴名冊的時數和金額對得上'] = [bad.length === 0, bad.length + ' 列不符'];
  // 截止時間
  const n = LX.postNotice({ title: '延長', body: '延長收件的公告內文', types: ['cross'] });
  LX.extendDue('cross', 'eval', '2027-01-20T23:59', n.id); LX.clearDue('cross', 'eval');
  R['恢復原截止時撤下延長公告'] = [LX.notice(n.id) === null, ''];
  R['不能延長到已經過去的時間'] = [LX.extendDue('practice', 'app', '2026-11-01T23:59') === false && LX.extendDue('practice', 'app', 'abc') === false, ''];
  // 申請新計畫
  const no = LX.createPlan('s01', 'practice'); LX.extendDue('practice', 'app', '2026-12-20T17:00'); const p = LX.createPlan('s01', 'practice');
  R['申請截止不能新增，延長後可以，同面向不重複'] = [!no && !!p && !LX.createPlan('s01', 'practice') && LX.itemsOfPlan(p.id).length === 4, ''];
  LX.saveDraft(p.id + '-app', { topic: '新主題' });
  R['計畫主題跟著申請表'] = [LX.plan(p.id).topic === '新主題' && LX.cancelPlan(p.id) && !LX.plan(p.id) && !LX.cancelPlan('p1'), ''];
  const d = LX.item('p3-eval').data, acts = [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ name: '活動' + i, date: i === 8 ? '2027-05-01' : '2026-11-0' + i, level: 'L1' }));
  LX.saveDraft('p3-eval', { acts, reflection: T.repeat(10) });
  R['博雅清單擋未來日期'] = [LX.missing(LX.item('p3-eval')).some(m => /晚於今天/.test(m)), ''];
  LX.saveDraft('p3-eval', { acts: acts.map(o => ({ name: o.name })) });
  R['博雅進度只算填完整的'] = [LX.liberalProgress('s01').done === 0, ''];
  LX.updateNotice('n1', { title: ' ' }); const pin = LX.updateNotice('n1', { pinned: true });
  R['公告：空標題不生效、置頂不算編輯'] = [!!LX.notice('n1').title && !pin.editedAt, ''];
  LX.reset(); return R;
}"""


def page(ctx, path):
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: ok("Console 錯誤", False, str(e)))
    pg.goto(BASE + path)
    pg.wait_for_timeout(250)
    return pg


def fresh(br, who="s01", w=1280, h=800, **kw):
    ctx = br.new_context(viewport={"width": w, "height": h}, **kw)
    ctx.add_init_script("if(!location.pathname.includes('/teacher')) sessionStorage.setItem('lx-student','%s'); else sessionStorage.setItem('lx-teacher','office');"
                        "try{localStorage.setItem('lx-tour-s01','1');localStorage.setItem('lx-tour-s03','1')}catch(e){}" % who)
    return ctx


def draw(pg, sel):
    c = pg.locator(sel).last
    c.scroll_into_view_if_needed()
    pg.wait_for_timeout(150)
    b = c.bounding_box()
    pg.mouse.move(b["x"] + 20, b["y"] + b["height"] / 2)
    pg.mouse.down()
    for k in range(1, 12):
        pg.mouse.move(b["x"] + 20 + k * 16, b["y"] + b["height"] / 2 + (14 if k % 2 else -14), steps=3)
    pg.mouse.up()


def two_tabs(br):
    ctx = fresh(br)
    a, b = page(ctx, "/#/item/p1-eval"), page(ctx, "/#/item/p1-eval")
    a.click('[name="reflection"]')
    long = "這是另一個分頁寫好的心得" * 12
    b.fill('[name="reflection"]', long)
    b.wait_for_timeout(900)
    ok("沒改過的分頁自動換成最新內容", a.input_value('[name="reflection"]') == long)
    ok("換內容後游標仍在同一欄", a.evaluate("document.activeElement.name") == "reflection")
    a.keyboard.press("End")
    a.keyboard.type("Z")
    a.wait_for_timeout(900)
    ok("接著打字不會洗掉另一分頁的內容", b.evaluate("LX.item('p1-eval').data.reflection").startswith(long[:20]))
    a.close(run_before_unload=False)
    b.wait_for_timeout(200)
    ok("關掉舊分頁不會洗掉內容", len(b.evaluate("LX.item('p1-eval').data.reflection")) >= len(long))
    b.evaluate("location.hash='#/item/p4-post'")
    b.wait_for_timeout(300)
    b.evaluate("location.hash='#/'")
    b.wait_for_timeout(300)
    ok("只看不填，狀態仍是未繳交", b.evaluate("LX.item('p4-post').state") == "todo")
    ok("換頁後焦點在新頁標題", b.evaluate("document.activeElement.tagName") == "H1")
    # 面板開著時，項目在別的分頁送出
    c = page(ctx, "/#/item/p1-log")
    c.click('[data-act="add-log"]')
    c.fill("#sl-date", "2026-12-02")
    text = "面板裡打好的內容不能不見" * 6
    c.fill("#sl-text", text)
    b.evaluate("LX.submit('p1-log','')")
    c.wait_for_timeout(200)
    c.click("#sl-save")
    c.wait_for_timeout(200)
    ok("項目已送出時儲存紀錄會說明沒存", c.locator("#sl-err .callout").count() == 1 and c.input_value("#sl-text") == text)
    ctx.close()


def sheets(br):
    ctx = fresh(br)
    pg = page(ctx, "/#/item/p1-log")
    pg.click('[data-act="add-log"]')
    text = "拖曳選字的時候放開在面板外面" * 5
    pg.fill("#sl-text", text)
    b = pg.locator("#sl-text").bounding_box()
    pg.mouse.move(b["x"] + 200, b["y"] + 20)
    pg.mouse.down()
    pg.mouse.move(20, b["y"] + 20, steps=8)
    pg.mouse.up()
    ok("拖曳選字放開在外面，面板不關", pg.locator("#sl-text").count() == 1)
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(250)
    pg.click('[data-act="add-log"]')
    ok("沒存就關掉，再打開會帶回", pg.input_value("#sl-text") == text)
    pg.fill("#sl-date", "2026-12-02")
    n = pg.evaluate("LX.item('p1-log').log.length")
    pg.dblclick("#sl-save")
    pg.wait_for_timeout(300)
    ok("連點兩下儲存只存一筆、不誤開送出", pg.evaluate("LX.item('p1-log').log.length") == n + 1 and not pg.locator("dialog.sheet[open]").count())
    pg.click('[data-act="add-log"]')
    ok("存過之後不再帶回舊內容", pg.input_value("#sl-text") == "")
    ctx.close()
    for w, h in [(360, 640), (375, 667), (390, 664)]:
        ctx = fresh(br, w=w, h=h)
        for item in ["p1-log", "p2-log1112"]:
            pg = page(ctx, "/#/item/" + item)
            pg.click('[data-act="add-log"]')
            pg.wait_for_timeout(350)
            r = pg.locator("#sl-save").bounding_box()
            ok(f"{w}x{h} {item} 儲存鈕看得到", r["y"] + r["height"] <= h, str(r))
            pg.close()
        ctx.close()


def signing(br):
    ctx = fresh(br, "s03")
    st = page(ctx, "/#/item/p6-eval")
    st.click('[data-act="open-sign-link"]')
    url = st.input_value("#sg-link-url")
    st.keyboard.press("Escape")
    tea = ctx.new_page()
    tea.goto(url)
    tea.wait_for_timeout(300)
    tea.fill("#sg-comment", "這位同學的成果報告完整，同意通過")
    st.fill('[name="result"]', "ZZZ學生在老師看的時候改了內容" * 6)
    st.wait_for_timeout(900)
    ok("學生改內容，老師畫面換成新的並提示", "ZZZ" in tea.inner_text("#app") and tea.locator("#sg-changed").count() == 1)
    ok("老師打好的評語還在", tea.input_value("#sg-comment").startswith("這位同學"))
    draw(tea, "#sg-canvas")
    tea.click("#sg-submit-btn")
    tea.wait_for_timeout(400)
    ok("重新看過後可以簽", st.evaluate("LX.signStatus(LX.item('p6-eval'))") == "valid")
    other = br.new_context()
    o = other.new_page()
    o.goto(url)
    o.wait_for_timeout(300)
    ok("別台裝置打開會說明示範版限制", "只存在產生連結的那個瀏覽器" in o.inner_text("#app"))
    other.close()
    # 儲存空間滿：不能說簽好了
    st.evaluate("location.hash='#/item/p6-log'")
    st.wait_for_timeout(300)
    st.click('[data-act="open-sign-link"]')
    url = st.input_value("#sg-link-url")
    t2 = ctx.new_page()
    t2.goto(url)
    t2.wait_for_timeout(300)
    t2.evaluate(FULL)
    draw(t2, "#sg-canvas")
    t2.click("#sg-submit-btn")
    t2.wait_for_timeout(300)
    ok("存不進去時簽名頁不說完成", "已完成簽名" not in t2.inner_text("#app") and "沒有存下來" in t2.inner_text("#app"))
    ctx.close()


def storage(br):
    ctx = fresh(br)
    pg = page(ctx, "/#/item/p3-proof")
    pg.evaluate(FULL)
    pg.click('[data-act="withdraw"]')
    pg.wait_for_timeout(200)
    ok("存不進去時學生端會明說", "沒有存下來" in pg.inner_text("#lx-toast"))
    ctx.close()
    ctx = br.new_context()
    ctx.add_init_script("for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{get(){throw new DOMException('x','SecurityError')}})")
    pg = page(ctx, "/")
    pg.click('[data-act="login-sso"]')
    pg.wait_for_timeout(300)
    ok("封鎖網站資料仍能登入示範", pg.locator(".hero-banner").count() == 1)
    ctx.close()


def apply_plan(br):
    ctx = fresh(br, w=390, h=844)
    pg = page(ctx, "/#/")
    pg.click('a[href="#/apply"]')
    pg.wait_for_timeout(250)
    ok("申請頁列出六個面向與截止狀態", pg.locator("[data-apply]").count() == 6 and pg.locator('[data-act="apply-plan"]').count() == 0)
    off = page(ctx, "/teacher/#/deadlines")
    off.click('[data-act="extend"][data-type="practice"][data-key="app"]')
    ok("延長申請會通知全部學生", "全部學生" in off.inner_text("dialog"))
    off.fill("#exDue", "2026-12-20T17:00")
    off.click("#btnSaveExtend")
    pg.wait_for_timeout(300)
    pg.click('[data-apply="practice"] [data-act="apply-plan"]')
    pg.wait_for_timeout(300)
    ok("延長後學生可以開始申請", pg.locator('#lx-form [name="topic"]').count() == 1)
    pg.fill('[name="topic"]', "回歸測試的主題")
    pg.wait_for_timeout(900)
    pid = pg.evaluate("LX.db.plans[LX.db.plans.length-1].id")
    pg.goto(BASE + "/#/plan/" + pid)
    pg.wait_for_timeout(300)
    ok("計畫頁顯示申請表的主題", "回歸測試的主題" in pg.inner_text("main"))
    pg.once("dialog", lambda d: d.accept())
    pg.click('[data-act="cancel-plan"]')
    pg.wait_for_timeout(300)
    ok("沒送出過的申請可以取消", pg.evaluate("(id)=>!LX.plan(id)", pid))
    ctx.close()


def office(br):
    ctx = fresh(br)
    off, stu = page(ctx, "/teacher/#/review/p3-proof"), page(ctx, "/#/")
    off.focus("#jtext")
    stu.evaluate("LX.withdraw('p3-proof'); LX.submit('p3-proof','')")
    off.wait_for_timeout(200)
    off.click('[data-act="approve"]')
    off.wait_for_timeout(200)
    ok("學生重送後按通過會被擋下", stu.evaluate("LX.item('p3-proof').state") == "submitted" and "重新送出" in off.inner_text(".toast"))
    off.wait_for_timeout(700)
    off.click('[data-act="approve"]')
    off.wait_for_timeout(200)
    ok("看過新內容後可以通過", stu.evaluate("LX.item('p3-proof').state") == "approved")
    # 匯入：引號、千分位、標題列
    off.goto(BASE + "/teacher/#/payouts")
    off.wait_for_timeout(300)
    off.fill("#impCsv", '學號,面向,項目,金額,日期\nS00030125,職涯輔導,"講座, 丙",600,2026-12-01\nS00030125,職涯輔導,講座丁,"1,200",2026-12-01')
    off.click('[data-act="importCsv"]')
    off.wait_for_timeout(300)
    got = off.evaluate("LX.awards().filter(a=>/講座/.test(a.title)&&a.studentId==='s02').map(a=>a.title+a.amount).sort().join('|')")
    ok("匯入認得引號、千分位與標題列", got == "講座, 丙600|講座丁1200" and "略過" not in off.inner_text("#impResult"), got)
    # 最後確認時清冊被別的分頁改過
    off.evaluate("document.querySelector('#payAll').click()")
    off.click("#btnCreateBatch")
    off.wait_for_timeout(700)
    off.click('[data-act="batchSend"]')
    off.check("#bsOk")
    stu.evaluate("LX.removeFromBatch(LX.awards().find(a=>a.batchId&&LX.batch(a.batchId).status==='draft').id)")
    off.click("#bsSend")
    off.wait_for_timeout(300)
    ok("核對後清冊變了就不送出", stu.evaluate("LX.batches().some(b=>b.status==='draft')") and "被改過" in off.inner_text(".toast"))
    # 公告打到一半
    off.goto(BASE + "/teacher/#/notices")
    off.wait_for_timeout(300)
    off.click('[data-act="newNotice"]')
    off.fill("#ntTitle", "打到一半")
    off.once("dialog", lambda d: d.dismiss())
    off.mouse.click(5, 5)
    off.wait_for_timeout(200)
    ok("公告打到一半點外面會先問", off.locator("#ntTitle").count() == 1 and off.input_value("#ntTitle") == "打到一半")
    ctx.close()


def desktop(br):
    """電腦版：側欄直接切換、右欄送出、表格整列可點、公告左右對照；縮窄視窗換回手機版時，打到一半的字與游標要留著。"""
    ctx = fresh(br, w=1440, h=900)
    pg = page(ctx, "/#/")
    ok("電腦版：首頁用側欄與表格，沒有底部送出列", pg.locator("#lx-nav").count() == 1 and pg.locator(".item-table").count() == 1 and not pg.locator(".actionbar").count())
    pg.click("#lx-nav .nav-plan.t4")
    pg.wait_for_timeout(200)
    pg.click(".nav-sub a >> nth=1")
    pg.wait_for_timeout(200)
    ok("電腦版：側欄可以直接切到計畫裡的項目", pg.evaluate("location.hash") == "#/item/p3-eval" and pg.locator('#lx-nav [aria-current="page"]').count() == 1)
    pg.evaluate("window.scrollTo(0, 900)")
    pg.wait_for_timeout(200)
    b = pg.locator("#lx-submit-btn").bounding_box()
    ok("電腦版：捲到下面仍看得到送出鈕", b and 0 < b["y"] < 860, str(b))
    pg.fill('[name="reflection"]', "打到一半的心得")
    pg.set_viewport_size({"width": 412, "height": 915})
    pg.wait_for_timeout(300)
    ok("縮窄成手機版，打到一半的字與焦點都在", pg.input_value('[name="reflection"]') == "打到一半的心得" and pg.evaluate("document.activeElement.name") == "reflection"
       and pg.locator(".actionbar").count() == 1 and not pg.locator("#lx-nav").count())
    pg.set_viewport_size({"width": 1440, "height": 900})
    pg.wait_for_timeout(300)
    pg.locator('[name="reflection"]').press("End")
    pg.keyboard.type("，繼續寫")
    pg.keyboard.press("Control+s")
    pg.wait_for_timeout(200)
    ok("電腦版：Ctrl＋S 存草稿", pg.evaluate("LX.item('p3-eval').data.reflection") == "打到一半的心得，繼續寫")
    pg.click('#lx-nav a[href="#/all"]')
    pg.wait_for_timeout(200)
    pg.locator('.item-table tr[data-href="#/item/p1-eval"] td').nth(2).click()
    pg.wait_for_timeout(200)
    ok("電腦版：表格整列可點", pg.evaluate("location.hash") == "#/item/p1-eval")
    pg.click('#lx-nav a[href="#/notices"]')
    pg.wait_for_timeout(200)
    n = int(pg.inner_text("#lx-nav .unread-pill"))
    pg.click('.split-list a[href="#/notice/n7"]')
    pg.wait_for_timeout(200)
    left = pg.locator("#lx-nav .unread-pill")
    ok("電腦版：公告左右對照，未讀數立刻減一", pg.locator(".split-list .list-row").count() > 3 and pg.locator(".split-view article h1").count() == 1 and int(left.inner_text()) == n - 1)
    # 列表捲到下面再點公告：左邊留在原位
    pg.set_viewport_size({"width": 1280, "height": 700})
    pg.evaluate("location.hash='#/notices'")
    pg.wait_for_timeout(200)
    pg.evaluate("window.scrollTo(0, 9999)")
    y = pg.evaluate("window.scrollY")
    pg.locator(".split-list .list-row").last.click()
    pg.wait_for_timeout(250)
    ok("電腦版：點下面的公告，頁面不跳回頂端", y > 50 and abs(pg.evaluate("window.scrollY") - y) < 40, str(y))
    ok("電腦版：公告分類鈕全部看得到", pg.evaluate("[...document.querySelectorAll('.split-list .chipbtn')].every(e => e.getBoundingClientRect().right <= e.closest('.split-list').getBoundingClientRect().right + 1)"))
    # 矮視窗：側欄目前項目要看得到
    pg.set_viewport_size({"width": 1366, "height": 620})
    pg.evaluate("location.hash='#/plan/p4'")
    pg.wait_for_timeout(200)
    pg.locator(".nav-sub a").last.click()
    pg.wait_for_timeout(250)
    b = pg.locator('#lx-nav [aria-current="page"]').bounding_box()
    ok("電腦版：矮視窗換頁後，側欄看得到目前項目", b["y"] > 60 and b["y"] + b["height"] <= 620, str(b))
    # 焦點在第 5 列的刪除鈕時改變視窗寬度，不能跑到第 1 列
    pg.set_viewport_size({"width": 1440, "height": 900})
    pg.evaluate("location.hash='#/item/p3-eval'")
    pg.wait_for_timeout(200)
    pg.focus('[data-act="del-row"][data-idx="4"]')
    for w in (1000, 600, 1440):
        pg.set_viewport_size({"width": w, "height": 900})
        pg.wait_for_timeout(250)
    ok("改變視窗寬度後，刪除鈕的焦點仍在同一列", pg.evaluate("document.activeElement.getAttribute('data-idx')") == "4")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(200)
    ok("鍵盤刪除後，焦點直接在「復原」", pg.evaluate("document.activeElement.getAttribute('data-act')") == "toast-undo")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(300)
    # 點缺漏直接到有問題的那一列
    pg.evaluate("LX.saveDraft('p3-eval', { acts: [1,2,3,4,5,6,7,8].map(i => ({ name: '活動' + i, date: i === 8 ? '2026-12-20' : '2026-11-0' + i, level: 'L1' })) })")
    pg.reload()
    pg.wait_for_timeout(250)
    pg.locator('[data-act="jump-missing"]', has_text="晚於今天").click()
    pg.wait_for_timeout(300)
    ok("點「第 8 項日期」跳到第 8 列", pg.evaluate("document.activeElement.id") == "fr-acts-7-date")
    # 存不進去的警告要一直看得到
    pg.locator('[name="reflection"]').focus()
    pg.evaluate(FULL)
    pg.keyboard.type("空間滿了")
    pg.wait_for_timeout(1000)
    b = pg.locator(".side-actions .callout.danger").bounding_box()
    ok("電腦版：自動儲存失敗的警告留在右欄", b and 0 < b["y"] < 880, str(b))
    pg.close()
    pg = page(ctx, "/#/item/p1-app")
    pg.locator('img[alt="指導老師簽名"]').first.scroll_into_view_if_needed()
    ok("學生端看得到老師的簽名圖", pg.locator('img[alt="指導老師簽名"]').first.bounding_box()["width"] > 60)
    ctx.close()


def printing(br):
    ctx = fresh(br, w=700, h=1000, color_scheme="dark")   # 直式 A4 扣掉邊界約 700px
    pg = page(ctx, "/teacher/#/report")
    pg.click('[data-act="rtype"][data-v="peer"]')
    pg.emulate_media(media="print", color_scheme="dark")
    pg.wait_for_timeout(400)
    m = pg.evaluate("(() => { const t = document.querySelector('.table').getBoundingClientRect(); return [Math.round(t.left), Math.round(t.right), getComputedStyle(document.querySelector('.table td')).color, getComputedStyle(document.querySelector('.table-wrap')).backgroundColor]; })()")
    ok("列印名冊：欄位沒有被切掉", m[0] >= 0 and m[1] <= 701 and m[1] - m[0] > 500, str(m))
    ok("夜間模式列印是白底黑字", m[2] == "rgb(0, 0, 0)" and m[3] == "rgb(255, 255, 255)", str(m))
    ctx.close()


def main():
    with sync_playwright() as p:
        br = p.chromium.launch()
        ctx = fresh(br)
        for k, (good, note) in page(ctx, "/").evaluate(RULES).items():
            ok(k, good, note)
        ctx.close()
        for f in [two_tabs, sheets, signing, storage, apply_plan, office, desktop, printing]:
            try:
                f(br)
            except Exception as e:  # 一段壞掉不影響其他段的結果
                ok(f.__name__ + " 中途失敗", False, str(e)[:400])
        br.close()
    bad = [o for o in OUT if not o[1]]
    for name, _, note in bad:
        print("NG", name, note)
    print(f"{len(OUT) - len(bad)} 項通過，{len(bad)} 項失敗")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
