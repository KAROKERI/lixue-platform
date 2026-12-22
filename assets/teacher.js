/* 勵學基金繳交與審核平台｜勵學基金辦公室（管理後台）
   只透過 window.LX 讀寫資料；畫面以樣板字串組 HTML，所有動態文字先過 LX.esc()。 */
(function () {
  'use strict';

  var LX = window.LX;
  var app = document.getElementById('app');
  if (!LX || !app) { if (app) app.textContent = '資料載入失敗，請重新整理頁面。'; return; }
  var esc = LX.esc;

  /* ---------- 狀態 ---------- */
  var SKEY = 'lx-teacher', memSess = null;
  function getSess() { try { return sessionStorage.getItem(SKEY) || memSess; } catch (e) { return memSess; } }
  function setSess(v) { memSess = v; try { if (v) sessionStorage.setItem(SKEY, v); else sessionStorage.removeItem(SKEY); } catch (e) { /* 隱私模式：只存在記憶體 */ } }

  var ui = { hplan: 'all', stQ: '', stPlan: 'all', stState: 'all', rType: 'practice', sq: '', sel: -1, sopen: false, done: null, quiet: false, shellFor: null,
    ime: false, lock: 0, lockAct: '', lastPath: null, focusMain: false, sheetBack: 0, fromPop: false, lastFocus: null, sheet: null,
    paySel: {}, revSel: {}, impRes: null, pastActOpen: false };
  var drafts = {};
  var TYPES = Object.keys(LX.PLAN_TYPES);
  var EXT_UNITS = ['實習與學生成就中心', '學務處處本部', '勞作教育組'];
  var NOTICE_CATS = [['重要', 'danger'], ['提醒', 'warn'], ['活動', 'info'], ['說明', 'neutral']];
  var ACTIVITY_FACETS = ['博雅認證', '職涯輔導', '共通職能', '學務處活動', '勵學基金'];
  var LIBERAL_LEVELS = ['L0', 'L1', 'L2'];
  var ACT_FACET_TONE = { '博雅認證': 't4', '職涯輔導': 't2', '共通職能': 't6', '學務處活動': 't7', '勵學基金': 't3' };
  var TEVENT_URL = 'https://tevent.thu.edu.tw/tEvent_front/index.php';
  var ACT_API_NOTE = '正式版由各單位系統經 API（POST /integrations/activities）自動推送活動，這裡供勵學基金辦公室自行新增。';
  var MIN_REASON = 10;   // 退回原因與評估意見至少字數（不含空白），避免只打「不行」「重交」就送出
  // #app 整塊是 aria-live，每次重畫都會讓螢幕閱讀器把整頁重唸一次；提示改由 toast（role=status）負責
  app.removeAttribute('aria-live');
  if (history.state && history.state.sheet) {
    try { history.replaceState(null, ''); } catch (e) { /* 清除面板開啟時重新整理留下的舊狀態 */ }
  }

  function mq(q) { return window.matchMedia(q); }
  var mqNarrow = mq('(max-width: 719px)'), mqDesk = mq('(min-width: 900px)'), mqWide = mq('(min-width: 1024px)');
  function listen(m, f) { if (m.addEventListener) m.addEventListener('change', f); else if (m.addListener) m.addListener(f); }

  /* ---------- 圖示 ---------- */
  function ic(p) {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + p + '</svg>';
  }
  var ICON = {
    back: ic('<path d="M19 12H5M12 19l-7-7 7-7"/>'),
    left: ic('<path d="M15 6l-6 6 6 6"/>'),
    right: ic('<path d="M9 6l6 6-6 6"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
    check: ic('<path d="M20 6L9 17l-5-5"/>'),
    x: ic('<path d="M18 6L6 18M6 6l12 12"/>'),
    ext: ic('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>')
  };

  /* ---------- 視覺插圖 ---------- */

  var LOGIN_ART_SVG =
    '<svg class="login-hero-art" viewBox="0 0 320 176" fill="none" aria-hidden="true">' +
      '<rect x="16" y="24" width="164" height="114" rx="18" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>' +
      '<rect x="34" y="46" width="82" height="10" rx="5" fill="rgba(255,255,255,0.72)"/>' +
      '<rect x="34" y="66" width="122" height="8" rx="4" fill="rgba(255,255,255,0.34)"/>' +
      '<rect x="34" y="84" width="98" height="8" rx="4" fill="rgba(255,255,255,0.24)"/>' +
      '<rect x="34" y="106" width="122" height="12" rx="6" fill="rgba(255,255,255,0.18)"/>' +
      '<rect x="34" y="106" width="88" height="12" rx="6" fill="#FFB84D"/>' +
      '<circle cx="242" cy="84" r="46" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/>' +
      '<circle cx="242" cy="84" r="28" fill="#FFB14A"/>' +
      '<path d="M230 84l8 8 16-16" stroke="#14224A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="204" cy="30" r="7" fill="#FF8C5A"/>' +
      '<circle cx="288" cy="144" r="10" fill="rgba(255,255,255,0.22)"/>' +
      '<circle cx="192" cy="148" r="5" fill="rgba(255,255,255,0.45)"/>' +
    '</svg>';

  function emptyIllu(kind) {
    var inner = '';
    if (kind === 'done') {
      inner = '<circle cx="28" cy="28" r="22" fill="var(--ok-soft)"/><circle cx="28" cy="28" r="15" stroke="var(--ok)" stroke-width="2" fill="none"/><path d="M21 28l5 5 10-10" stroke="var(--ok)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="12" r="4" fill="var(--accent)"/>';
    } else if (kind === 'notice') {
      inner = '<circle cx="28" cy="28" r="22" fill="var(--brand-soft)"/><rect x="15" y="19" width="26" height="18" rx="4" stroke="var(--brand)" stroke-width="2" fill="var(--surface)"/><path d="M16 21l12 9 12-9" stroke="var(--brand)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="43" cy="15" r="4" fill="var(--accent)"/>';
    } else {
      inner = '<circle cx="28" cy="28" r="22" fill="var(--brand-soft)"/><rect x="16" y="17" width="24" height="22" rx="5" stroke="var(--brand)" stroke-width="2" fill="var(--surface)"/><path d="M22 25h12M22 31h8" stroke="var(--brand)" stroke-width="2" stroke-linecap="round"/><circle cx="44" cy="14" r="4" fill="var(--accent)"/>';
    }
    return '<svg class="empty-illu" viewBox="0 0 56 56" fill="none" aria-hidden="true">' + inner + '</svg>';
  }

  /* ---------- 小工具 ---------- */
  function ms(v) { return v ? LX.toDate(v).getTime() : 0; }
  function countLen(s) { return Array.from(String(s || '')).length; }
  function parseIsoDay(raw) {
    var m = String(raw || '').trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
    if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || da < 1 || da > 31) return null;
    var iso = m[1] + '-' + (mo < 10 ? '0' : '') + mo + '-' + (da < 10 ? '0' : '') + da;
    var d = LX.toDate(iso);
    return !isNaN(d.getTime()) && LX.isoDay(d) === iso ? iso : null;
  }
  function normDateTime(raw) {
    var s = String(raw || '').trim();
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(s)) s = s.slice(0, 16);
    if (!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(s)) return null;
    return parseIsoDay(s.slice(0, 10)) ? s : null;
  }
  function isHttpsUrl(raw) {
    var s = String(raw || '').trim();
    if (!/^https:\/\/[^\s]+$/i.test(s)) return false;
    try {
      var u = new URL(s);
      return u.protocol === 'https:' && !!u.hostname;
    } catch (e) {
      return false;
    }
  }
  function locked(act) { return ui.lockAct === act && Date.now() < ui.lock; }
  function setLock(act, dur) { ui.lockAct = act; ui.lock = Date.now() + (dur || 450); }
  function dy(s) { return s.dept + ' ' + s.year + ' 年級'; }
  function clip(s, n) { var a = Array.from(String(s || '')); return a.length > n ? a.slice(0, n).join('') + '…' : a.join(''); }
  function tag(type) { var T = LX.PLAN_TYPES[type]; return T ? '<span class="tag ' + T.tone + '">' + esc(T.short) + '</span>' : ''; }
  function badge(tone, text) { return '<span class="badge ' + tone + '">' + esc(text) + '</span>'; }
  function isOverdue(x) { return LX.isOpen(x) && LX.displayState(x) === 'overdue'; }
  function stBadge(x) {
    if ((x.state === 'todo' || x.state === 'draft') && !LX.isOpen(x)) return badge('neutral', '尚未開放');
    var m = LX.stateMeta(LX.displayState(x));
    return badge(m.tone, m.label);
  }
  function catBadge(cat) {
    var hit = NOTICE_CATS.filter(function (c) { return c[0] === cat; })[0];
    return badge(hit ? hit[1] : 'neutral', cat || '說明');
  }
  function planLabel(type) {
    var T = LX.PLAN_TYPES[type];
    return T ? T.short + '計畫' : type;
  }
  function audienceText(n) {
    if (n.studentIds && n.studentIds.length) return '指定 ' + n.studentIds.length + ' 位學生';
    if (n.types && n.types.length) return n.types.map(planLabel).join('、');
    return '全部學生';
  }
  function refLabel(ref) {
    if (!ref || String(ref).indexOf('.') < 0) return '';
    var p = String(ref).split('.'), T = LX.PLAN_TYPES[p[0]], defs = LX.ITEM_DEFS[p[0]] || [];
    var d = defs.filter(function (x) { return x.key === p[1]; })[0];
    return T && d ? T.short + '・' + d.title : '';
  }
  function linkifyEscaped(s) {
    return s.replace(/https:\/\/(?:&amp;|[A-Za-z0-9\-._~:/?#\[\]@!$()*+,;=%])+/g, function (m) {
      var tail = '';
      while (/[.,;:!?]$/.test(m) || (/\)$/.test(m) && (m.match(/\(/g) || []).length < (m.match(/\)/g) || []).length)) {
        tail = m.slice(-1) + tail;
        m = m.slice(0, -1);
      }
      return '<a href="' + m + '" target="_blank" rel="noopener" class="wrap">' + m + '</a>' + tail;
    });
  }
  function noticeBodyHtml(raw) {
    var s = esc(String(raw == null ? '' : raw)).replace(/\r\n?/g, '\n').trim();
    if (!s) return '<p class="faint">（無內文）</p>';
    return s.split(/\n{2,}/).map(function (p, i) {
      return '<p class="wrap"' + (i ? ' style="margin-top:10px"' : '') + '>' + linkifyEscaped(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }
  function stuCell(s) { return '<div style="min-width:6em;overflow-wrap:anywhere"><b>' + esc(s.name) + '</b><div class="faint">' + esc(s.no) + '</div></div>'; }
  function th(h) { return h ? '<th scope="col">' + h + '</th>' : '<th scope="col" aria-label="操作"></th>'; }
  function table(heads, rows) {
    return '<div class="table-wrap"><table class="table"><thead><tr>' + heads.map(th).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function typing() { var a = document.activeElement; return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)); }
  function blurActive() { var a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); }
  function dv(key, fallback) { return Object.prototype.hasOwnProperty.call(drafts, key) ? drafts[key] : (fallback || ''); }
  function shownSubmitted(x) { return x.submittedAt && x.state !== 'todo' && x.state !== 'draft' ? x.submittedAt : null; }
  function returnReason(x) {
    var r = '';
    (x.thread || []).forEach(function (t) { if (t.action === 'return') r = t.text || ''; });
    return r || x.reason || '';
  }
  function bySub(a, b) { return ms(a.submittedAt) - ms(b.submittedAt); }
  function waitDays(x) { return x.submittedAt ? Math.max(0, -LX.daysLeft(x.submittedAt)) : 0; }
  function waitText(x) { var n = waitDays(x); return n ? '已等 ' + n + ' 天' : '今天送出'; }
  function reasonOk(s) { return LX.countChars(s) >= MIN_REASON; }
  function counterInfo(s, idleText) {
    var n = LX.countChars(s);
    if (!n) return { cls: 'counter', text: idleText + '（至少 ' + MIN_REASON + ' 字）' };
    if (n < MIN_REASON) return { cls: 'counter short', text: '至少 ' + MIN_REASON + ' 字，目前 ' + n + ' 字' };
    return { cls: 'counter okc', text: n + ' 字' };
  }
  function counterHtml(id, s, idleText) {
    var c = counterInfo(s, idleText);
    return '<div class="' + c.cls + '" id="' + id + '">' + esc(c.text) + '</div>';
  }
  function fileKb(f) { return f && f.size ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : ''; }
  function msgPage(title, text, href, back) {
    return '<div class="card" style="max-width:520px"><div class="empty"><h2>' + esc(title) + '</h2><p class="muted" style="margin:8px 0 16px">' + esc(text) +
      '</p><a class="btn" href="' + href + '">' + esc(back) + '</a></div></div>';
  }

  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (LX.saveFailed()) msg = '這次的變更沒有存下來：瀏覽器儲存空間已滿或被封鎖，重新整理後會消失';
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    toastEl = document.createElement('div');
    toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.textContent = msg;
    document.body.appendChild(toastEl);
    toastTimer = setTimeout(function () { if (toastEl) toastEl.remove(); toastEl = null; }, 3600);
  }

  var staleEl = null;
  function hideStale() {
    if (staleEl) { staleEl.remove(); staleEl = null; }
  }
  function showStale() {
    if (!me() || staleEl) return;
    staleEl = document.createElement('div');
    staleEl.id = 'staleBar';
    staleEl.setAttribute('role', 'status');
    var topOff = mqDesk.matches ? 'calc(var(--top) + 10px)' : 'calc(var(--top) + 66px)';
    staleEl.style.cssText = 'position:fixed;top:' + topOff + ';left:50%;transform:translateX(-50%);z-index:25;display:flex;align-items:center;gap:10px;padding:6px 8px 6px 14px;border-radius:var(--r-pill);background:var(--surface);border:1px solid var(--info);box-shadow:var(--shadow);max-width:calc(100vw - 24px);font-size:13.5px;color:var(--ink)';
    staleEl.innerHTML = '<span class="wrap" style="min-width:0">其他分頁已更新資料</span>' +
      '<button type="button" class="btn small primary" style="flex:none">按此重新整理</button>';
    staleEl.addEventListener('mousedown', function (e) { e.preventDefault(); });
    staleEl.querySelector('button').addEventListener('click', function () {
      var ae = document.activeElement, aid = ae && ae.id ? ae.id : null;
      var ss = null, se = null;
      try { if (ae && typeof ae.selectionStart === 'number') { ss = ae.selectionStart; se = ae.selectionEnd; } } catch (e) { /* ignore */ }
      ui.focusMain = !aid;
      render();
      if (aid) {
        var nextEl = document.getElementById(aid);
        if (nextEl && !nextEl.disabled) {
          nextEl.focus({ preventScroll: true });
          try { if (ss != null && typeof nextEl.setSelectionRange === 'function') nextEl.setSelectionRange(ss, se); } catch (e2) { /* ignore */ }
          return;
        }
        var hd = document.querySelector('#main h1, #main h2');
        if (hd) { hd.setAttribute('tabindex', '-1'); hd.style.outline = 'none'; hd.focus({ preventScroll: true }); }
      }
    });
    document.body.appendChild(staleEl);
  }

  /* ---------- 身分與可見資料 ---------- */
  function me() {
    var id = getSess(), t = id && LX.teacher(id);
    return t && t.kind === 'office' ? t : null;
  }
  function studentsList() {
    var ids = {};
    LX.db.plans.forEach(function (p) { ids[p.studentId] = 1; });
    (LX.db.awards || []).forEach(function (a) { ids[a.studentId] = 1; });
    return LX.db.students.filter(function (s) { return ids[s.id]; });
  }
  function queue() {
    return LX.allItems().filter(function (x) { return x.state === 'submitted'; }).sort(bySub);
  }
  function unbatchedAwards() {
    return LX.awards().filter(function (a) { return !a.batchId && a.review !== 'rejected'; });
  }

  function summ(sid) {
    var its = LX.itemsOfStudent(sid), r = { total: its.length, approved: 0, sub: 0, returned: 0, overdue: 0, todo: 0, unopen: 0, last: 0, types: [] };
    its.forEach(function (x) {
      var ds = LX.displayState(x), open = LX.isOpen(x);
      if (x.state === 'approved') r.approved++;
      if (x.state === 'submitted') r.sub++;
      if (x.state === 'returned') r.returned++;
      if (open && ds === 'overdue') r.overdue++;
      else if (!open && (x.state === 'todo' || x.state === 'draft')) r.unopen++;
      else if (ds === 'todo' || ds === 'draft') r.todo++;
      [x.submittedAt, x.reviewedAt, x.updatedAt].forEach(function (v) { var m = ms(v); if (m > r.last) r.last = m; });
    });
    LX.db.plans.forEach(function (p) { if (p.studentId === sid && r.types.indexOf(p.type) < 0) r.types.push(p.type); });
    return r;
  }

  /* ---------- 路由 ---------- */
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return null; } }   // 手打的壞網址（例如單獨一個 %）不能讓整頁當掉
  function route() {
    var path = (location.hash || '#/').replace(/^#/, '') || '/', m, id;
    if (path === '/') return { n: 'home' };
    if (path === '/students') return { n: 'students' };
    if (path === '/payouts') return { n: 'payouts' };
    if (path === '/notices') return { n: 'notices' };
    if (path === '/activities') return { n: 'activities' };
    if (path === '/deadlines') return { n: 'deadlines' };
    if (path === '/report') return { n: 'report' };
    if ((m = path.match(/^\/notice\/([^/?#]+)$/))) { id = dec(m[1]); return id == null ? { n: 'none' } : { n: 'notice', id: id }; }
    if ((m = path.match(/^\/student\/([^/?#]+)$/))) { id = dec(m[1]); return id == null ? { n: 'none' } : { n: 'student', id: id }; }
    if ((m = path.match(/^\/review\/([^/?#]+)$/))) { id = dec(m[1]); return id == null ? { n: 'none' } : { n: 'review', id: id }; }
    return { n: 'none' };
  }

  /* ---------- 登入 ---------- */
  function loginHtml() {
    return '<div class="login">' +
      '<div class="theme-corner">' + (window.LXTheme ? LXTheme.buttonHtml() : '') + '</div>' +
      '<div class="login-shell">' +
        '<section class="login-hero">' +
          '<div class="login-hero-top">' +
            '<span class="login-badge">東海大學 學務處 勵學基金</span>' +
            '<div class="login-slogan">以學習取代工讀</div>' +
            '<p class="login-desc">線上完成計畫申請、學習紀錄、指導老師手寫簽名與勵學金撥款追蹤，讓學習歷程一目了然。</p>' +
            '<ul class="login-points">' +
              '<li>六大面向線上申請與自動存草稿</li>' +
              '<li>老師免註冊，當面或傳連結就能簽名</li>' +
              '<li>審核通過即核定，撥款進度即時查看</li>' +
            '</ul>' +
          '</div>' +
          LOGIN_ART_SVG +
        '</section>' +
        '<div class="card"><div class="seal">' + LX.MARK_SVG + '</div><h1>東海大學 勵學基金平台</h1><p class="muted" style="margin-top:4px">學習輔導申請、繳交與勵學金</p>' +
          '<div style="margin-top:24px"><button type="button" class="btn primary block" style="white-space:normal;text-align:center" data-act="loginSso">以東海大學帳號登入</button></div>' +
          '<div class="faint" style="margin-top:18px;margin-bottom:8px">示範身分快速進入</div>' +
          '<div class="stack">' +
          '<button type="button" class="btn block" style="white-space:normal;text-align:left;justify-content:space-between;padding:10px 14px" data-act="loginStu"><span>學生：陳映潔（化學系二年級）</span><span class="chev">' + ICON.right + '</span></button>' +
          '<button type="button" class="btn block" style="white-space:normal;text-align:left;justify-content:space-between;padding:10px 14px" data-act="login" data-id="office"><span>勵學基金辦公室：何佩珊（承辦）</span><span class="chev">' + ICON.right + '</span></button></div>' +
          '<p class="faint" style="margin-top:20px">示範站：點選身分即可進入・所有資料皆為虛構</p>' +
          '<p style="margin-top:4px"><a class="faint" href="../docs/" style="display:inline-flex;align-items:center;min-height:44px">系統工程師：後端接入說明</a></p>' +
        '</div>' +
      '</div></div>';
  }

  /* ---------- 外框 ---------- */
  function buildShell(t) {
    app.innerHTML = '<header class="topbar" id="top"></header><div class="shell"><nav class="sidenav" id="nav" aria-label="主選單"></nav><main class="page wide" id="main" style="width:100%;min-width:0"></main></div>';
    ui.shellFor = t.id;
    renderTop(t);
  }

  function renderTop(t) {
    var nw = mqNarrow.matches, el = document.getElementById('top');
    if (!el) return;
    var h = '<a class="brandmark" href="#/" aria-label="勵學基金 管理後台 首頁"><span class="seal">' + LX.MARK_SVG + '</span>' +
      (nw ? '' : '<span><span class="name">勵學基金 管理後台</span><span class="sub">' + esc(LX.TERM) + '</span></span>') + '</a>';
    h += '<div class="search" id="search" role="search">' + '<span class="sicon">' + ICON.search + '</span>' +
      '<input class="input" id="q" type="text" autocomplete="off" spellcheck="false" placeholder="找學生：姓名、學號、系級或計畫" aria-label="找學生：姓名、學號、系級或計畫" role="combobox" aria-expanded="false" aria-controls="results" aria-autocomplete="list"' +
      (nw ? '' : ' style="padding-right:40px"') + ' value="' + esc(ui.sq) + '">' + (nw ? '' : '<kbd>/</kbd>') +
      '<div class="results" id="results" role="listbox" aria-label="搜尋結果" hidden></div></div>';
    if (!nw) {
      h += '<div class="spacer"></div><span class="demo-chip">示範日期 ' + esc(LX.fmtDate(LX.NOW)) + '</span><span class="muted" style="white-space:nowrap">勵學基金辦公室・' + esc(t.name) + '</span>';
    }
    h += (window.LXTheme ? LXTheme.buttonHtml() : '') + '<button type="button" class="btn ghost small" data-act="logout" style="min-height:44px">登出</button>';
    el.innerHTML = h;
    renderResults();
  }

  function renderNav() {
    var nav = document.getElementById('nav'), r = route();
    if (!nav) return;
    var cur = (r.n === 'home' || r.n === 'review') ? 'home'
      : (r.n === 'students' || r.n === 'student') ? 'students'
      : r.n === 'payouts' ? 'payouts'
      : (r.n === 'notices' || r.n === 'notice') ? 'notices'
      : r.n === 'activities' ? 'activities'
      : r.n === 'deadlines' ? 'deadlines'
      : r.n === 'report' ? 'report' : '';
    var n = queue().length, ub = unbatchedAwards().length;
    var items = [
      ['home', '#/', '待處理', n],
      ['students', '#/students', '學生名冊'],
      ['payouts', '#/payouts', '勵學金撥款', ub || null],
      ['notices', '#/notices', '公告'],
      ['activities', '#/activities', '活動'],
      ['deadlines', '#/deadlines', '收件設定'],
      ['report', '#/report', '核銷名冊']
    ];
    var links = items.map(function (it) {
      return '<a href="' + it[1] + '"' + (cur === it[0] ? ' aria-current="page"' : '') + '><span>' + esc(it[2]) + '</span>' +
        (it[3] != null ? '<span class="count num">' + it[3] + '</span>' : '') + '</a>';
    }).join('');
    if (mqDesk.matches) {
      links = '<div style="display:flex;flex-direction:column;min-height:100%"><div>' + links + '</div><div style="margin-top:auto;padding-top:24px">' +
        '<button type="button" class="btn ghost small" data-act="reset" style="width:100%;justify-content:flex-start">重設示範資料</button></div></div>';
    }
    nav.innerHTML = links;
  }

  function focusKey(el) {   // 重畫前記住焦點在哪個控制項，重畫後放回同一個（鍵盤操作篩選鈕時不會被丟回頁首）
    if (!el || el === document.body || !app.contains(el)) return null;
    if (el.id) return { id: el.id };
    var a = el.getAttribute('data-act');
    if (a) {
      var sel = '[data-act="' + a + '"]';
      ['data-v', 'data-id', 'data-type', 'data-key'].forEach(function (k) {
        if (el.hasAttribute(k)) sel += '[' + k + '="' + el.getAttribute(k) + '"]';
      });
      return { sel: sel };
    }
    return null;
  }
  function render() {
    var t = me();
    hideStale();
    if (!t) { ui.shellFor = null; ui.lastPath = null; app.innerHTML = loginHtml(); document.title = '勵學基金 管理後台'; return; }
    var path = location.hash || '#/', same = path === ui.lastPath, fk = same ? focusKey(document.activeElement) : null;
    if (ui.shellFor !== t.id || !document.getElementById('main')) buildShell(t);
    renderNav();
    var v = viewFor();
    document.getElementById('main').innerHTML = v.html;
    document.title = v.title + '｜勵學基金 管理後台';
    ui.lastPath = path;
    syncButtons();
    syncPayBar();
    if (fk) {
      var el = null;
      try { el = fk.id ? document.getElementById(fk.id) : app.querySelector(fk.sel); } catch (e) { el = null; }
      if (el && !el.disabled && el.focus) el.focus({ preventScroll: true });
    } else if (ui.focusMain) {   // 審完跳到下一份：把焦點放到新一份的標題，鍵盤與螢幕閱讀器使用者知道畫面換了
      var hd = document.querySelector('#main h1, #main h2');
      if (hd) { hd.setAttribute('tabindex', '-1'); hd.style.outline = 'none'; hd.focus({ preventScroll: true }); }
    }
    ui.focusMain = false;
  }

  function viewFor() {
    var r = route();
    switch (r.n) {
      case 'home': return homeOffice();
      case 'students': return viewStudents();
      case 'student': return viewStudent(r.id);
      case 'review': return viewReview(r.id);
      case 'payouts': return viewPayouts();
      case 'notices': return viewNotices();
      case 'notice': return viewNotice(r.id);
      case 'activities': return viewActivities();
      case 'deadlines': return viewDeadlines();
      case 'report': return viewReport();
      default: return { title: '找不到頁面', html: msgPage('找不到這個頁面', '網址可能有誤，請從選單重新進入。', '#/', '回首頁') };
    }
  }

  /* ---------- 承辦首頁 ---------- */
  function statCard(to, n, label, note) {
    return '<a class="card" href="#/" data-act="jump" data-to="' + to + '"><div class="stat num">' + n + '</div><div class="muted">' + esc(label) + '</div>' +
      (note ? '<div class="faint">' + esc(note) + '</div>' : '') + '</a>';
  }
  function linkStatCard(href, n, label, note) {
    return '<a class="card" href="' + href + '"><div class="stat num">' + n + '</div><div class="muted">' + esc(label) + '</div>' +
      (note ? '<div class="faint">' + esc(note) + '</div>' : '') + '</a>';
  }
  function secHead(title, n, total) {
    var cnt = total != null && total !== n ? n + '／' + total + ' 項' : n + ' 項';
    return '<div class="section-head"><h2>' + esc(title) + '</h2><span class="faint num">' + cnt + '</span></div>';
  }
  function chipGroup(act, cur, opts, label) {
    return '<div class="chips" role="group" aria-label="' + esc(label) + '">' + opts.map(function (o) {
      return '<button type="button" class="chipbtn" data-act="' + act + '" data-v="' + esc(o[0]) + '" aria-pressed="' + (cur === o[0] ? 'true' : 'false') + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function planOpts() { return [['all', '全部']].concat(TYPES.map(function (k) { return [k, LX.PLAN_TYPES[k].short]; })); }

  function homeSignCell(x) {
    if (!x.def.sup) return '<span class="faint">—</span>';
    var ss = LX.signStatus(x), mt = LX.mentorOf(x.plan);
    var nm = (x.sign && x.sign.name) || (mt && mt.name) || '';
    if (ss === 'valid') return badge('ok', (nm ? nm + ' ' : '') + '已簽名');
    return badge('danger', '簽名不符');
  }

  function homeOffice() {
    var items = LX.allItems();
    var sub = items.filter(function (x) { return x.state === 'submitted'; }).sort(bySub);
    var ret = items.filter(function (x) { return x.state === 'returned'; }).sort(function (a, b) { return ms(a.reviewedAt) - ms(b.reviewedAt); });
    var over = items.filter(isOverdue).sort(function (a, b) { return ms(a.def.due) - ms(b.def.due); });
    var overStu = {}; over.forEach(function (x) { overStu[x.student.id] = 1; });
    var ub = unbatchedAwards();
    var ubPend = ub.filter(function (a) { return a.amount == null; }).length;
    var ubRev = ub.filter(function (a) { return a.review === 'pending'; }).length;
    var ubSum = ub.reduce(function (s, a) { return s + (a.amount || 0); }, 0);
    var ubNote = ub.length ? (LX.money(ubSum) + (ubRev ? '・' + ubRev + ' 筆單位匯入待確認' : '') + (ubPend ? '・' + ubPend + ' 筆待核定' : '')) : '均已排入批次';
    var shown = ui.hplan === 'all' ? sub : sub.filter(function (x) { return x.plan.type === ui.hplan; });

    var h = '<h1>待處理</h1><p class="muted" style="margin-top:4px">' + esc(LX.TERM) + '・勵學基金辦公室</p>';
    h += '<div class="stats" style="margin-top:16px">' +
      statCard('sec-queue', sub.length, '待審核') +
      statCard('sec-ret', ret.length, '退回待重送') +
      statCard('sec-over', over.length, '逾期未交', '涉及 ' + Object.keys(overStu).length + ' 位學生') +
      linkStatCard('#/payouts', ub.length, '待撥款', ubNote) + '</div>';
    if (sub.length) {   // 一眼看到最舊的一份，按一下就從最舊的開始連續審
      var old = sub[0];
      h += '<div class="card" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between">' +
        '<div style="min-width:0;flex:1 1 240px"><div class="faint">最舊的一份・' + esc(waitText(old)) + '</div><div class="wrap" style="font-weight:600;margin-top:2px">' +
        esc(old.student.name) + '・' + esc(LX.PLAN_TYPES[old.plan.type].short) + '・' + esc(old.def.title) + '</div></div>' +
        '<a class="btn primary" href="#/review/' + encodeURIComponent(old.id) + '">從最舊的開始審核</a></div>';
    }

    var rows = shown.map(function (x) {
      var href = '#/review/' + encodeURIComponent(x.id), wd = waitDays(x);
      return '<tr class="click" data-href="' + href + '"><td>' + stuCell(x.student) + '</td><td>' + tag(x.plan.type) + '</td><td style="min-width:150px">' + esc(x.def.title) + '</td>' +
        '<td class="nowrap">' + esc(LX.fmtDateTime(x.submittedAt)) + (LX.isLate(x) ? ' ' + badge('warn', '逾期送出') : '') +
        '<div class="faint"' + (wd >= 3 ? ' style="color:var(--warn);font-weight:600"' : '') + '>' + esc(waitText(x)) + '</div></td>' +
        '<td class="nowrap">' + homeSignCell(x) + '</td>' +
        '<td><a class="btn small primary" href="' + href + '">審核</a></td></tr>';
    }).join('');
    h += '<section class="section" id="sec-queue" style="scroll-margin-top:120px">' + secHead('待審核', shown.length, sub.length) +
      '<div style="margin-bottom:10px">' + chipGroup('hplan', ui.hplan, planOpts(), '計畫篩選') + '</div>' +
      (shown.length ? table(['學生', '計畫', '項目', '送出時間（由舊到新）', '指導老師簽名', ''], rows) : '<div class="card"><div class="empty">' + (sub.length ? '這個計畫目前沒有待審核的項目' : '目前沒有待審核的項目') + '</div></div>') + '</section>';

    var rrows = ret.map(function (x) {
      var href = '#/review/' + encodeURIComponent(x.id);
      return '<tr class="click" data-href="' + href + '"><td>' + stuCell(x.student) + '</td><td>' + tag(x.plan.type) + '</td><td style="min-width:150px">' + esc(x.def.title) +
        '</td><td class="nowrap">' + esc(x.reviewedAt ? LX.fmtDateTime(x.reviewedAt) : '—') + '</td><td class="wrap" style="min-width:220px">' + esc(clip(returnReason(x), 30)) + '</td><td><a class="btn small" href="' + href + '">查看</a></td></tr>';
    }).join('');
    h += '<section class="section" id="sec-ret" style="scroll-margin-top:120px">' + secHead('退回待重送', ret.length) +
      (ret.length ? table(['學生', '計畫', '項目', '退回時間', '退回原因', ''], rrows) : '<div class="card"><div class="empty">目前沒有退回待重送的項目</div></div>') + '</section>';

    var orows = over.map(function (x) {
      var href = '#/student/' + encodeURIComponent(x.student.id), pendN = LX.pendingFor(x.plan.type, x.key).length;
      return '<tr class="click" data-href="' + href + '"><td>' + stuCell(x.student) + '</td><td>' + tag(x.plan.type) + '</td><td style="min-width:150px">' + esc(x.def.title) +
        '</td><td class="nowrap">' + esc(LX.fmtDate(x.def.due, true)) + '</td><td>' + stBadge(x) + '</td><td><div class="row" style="gap:6px;flex-wrap:nowrap">' +
        '<button type="button" class="btn small" data-act="remind" data-type="' + esc(x.plan.type) + '" data-key="' + esc(x.key) + '"' + (pendN ? '' : ' disabled') + '>提醒未繳者（' + pendN + '）</button>' +
        '<a class="btn small" href="' + href + '">查看</a></div></td></tr>';
    }).join('');
    h += '<section class="section" id="sec-over" style="scroll-margin-top:120px">' + secHead('逾期未交', over.length) +
      (over.length ? table(['學生', '計畫', '項目', '截止時間', '狀態', ''], orows) : '<div class="card"><div class="empty">目前沒有逾期未交的項目</div></div>') + '</section>';
    return { title: '待處理', html: h };
  }

  /* ---------- 學生名冊 ---------- */
  function matchStudent(s, rawQ, sm) {
    var q = String(rawQ || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!q) return true;
    var types = (sm ? sm.types : LX.db.plans.filter(function (p) { return p.studentId === s.id; }).map(function (p) { return p.type; }))
      .map(function (k) { var T = LX.PLAN_TYPES[k]; return T ? T.name + ' ' + T.short : ''; });
    var g = ['', '大一', '大二', '大三', '大四'][s.year] || '';
    var hay = [s.name, s.no, s.dept, s.year + '年級', s.year + ' 年級', g].concat(types).join(' ').toLowerCase();
    return hay.indexOf(q) >= 0 || q.split(' ').every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function filtersOn() { return !!(ui.stQ.trim() || ui.stPlan !== 'all' || ui.stState !== 'all'); }
  function filteredStudents() {
    return studentsList().filter(function (s) {
      var sm = summ(s.id);
      if (!matchStudent(s, ui.stQ, sm)) return false;
      if (ui.stPlan !== 'all' && sm.types.indexOf(ui.stPlan) < 0) return false;
      switch (ui.stState) {
        case 'pending': return sm.sub > 0;
        case 'returned': return sm.returned > 0;
        case 'overdue': return sm.overdue > 0;
        case 'done': return sm.total > 0 && sm.approved === sm.total;
        default: return true;
      }
    });
  }
  function studentTable() {
    var list = filteredStudents();
    var clearBtn = '<button type="button" class="btn small" data-act="stclear">清除篩選</button>';
    if (!list.length) {
      return '<div class="card"><div class="empty"><p>沒有符合條件的學生</p>' + (filtersOn() ? '<p class="faint" style="margin:6px 0 12px">可以換個關鍵字，或清除篩選看全部學生。</p>' + clearBtn : '') + '</div></div>';
    }
    var rows = list.map(function (s) {
      var sm = summ(s.id), pct = sm.total ? Math.round(sm.approved * 100 / sm.total) : 0, warn = [];
      if (sm.returned) warn.push(badge('danger', '需修改 ' + sm.returned));
      if (sm.overdue) warn.push(badge('danger', '逾期 ' + sm.overdue));
      return '<tr class="click" data-href="#/student/' + encodeURIComponent(s.id) + '"><td><a href="#/student/' + encodeURIComponent(s.id) + '" style="color:inherit;text-decoration:none">' + stuCell(s) + '</a></td>' +
        '<td class="nowrap">' + esc(dy(s)) + '</td><td><div class="row" style="gap:6px">' + sm.types.map(tag).join('') + '</div></td>' +
        '<td style="min-width:130px"><div class="num nowrap">' + sm.approved + '／' + sm.total + ' 已通過</div><div class="meter" style="width:100px;margin-top:6px"><div class="fill" style="width:' + pct + '%"></div></div></td>' +
        '<td>' + (sm.sub ? badge('info', String(sm.sub)) : '—') + '</td><td><div class="row" style="gap:6px">' + (warn.join('') || '—') + '</div></td>' +
        '<td class="nowrap">' + (sm.last ? esc(LX.fmtDateTime(new Date(sm.last))) : '—') + '</td></tr>';
    }).join('');
    return '<div class="row" style="margin-bottom:8px;gap:10px;min-height:36px"><span class="faint">顯示 ' + list.length + ' 位' + (filtersOn() ? '（共 ' + studentsList().length + ' 位）' : '') + '</span>' + (filtersOn() ? clearBtn : '') + '</div>' +
      table(['學生', '系級', '參與計畫', '完成度', '待審核', '提醒', '最近更新'], rows);
  }
  function viewStudents() {
    var stateOpts = [['all', '全部'], ['pending', '有待審核'], ['returned', '有退回'], ['overdue', '有逾期'], ['done', '全部通過']];
    var h = '<h1>學生名冊</h1><p class="muted" style="margin-top:4px">共 ' + studentsList().length + ' 位</p><div class="stack" style="margin-top:16px">' +
      '<input class="input" type="search" id="stq" data-act="stq" autocomplete="off" enterkeyhint="search" style="max-width:420px" placeholder="篩選：姓名、學號、系級或計畫" aria-label="篩選：姓名、學號、系級或計畫" value="' + esc(ui.stQ) + '">' +
      chipGroup('stplan', ui.stPlan, planOpts(), '計畫篩選') +
      chipGroup('ststate', ui.stState, stateOpts, '狀態篩選') +
      '<div id="stTable">' + studentTable() + '</div></div>';
    return { title: '學生名冊', html: h };
  }

  /* ---------- 學生頁 ---------- */
  function planInfo(p) {
    var T = LX.PLAN_TYPES[p.type], lines = [], mt = LX.mentorOf(p);
    if (mt && mt.name) lines.push((p.type === 'cross' ? '輔導老師：' : '指導老師：') + mt.name + (mt.title ? '（' + mt.title + '）' : ''));
    if (p.type === 'peer') lines.push('身分：' + (p.role || '—') + (p.topic ? '・科目：' + p.topic : ''));
    else if (p.type === 'common') lines.push((p.role ? '幹部類別：' + p.role : '') + (p.role && p.topic ? '・' : '') + (p.topic ? '社群職務：' + p.topic : ''));
    else if (p.category || p.topic) lines.push((p.category ? '類別：' + p.category : '') + (p.category && p.topic ? '・' : '') + (p.topic ? '主題：' + p.topic : ''));
    return { name: T.name, lines: lines };
  }
  function planLogLine(p, items) {
    if (!LX.PLAN_TYPES[p.type].log) return '';
    function hasLog(states) { return items.some(function (x) { return x.def.kind === 'log' && states.indexOf(x.state) >= 0; }); }
    var hasSubmittedLog = hasLog(['approved', 'submitted']), hasReturnedLog = hasLog(['returned']);
    var st = LX.planLogStats(p, ['approved', 'submitted']);
    var s = '可認列 ' + st.counted + ' 小時';
    if (st.tier) s += '・達 ' + st.tier[0] + ' 小時級距';
    if (st.logged !== st.counted) s += '（已送出登錄 ' + st.logged + ' 小時）';
    if (hasReturnedLog) {
      var rst = LX.planLogStats(p, ['returned']);
      s += '（另有需修改 ' + rst.logged + ' 小時暫不計入）';
    } else if (!hasSubmittedLog) {
      s += '（學習紀錄尚未送出）';
    }
    return s;
  }
  /* 匯入的勵學金：approvedAt 是活動日，核定日是辦公室按下通過的那天；本平台審核的兩者相同 */
  function okDay(a) { return !a.review ? LX.fmtDate(a.approvedAt) : (a.review === 'ok' && a.reviewedAt ? LX.fmtDate(a.reviewedAt) : '—'); }
  function actDay(a) { return a.review ? '<div class="faint">活動日 ' + esc(LX.fmtDate(a.approvedAt)) + '</div>' : ''; }
  function studentAwardsHtml(sid) {
    var list = LX.awardsFor(sid), acc = LX.accountOf(sid);
    var waitCnt = list.filter(function (a) { return a.review === 'pending'; }).length;
    var totalAmt = list.filter(function (a) { return a.review !== 'rejected' && a.review !== 'pending'; }).reduce(function (s, a) { return s + (a.amount || 0); }, 0);
    var paidAmt = list.filter(function (a) { return a.status && a.status.key === 'paid'; }).reduce(function (s, a) { return s + (a.amount || 0); }, 0);
    var pendCnt = list.filter(function (a) { return a.amount == null; }).length;
    var accHtml = acc
      ? '撥款帳戶：<b>' + esc(acc.bank) + '・帳號末四碼 <span class="num">' + esc(acc.last4) + '</span></b>' +
        (acc.holder ? '（戶名：' + esc(acc.holder) + '）' : '') + '・來源：' + esc(acc.source || '東海學生資訊網') +
        '・' + (acc.idOnFile === false ? '身分證字號：學生資訊網尚未建檔' : '身分證字號：由學生資訊網帶入（不顯示）')
      : '尚未從東海學生資訊網取得撥款帳戶';
    var h = '<section class="card flat"><div style="padding:16px;border-bottom:1px solid var(--line)">' +
      '<div class="row" style="justify-content:space-between;gap:10px"><h2>勵學金</h2>' +
      '<a class="btn small" href="#/payouts">前往勵學金撥款</a></div>' +
      '<p class="muted wrap" style="margin-top:8px">' + accHtml + '</p>' +
      '<p class="faint wrap" style="margin-top:4px">個人資料與撥款帳戶如有異動，請學生至東海學生資訊網更正。</p>' +
      (list.length ? '<p class="faint num" style="margin-top:6px">共 ' + list.length + ' 筆・已核定合計 ' + esc(LX.money(totalAmt)) +
        '（已入帳 ' + esc(LX.money(paidAmt)) + '）' + (pendCnt ? '・另有 ' + pendCnt + ' 筆待核定金額' : '') + (waitCnt ? '・另有 ' + waitCnt + ' 筆單位匯入待確認，未計入' : '') + '</p>' : '') +
      '</div>';
    if (!list.length) return h + '<div class="empty">目前尚無勵學金紀錄</div></section>';
    var rows = list.map(function (a) {
      return '<tr><td style="min-width:7.5em"><b>' + esc(a.facet) + '</b></td><td class="wrap" style="min-width:160px">' + esc(a.title) + actDay(a) + '</td>' +
        '<td class="nowrap">' + esc(okDay(a)) + '</td>' +
        '<td class="num nowrap">' + (a.amount != null ? '<b>' + esc(LX.money(a.amount)) + '</b>' : badge('warn', '待核定')) + '</td>' +
        '<td class="nowrap">' + esc(a.source) + '</td>' +
        '<td class="nowrap">' + badge(a.status.tone, a.status.label) + '</td></tr>';
    }).join('');
    return h + '<div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
      ['面向', '項目', '核定日期', '金額', '來源', '撥款狀態'].map(th).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div></section>';
  }
  function viewStudent(sid) {
    var s = LX.student(sid);
    if (!s) return { title: '找不到學生', html: msgPage('找不到這位學生', '請從名冊或搜尋重新選擇。', '#/students', '回學生名冊') };
    var plans = LX.db.plans.filter(function (p) { return p.studentId === sid; });
    var sm = summ(sid);
    var h = '<a class="crumb" href="#/students">' + ICON.back + '<span>學生名冊</span></a><h1>' + esc(s.name) + '</h1>' +
      '<p class="muted" style="margin-top:4px">' + esc(s.no) + '・' + esc(dy(s)) + '・<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></p>';
    function bd(tone, label, n) { return badge(n ? tone : 'neutral', label + ' ' + n); }
    h += '<div class="row" style="margin-top:12px">' + bd('ok', '已通過', sm.approved) + bd('info', '待審核', sm.sub) + bd('danger', '需修改', sm.returned) +
      bd('danger', '逾期', sm.overdue) + bd('neutral', '未繳', sm.todo) + (sm.unopen ? bd('neutral', '未開放', sm.unopen) : '') + '</div>';
    h += '<div class="stack" style="margin-top:20px">' + studentAwardsHtml(sid) + plans.map(function (p) {
      var items = LX.itemsOfPlan(p.id), info = planInfo(p), log = planLogLine(p, items);
      var rows = items.map(function (x) {
        var href = '#/review/' + encodeURIComponent(x.id);
        var btn = x.state === 'submitted' ? '<a class="btn small primary" href="' + href + '">審核</a>' : '<a class="btn small" href="' + href + '">查看</a>';
        var sb = shownSubmitted(x);
        var dueSub = (x.def.origDue ? '<div class="faint">已延長（原 ' + esc(LX.fmtDateTime(x.def.origDue)) + '）</div>' : '') +
          (!LX.isOpen(x) ? '<div class="faint">' + esc(LX.fmtDateTime(x.def.opens)) + ' 起開放繳交</div>' : '');
        return '<tr class="click" data-href="' + href + '"><td style="min-width:150px"><b>' + esc(x.def.title) + '</b><div class="faint">' + esc(x.def.stage) +
          (x.def.amount ? '・核發 ' + esc(LX.money(x.def.amount)) : '') + '</div></td><td>' + stBadge(x) + '</td>' +
          '<td class="nowrap">' + esc(LX.fmtDate(x.def.due)) + dueSub + '</td><td class="nowrap">' + (sb ? esc(LX.fmtDateTime(sb)) + (LX.isLate(x) ? ' ' + badge('warn', '逾期送出') : '') : '—') + '</td>' +
          '<td class="nowrap">' + (x.reviewedAt && (x.state === 'approved' || x.state === 'returned') ? esc(LX.fmtDateTime(x.reviewedAt)) : '—') + '</td><td>' + btn + '</td></tr>';
      }).join('');
      return '<section class="card flat"><div style="padding:16px;border-bottom:1px solid var(--line)"><div class="row" style="gap:10px">' + tag(p.type) + '<h2>' + esc(info.name) + '</h2></div>' +
        info.lines.map(function (l) { return '<p class="muted wrap" style="margin-top:6px">' + esc(l) + '</p>'; }).join('') +
        (log ? '<p style="margin-top:6px"><b>' + esc(log) + '</b></p>' : '') + '</div>' +
        '<div class="table-wrap" style="border:0;border-radius:0">' + '<table class="table"><thead><tr>' + ['項目', '狀態', '截止', '送出', '審核', ''].map(th).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div></section>';
    }).join('') + '</div>';
    return { title: s.name, html: h };
  }

  /* ---------- 審核頁 ---------- */
  function fileRow(name, sub, missing, file) {
    var pdf = /\.pdf$/i.test(name || '');
    if (missing) {
      return '<div class="file"><span class="ficon img" style="font-size:12px">—</span><div class="grow"><div class="fname">' + esc(name) + '</div><div class="faint">' + badge('danger', '未附') + '</div></div></div>';
    }
    var isSis = !!(file && file.source === '東海學生資訊網');
    var sisHtml = isSis ? '<div class="row" style="gap:6px;margin-top:4px">' + badge('ok', '學生資訊網帶入') + '<span class="faint wrap">官方資料，免核對</span></div>' : '';
    return '<div class="file"><span class="ficon' + (pdf ? '' : ' img') + '" style="font-size:12px">' + (pdf ? 'PDF' : 'IMG') + '</span><div class="grow"><div class="fname">' + esc(name) + '</div>' +
      (sub ? '<div class="faint wrap">' + esc(sub) + '</div>' : '') + sisHtml +
      '</div><button type="button" class="btn small" style="flex:none" data-act="preview" data-name="' + esc(name) + '"' + (isSis ? ' data-sis="1"' : '') + '>預覽</button></div>';
  }

  function fieldHtml(x, f) {
    var data = x.data || {}, v = data[f.key], out = '';
    function val(s) { return String(s == null ? '' : s).trim() ? '<div class="readonly-value">' + esc(s) + '</div>' : '<div class="readonly-value"><span class="faint">未填寫</span></div>'; }
    if (f.type === 'note') return '<div class="field"><div class="callout info">' + esc(f.text) + '</div></div>';
    if (f.type === 'agree') {
      var head = f.key === 'agree' ? '同意聲明' : '確認項目';
      return '<div class="field"><span class="label">' + head + '</span>' +
        (v ? '<div class="row" style="gap:6px;color:var(--ok);font-weight:600">' + ICON.check + '<span class="wrap">已勾選：' + esc(f.label) + '</span></div>'
           : '<div>' + badge('danger', '未勾選') + '</div><div class="faint wrap" style="margin-top:6px">' + esc(f.label) + '</div>') + '</div>';
    }
    out += '<div class="field"><span class="label">' + esc(f.label) + '</span>';
    if (f.type === 'date') {
      out += val(v ? v + '（' + LX.fmtDate(v) + '）' : '');
      if (x.def.after) {
        var prevIt = LX.itemsOfPlan(x.planId).filter(function (i) { return i.key === x.def.after; })[0];
        var prevD = prevIt && prevIt.state !== 'todo' && prevIt.state !== 'draft' ? (prevIt.data || {}).testDate : null;
        out += '<div class="row" style="margin-top:6px;gap:8px"><span class="faint">期初測驗日期：' +
          esc(prevD ? prevD + '（' + LX.fmtDate(prevD) + '）' : '尚未有送出紀錄') + '</span>' +
          (v && prevD ? (v <= prevD ? badge('warn', '與期初同日或更早，可能沒有重新施測') : badge('ok', '晚於期初，已重新施測')) : '') + '</div>';
      }
    } else if (f.type === 'textarea') {
      var n = LX.countChars(v);
      out += val(v) + '<div class="row" style="margin-top:6px;gap:8px">' + (f.min && n < f.min ? badge('warn', '不足 ' + f.min + ' 字') + '<span class="faint">目前 ' + n + ' 字</span>' : '<span class="faint">' + n + ' 字</span>') + '</div>';
    } else if (f.type === 'multi') {
      out += (v || []).length ? '<div class="row" style="gap:6px">' + v.map(function (o) { return '<span class="tag">' + esc(o) + '</span>'; }).join('') + '</div>' : '<div class="readonly-value"><span class="faint">未選擇</span></div>';
    } else if (f.type === 'rows') {
      var rows = v || [], okRows = rows.filter(function (r) { return f.cols.every(function (c) { return String(r[c.key] || '').trim(); }); }).length;
      out += rows.length ? '<div class="table-wrap"><table class="table"><thead><tr>' + f.cols.map(function (c) { return th(esc(c.label)); }).join('') + '</tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr>' + f.cols.map(function (c) {
            var shortCol = c.key === 'date' || c.key === 'level';
            return '<td class="' + (shortCol ? 'nowrap' : 'wrap') + '"' + (shortCol ? '' : ' style="min-width:150px"') + '>' + esc(r[c.key]) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="row" style="margin-top:6px;gap:8px">' + (f.min && okRows < f.min ? badge('warn', '完整填寫不足 ' + f.min + ' 項') : '') + '<span class="faint">共 ' + rows.length + ' 項' + (okRows !== rows.length ? '（完整 ' + okRows + ' 項）' : '') + '</span></div>' : '<div class="readonly-value"><span class="faint">未填寫</span></div>';
    } else if (f.type === 'files') {
      out += f.list.map(function (n) {
        var file = (x.files || []).filter(function (o) { return o.slot === n; })[0];
        return file ? fileRow(file.name, n + (fileKb(file) ? '・' + fileKb(file) : ''), false, file) : fileRow(n, '', true);
      }).join('');
    } else out += val(v);
    return out + '</div>';
  }

  function commonPreHtml(x) {
    var data = x.data || {}, defs = LX.FORMS.commonPre || [], notes = [], rows = [];
    defs.forEach(function (f) {
      if (f.type === 'note') notes.push(fieldHtml(x, f));
      else {
        var v = data[f.key];
        rows.push('<tr><td><b>' + esc(f.label) + '</b></td><td>' + (v ? esc(v) : '<span class="faint">未選擇</span>') + '</td></tr>');
      }
    });
    return notes.join('') + '<div class="field"><span class="label">八項共通職能前測評分</span>' +
      table(['共通職能指標', '自評程度'], rows.join('')) + '</div>';
  }

  function logHtml(x) {
    var st = LX.logStats(x.plan.type, x.log || [], x.def, x.plan.role), peer = LX.PLAN_TYPES[x.plan.type].log.mode === 'range';
    var entries = (x.log || []).slice().sort(function (a, b) { return (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')); });
    var third, h = '';
    if (x.def.approvedFrom) {
      var ad = LX.tw(x.def.approvedFrom), md = (ad.getUTCMonth() + 1) + '/' + ad.getUTCDate();
      h += '<div class="callout info" style="margin-bottom:14px;padding:10px 14px;font-size:14px"><b>申請通過日 ' + esc(md) + '</b>・通過日（' + esc(LX.fmtDate(x.def.approvedFrom)) + '）前的學習紀錄不予認列</div>';
    } else if (x.def.appPending) {
      h += '<div class="callout warn" style="margin-bottom:14px;padding:10px 14px;font-size:14px">申請通過後才能開始執行，通過前的時數不予認列。</div>';
    }
    if (peer) {
      var mm = Object.keys(st.months).sort().map(function (m) { return Number(m.slice(5)) + ' 月 ' + st.months[m].counted + ' 小時'; });
      third = '<div style="font-weight:600;line-height:1.4">' + (mm.length ? esc(mm.join('、')) : '—') + '</div><div class="faint">每月認列</div>';
    } else third = '<div class="stat">' + (st.tier ? st.tier[0] + '<small>小時級距</small>' : '—') + '</div><div class="faint">級距</div>';
    h += '<div class="stats" style="margin-bottom:14px"><div class="card"><div class="stat num">' + st.logged + '<small>小時</small></div><div class="faint">已登錄</div></div>' +
      '<div class="card"><div class="stat num">' + st.counted + '<small>小時</small></div><div class="faint">可認列</div></div><div class="card">' + third + '</div>' +
      '<div class="card"><div class="stat num" style="font-size:22px">' + esc(LX.money(st.amount)) + '</div><div class="faint">' + (peer ? '本項參考金額' : '參考金額') + '・依規定試算，以承辦核定為準</div></div></div>';
    if (st.issues.length) h += '<div class="callout warn" style="margin-bottom:14px"><ul style="margin:0;padding-left:18px">' + st.issues.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>';
    if (!entries.length) return h + '<div class="empty">尚未登錄任何紀錄</div>';
    return h + '<div class="table-wrap"><table class="table"><thead><tr>' + ['日期', '時數', '內容', '字數', '系統檢查'].map(th).join('') + '</tr></thead><tbody>' + entries.map(function (e) {
      var flags = st.rows[e.id] || [], beforeApp = !!(x.def.approvedFrom && e.date < x.def.approvedFrom), badRow = flags.length > 0 || beforeApp;
      var hrs = e.start && e.end ? e.start + '–' + e.end + '・' + LX.hoursOf(e) + 'h' : LX.hoursOf(e) + ' 小時';
      return '<tr' + (beforeApp ? ' class="danger"' : '') + (badRow ? ' style="background:color-mix(in srgb, var(--danger-soft) ' + (beforeApp ? '80%' : '55%') + ', transparent)"' : '') + '>' +
        '<td class="nowrap">' + esc(LX.fmtDate(e.date)) + (beforeApp ? '<div style="margin-top:4px">' + badge('danger', '不予認列') + '</div>' : '') + '</td><td class="nowrap">' + esc(hrs) + '</td>' +
        '<td class="wrap" style="min-width:220px">' + esc(e.text) + '</td><td class="num nowrap">' + LX.countChars(e.text) + '</td><td style="min-width:170px">' +
        (flags.length ? flags.map(function (m) { return '<div style="color:var(--danger);font-size:13px">' + esc(m) + '</div>'; }).join('') : (beforeApp ? badge('danger', '不予認列') : badge('ok', '符合'))) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  function wasWithdrawn(x) { return (x.thread || []).some(function (e) { return e.action === 'withdraw'; }); }

  function itemMetaHtml(x) {
    var d = x.def, h = '';
    if (d.origDue) {
      h += '<div class="callout info" style="margin-bottom:12px;padding:10px 14px;font-size:14px">收件已延長至 ' + esc(LX.fmtDate(d.due, true)) + '（原 ' + esc(LX.fmtDate(d.origDue, true)) + '）</div>';
    }
    if (!LX.isOpen(x)) {
      h += '<div class="callout warn" style="margin-bottom:12px;padding:10px 14px;font-size:14px">' + esc(LX.fmtDateTime(d.opens)) + ' 起開放繳交</div>';
    }
    if (d.hint) h += '<p class="faint wrap" style="margin-bottom:12px">' + esc(d.hint) + '</p>';
    if (d.url) {
      h += '<div style="margin-bottom:14px"><a class="btn small" href="' + esc(d.url) + '" target="_blank" rel="noopener">' +
        esc(d.url.indexOf('ucan') >= 0 ? '前往 UCAN 平台' : '開啟外部連結') + ' ' + ICON.ext + '</a></div>';
    }
    return h;
  }

  function contentHtml(x) {
    if (x.state === 'todo' || x.state === 'draft') {
      return '<div class="empty">' + (wasWithdrawn(x) ? '學生已撤回此項目修改中，重新送出後才會顯示最新繳交內容。' : '學生尚未送出此項目，送出後才會顯示繳交內容。') + '</div>';
    }
    var d = x.def;
    if (d.kind === 'form') {
      if (d.form === 'commonPre') return commonPreHtml(x);
      var out = LX.FORMS[d.form].map(function (f) { return fieldHtml(x, f); }).join('');
      if (d.form === 'practiceEval' || d.signComment) {
        var cmt = x.sign && String(x.sign.comment || '').trim();
        out += '<div class="field"><span class="label">指導老師評估與意見</span>' +
          (cmt ? '<div class="readonly-value">' + esc(cmt) + '</div>' : '<div class="readonly-value"><span class="faint">尚未填寫</span></div>') + '</div>';
      }
      return out;
    }
    if (d.kind === 'log') return logHtml(x);
    if (d.kind === 'upload') {
      return (x.files || []).length ? x.files.map(function (f) { return fileRow(f.name, fileKb(f), false, f); }).join('') : '<div>' + badge('danger', '未附檔案') + '</div>';
    }
    return '';
  }

  function tlInfo(t) {
    var by = t.by, a = t.action;
    if (a === 'sign') return { label: '指導老師簽名', tone: 'ok' };
    if (by === 'student') {
      return { label: a === 'resubmit' ? '學生修改後重新送出' : a === 'withdraw' ? '學生撤回修改' : a === 'comment' ? '學生留言' : '學生送出', tone: '' };
    }
    if (a === 'reopen') return { label: '勵學基金辦公室撤銷通過', tone: 'danger' };
    return { label: a === 'approve' ? '勵學基金辦公室通過' : a === 'return' ? '勵學基金辦公室 退回修改' : '勵學基金辦公室 留言', tone: a === 'approve' ? 'ok' : a === 'return' ? 'danger' : '' };
  }

  function reasonBtns(list, id, target) {
    return '<div class="chips" style="flex-direction:column;align-items:stretch;overflow:visible;margin-top:10px" role="group" aria-label="常用退回理由">' + list.map(function (r) {
      return '<button type="button" class="chipbtn" data-act="reason" data-id="' + esc(id) + '" data-target="' + target + '" data-text="' + esc(r) + '" style="white-space:normal;text-align:left;min-height:44px;padding:8px 14px;border-radius:12px">' + esc(r) + '</button>';
    }).join('') + '</div>';
  }

  function quickReasons(x) {
    var d = x.def, list;
    if (d.kind === 'log') {
      list = ['有一天超過每日時數上限，請分開登錄後重新送出', '部分紀錄內容不到 50 字，請補充當天實際進度'];
      if (d.approvedFrom) list.unshift('含申請通過日前的紀錄，通過前的時數不予認列，請移除後重送');
    } else if (d.form === 'ucanRound') {
      list = d.after
        ? ['期末測驗日期未晚於期初，請重新施測並上傳最新報告', 'UCAN 三項測驗結果 PDF 不完整，請補齊後重新送出']
        : ['UCAN 三項測驗結果 PDF 不完整，請補齊後重新送出', '請確認報告上的測驗日期與上傳檔案一致'];
    } else if (d.form === 'liberalEval') {
      list = ['博雅認證活動未滿 8 堂或含不列入認列的課程，請修正後重送', '心得字數未達 500 字，請補充後重新送出'];
    } else if (d.form === 'commonApp' || d.form === 'commonPre' || d.form === 'commonEval') {
      list = ['資料或推薦評語附件尚未齊全，請確認後重新送出'];
    } else if (d.kind === 'form') {
      list = ['心得字數未達 500 字，請補充後重新送出', '學習項目請具體寫出老師如何協助與預期成效'];
    } else if (d.kind === 'upload') {
      list = ['檔案畫面不清楚，請重新掃描或拍照後上傳', '缺少必要的佐證文件，請補齊後重新送出'];
    } else {
      list = ['請先完成 UCAN 測驗與線上學習輔導單後再勾選送出'];
    }
    if (d.sup && LX.signStatus(x) !== 'valid') {
      list.unshift('指導老師簽名與目前內容不符，請指導老師重新簽名後再送出');
    }
    return list;
  }

  function judgeHtml(x) {
    var id = x.id, h = '<div class="card">';
    var st = x.state;
    if (st === 'submitted') {
      var jv = dv('j:' + id);
      var reasons = quickReasons(x);
      reasons.push('內容尚未完整，請依規定補充後重新送出');
      if (x.def.sup && LX.signStatus(x) !== 'valid') {
        h += '<div class="callout warn" style="margin-bottom:12px;padding:10px 12px;font-size:13.5px">' +
          (LX.signStatus(x) === 'stale' ? '此項目簽名後內容曾有修改，簽名雜湊不一致，建議退回請學生重新取得簽名。' : '此項目缺少有效的指導老師簽名，建議退回請學生補簽。') + '</div>';
      }
      h += '<div class="field"><label class="label" for="jtext">給學生的話（退回時必填）</label><textarea class="textarea" id="jtext" data-draft="j:' + esc(id) + '">' + esc(jv) + '</textarea>' +
        counterHtml('jCount', jv, '退回時必填') + '</div>' +
        reasonBtns(reasons, id, 'jtext') +
        '<div style="display:flex;gap:8px;margin-top:14px"><button type="button" class="btn danger" id="btnReturn" data-act="return" data-id="' + esc(id) + '" style="flex:1"' + (reasonOk(jv) ? '' : ' disabled') + '>退回修改</button>' +
        '<button type="button" class="btn ok" data-act="approve" data-id="' + esc(id) + '" style="flex:1;color:var(--on-brand)">通過</button></div>';
    } else if (st === 'approved') {
      h += '<div class="callout ok">已通過・' + esc(x.reviewedAt ? LX.fmtDateTime(x.reviewedAt) : '') + '</div>' +
        '<details class="rej" style="margin-top:10px"><summary class="btn small" style="list-style:none">撤銷通過</summary>' +
        '<div class="field" style="margin-top:10px"><label class="label" for="reopenWhy">撤銷原因（學生看得到）</label>' +
        '<p class="help">會回到「審核中」，並收回因此核定、還沒排入批次的勵學金。' + (x.key === 'app' && LX.PLAN_TYPES[x.plan.type].log ? '直接恢復通過會沿用原本的通過日；若改成退回，學生重送後要用新的通過日重新起算時數。' : '') + '</p>' +
        '<input class="input" type="text" id="reopenWhy" maxlength="200" data-draft="ro:' + esc(id) + '" value="' + esc(dv('ro:' + id)) + '"></div>' +
        '<button type="button" class="btn small danger" style="margin-top:8px" data-act="reopen" data-id="' + esc(id) + '">確定撤銷</button></details>';
    } else if (st === 'returned') {
      h += '<div class="callout danger"><div style="font-weight:600">已退回，等待學生修改</div>' + (returnReason(x) ? '<div class="wrap" style="margin-top:6px;white-space:pre-wrap">' + esc(returnReason(x)) + '</div>' : '') + '</div>';
    } else {
      h += '<p class="muted">' + (wasWithdrawn(x) ? '學生已撤回修改中' : '學生尚未送出') + '</p>';
    }
    return h + '</div>';
  }

  function signBlockHtml(x) {
    var mt = LX.mentorOf(x.plan), label = x.plan.type === 'cross' ? '輔導老師簽名' : '指導老師簽名';
    if (x.state === 'todo' || x.state === 'draft') {
      return '<div class="card"><h3 style="margin-bottom:8px">' + label + '</h3>' +
        (mt && mt.name ? '<div class="muted wrap">' + esc(mt.name) + (mt.title ? '・' + esc(mt.title) : '') + '</div>' : '') +
        '<div class="faint" style="margin-top:6px">學生尚未送出此項目</div></div>';
    }
    var sg = x.sign || null, ss = LX.signStatus(x);
    var nm = (sg && sg.name) || (mt && mt.name) || '未填姓名';
    var ti = (sg && sg.title) || (mt && mt.title) || '';
    var safeImg = sg && /^data:image\/(png|svg\+xml)/.test(String(sg.img || '')) ? sg.img : '';
    var cmt = sg && String(sg.comment || '').trim();
    var h = '<div class="card" data-sign-status="' + esc(ss) + '"><h3 style="margin-bottom:10px">' + label + '</h3>' +
      '<div class="sign-img-box" style="background:#ffffff;border:1px solid var(--line);border-radius:var(--r-sm);padding:10px 12px;min-height:72px;display:flex;align-items:center;justify-content:center">' +
      (safeImg ? '<img src="' + esc(safeImg) + '" alt="' + esc(nm) + ' 簽名" style="max-width:100%;max-height:92px;display:block">' : '<span style="color:#7a7468;font-size:13px">無簽名圖檔</span>') +
      '</div>' +
      '<div class="wrap" style="margin-top:10px"><b>' + esc(nm) + '</b>' + (ti ? ' <span class="muted">・' + esc(ti) + '</span>' : '') + '</div>' +
      '<div class="faint wrap" style="margin-top:4px">簽名時間：' + esc(sg && sg.at ? LX.fmtDate(sg.at, true) : '—') +
      '・方式：' + esc(sg && sg.method ? sg.method : '—') +
      '・裝置：' + esc(sg && sg.device ? sg.device : '未記錄') + '</div>' +
      '<div style="margin-top:8px"><div class="faint">評語</div>' +
      (cmt ? '<div class="readonly-value" style="margin-top:4px;font-size:14px">' + esc(cmt) + '</div>'
           : '<div class="faint" style="margin-top:2px">（無評語）</div>') + '</div>';
    var curH8 = esc(LX.contentHash(x).slice(0, 8));
    var sigH8 = esc(String((sg && sg.hash) || '').slice(0, 8));
    var h8 = sigH8 || curH8;
    h += '<div class="row" style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line);justify-content:space-between;gap:8px">' +
      (ss === 'valid'
        ? badge('ok', '簽名後內容未變動') + '<code style="font:12.5px var(--mono);background:var(--sunken);padding:3px 7px;border-radius:4px;color:var(--ink-2)">' + h8 + '</code>'
        : ss === 'stale'
          ? badge('danger', '簽名與目前內容不符') + '<code style="font:12.5px var(--mono);background:var(--sunken);padding:3px 7px;border-radius:4px;color:var(--danger)">' + h8 + '</code>'
          : badge('danger', '尚未取得指導老師簽名')) +
      '</div>' +
      (ss === 'stale'
        ? '<div class="callout danger wrap" style="margin-top:10px;padding:10px 12px;font-size:13px">簽名時雜湊 <code style="font:12px var(--mono)">' + sigH8 + '</code> 與目前內容雜湊 <code style="font:12px var(--mono)">' + curH8 + '</code> 不一致，代表簽名後內容曾被修改。</div>'
        : '') +
      '</div>';
    return h;
  }

  function sideHtml(x) {
    var id = x.id, s = x.student, mt = LX.mentorOf(x.plan), h = '';
    // 1. 學生小卡
    var others = LX.itemsOfStudent(s.id).filter(function (o) { return o.id !== id && o.state === 'submitted'; }).length;
    h += '<div class="card"><a href="#/student/' + encodeURIComponent(s.id) + '" style="font-weight:700;font-size:18px;color:var(--ink)">' + esc(s.name) + '</a>' +
      '<div class="muted" style="margin-top:4px">' + esc(s.no) + '・' + esc(dy(s)) + '</div>' +
      (mt && mt.name ? '<div class="muted wrap" style="margin-top:4px">' + (x.plan.type === 'cross' ? '輔導老師：' : '指導老師：') + esc(mt.name) + (mt.title ? '（' + esc(mt.title) + '）' : '') + '</div>' : '') +
      '<div class="faint" style="margin-top:8px">' +
      (others ? '這位學生還有 ' + others + ' 項待審' : '這位學生沒有其他待審的項目') + '</div></div>';
    // 2. 指導老師簽名
    if (x.def.sup) h += signBlockHtml(x);
    // 3. 判斷
    h += judgeHtml(x);
    // 4. 往來紀錄
    var th2 = (x.thread || []).filter(function (e) { return !e.hidden; }).slice().sort(function (a, b) { return ms(a.at) - ms(b.at); });
    h += '<div class="card"><h3 id="tlHead" style="margin-bottom:12px">往來紀錄</h3>' + (th2.length ? '<ul class="timeline">' + th2.map(function (e) {
      var i = tlInfo(e);
      return '<li' + (i.tone ? ' class="' + i.tone + '"' : '') + '><div class="tl-head"><b style="color:var(--ink)">' + esc(i.label) + '</b>・' + esc(LX.fmtDateTime(e.at)) + '</div>' + (e.text ? '<div class="tl-text">' + esc(e.text) + '</div>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="faint" style="margin-bottom:12px">還沒有往來紀錄</p>') +
      '<div class="field" style="margin-top:8px"><label class="label sr-only" for="ctext">留言</label><textarea class="textarea" id="ctext" style="min-height:80px" placeholder="留言給學生" data-draft="c:' + esc(id) + '">' + esc(dv('c:' + id)) + '</textarea></div>' +
      '<div style="margin-top:8px;text-align:right"><button type="button" class="btn small" id="btnComment" data-act="comment" data-id="' + esc(id) + '"' + (dv('c:' + id).trim() ? '' : ' disabled') + '>留言</button></div></div>';
    return h;
  }

  function pagerHtml(q, idx) {
    if (idx >= 0) {
      var off = ' style="opacity:.35;cursor:not-allowed" disabled';
      return '<div class="pager"><span class="muted num" style="margin-right:4px">第 ' + (idx + 1) + '／' + q.length + ' 份</span>' +
        '<button type="button" class="iconbtn" data-act="prev" aria-label="上一份"' + (idx === 0 ? off : '') + '>' + ICON.left + '</button>' +
        '<button type="button" class="iconbtn" data-act="next" aria-label="下一份"' + (idx === q.length - 1 ? off : '') + '>' + ICON.right + '</button></div>';
    }
    return q.length ? '<div class="pager"><button type="button" class="btn small" data-act="next">下一份待審（共 ' + q.length + ' 份）</button></div>' : '';
  }

  function viewReview(id) {
    var q = queue();
    if (ui.done && ui.done.id === id && !q.length) {
      return { title: '這一批都審完了', html: '<div class="card" style="max-width:560px;margin:24px auto"><div class="empty">' + emptyIllu('done') + '<h2>這一批都審完了</h2><p class="muted" style="margin:8px 0 18px">目前沒有其他需要審核的項目，辛苦了。</p>' +
        '<div class="row" style="justify-content:center;gap:10px"><a class="btn primary" href="#/">回待處理</a><button type="button" class="btn" data-act="seedone">查看剛才的項目</button></div></div></div>' };
    }
    if (ui.done && q.length) ui.done = null;
    var x = LX.item(id);
    if (!x) return { title: '找不到項目', html: msgPage('找不到這個項目', '項目可能已被移除。', '#/', '回待處理') };
    var idx = -1;
    ui.seen = { id: id, at: x.submittedAt };   // 承辦看到的是哪一次送出，按通過或退回時要對得上
    q.forEach(function (o, i) { if (o.id === id) idx = i; });
    var s = x.student, sb = shownSubmitted(x), late = sb && LX.isLate(x), T = LX.PLAN_TYPES[x.plan.type];
    var subStatus = sb ? esc(LX.fmtDateTime(sb)) + ' 送出' : (wasWithdrawn(x) ? '學生已撤回修改中' : '尚未送出');
    var h = '<div class="row" style="justify-content:space-between;margin-bottom:8px"><a class="crumb" href="#/student/' + encodeURIComponent(s.id) + '">' + ICON.back + '<span>' + esc(s.name) + '</span></a>' + pagerHtml(q, idx) + '</div>';
    h += '<div class="review"><div class="card"><div class="row" style="gap:8px;margin-bottom:8px">' + tag(x.plan.type) + stBadge(x) + (late ? badge('warn', '逾期送出') : '') +
      (x.def.amount ? badge('neutral', '通過核發 ' + LX.money(x.def.amount)) : '') + '</div>' +
      '<h2 class="wrap">' + esc(T.name) + '・' + esc(x.def.title) + '</h2><p class="muted" style="margin:4px 0 14px">' + esc(s.name) + '・' + subStatus + '・截止 ' + esc(LX.fmtDate(x.def.due, true)) + '</p>' +
      itemMetaHtml(x) + contentHtml(x) + '</div><aside class="side stack"' + (mqWide.matches ? ' style="max-height:calc(100vh - var(--top) - 32px);overflow-y:auto"' : '') + '>' + sideHtml(x) + '</aside></div>';
    return { title: s.name + '・' + x.def.title, html: h };
  }

  /* ---------- 公告管理 ---------- */
  function viewNotices() {
    var list = LX.notices();
    var h = '<div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px">' +
      '<div><h1>公告管理</h1><p class="muted" style="margin-top:4px">共 ' + list.length + ' 則公告・置頂公告顯示於最上方</p></div>' +
      '<button type="button" class="btn primary" data-act="newNotice">發布公告</button></div>';
    if (!list.length) {
      return { title: '公告管理', html: h + '<div class="card" style="margin-top:16px"><div class="empty">' + emptyIllu('notice') + '<div class="empty-title">目前還沒有公告</div><div class="empty-sub">按右上角「發布公告」即可向學生推播最新消息。</div></div></div>' };
    }
    var rows = list.map(function (n) {
      var st = LX.noticeStats(n), pct = st.total ? Math.round(st.read * 100 / st.total) : 0, rl = refLabel(n.ref);
      return '<li><a class="list-row" href="#/notice/' + encodeURIComponent(n.id) + '"><div class="main">' +
        '<div class="row" style="gap:6px;margin-bottom:4px">' + (n.pinned ? badge('ok', '置頂') : '') + catBadge(n.cat) +
        (rl ? '<span class="faint wrap">連結：' + esc(rl) + '</span>' : '') + '</div>' +
        '<div class="title">' + esc(n.title) + '</div>' +
        '<div class="row" style="gap:6px 14px;margin-top:6px"><span class="meta" style="margin:0">' + esc(LX.fmtDateTime(n.at)) + '・對象：' + esc(audienceText(n)) + '</span>' +
        '<span class="row" style="gap:8px"><span class="faint num nowrap">已讀 ' + st.read + '／' + st.total + '</span>' +
        '<span class="meter" style="display:inline-block;width:72px;height:6px;flex:none"><span class="fill" style="width:' + pct + '%"></span></span></span></div>' +
        '</div><span class="chev">' + ICON.right + '</span></a></li>';
    }).join('');
    return { title: '公告管理', html: h + '<ul class="list" style="margin-top:16px">' + rows + '</ul>' };
  }

  function viewNotice(id) {
    var n = LX.notice(id);
    if (!n) return { title: '找不到公告', html: msgPage('找不到這則公告', '公告可能已被刪除，請回到公告列表查看。', '#/notices', '回公告列表') };
    var st = LX.noticeStats(n), pct = st.total ? Math.round(st.read * 100 / st.total) : 0, rl = refLabel(n.ref);
    var h = '<a class="crumb" href="#/notices">' + ICON.back + '<span>公告管理</span></a>' +
      '<div class="card"><div class="row" style="gap:6px">' + (n.pinned ? badge('ok', '置頂') : '') + catBadge(n.cat) + '</div>' +
      '<h1 class="wrap" style="margin-top:10px">' + esc(n.title) + '</h1>' +
      '<p class="muted wrap" style="margin-top:6px">發布時間：' + esc(LX.fmtDate(n.at, true)) +
      (n.editedAt ? '（' + esc(LX.fmtDateTime(n.editedAt)) + ' 已編輯）' : '') + '・對象：' + esc(audienceText(n)) + '</p>' +
      (rl ? '<p class="faint wrap" style="margin-top:4px">連到應繳項目：' + esc(rl) + '</p>' : '') +
      '<div class="row" style="gap:10px;margin-top:14px;padding:10px 12px;background:var(--raised);border-radius:var(--r-sm)">' +
      '<span class="num" style="font-weight:600">已讀 ' + st.read + '／' + st.total + '</span>' +
      '<div class="meter" style="flex:1;min-width:72px;max-width:220px;height:6px"><div class="fill" style="width:' + pct + '%"></div></div>' +
      '<span class="faint num">' + pct + '%</span></div>' +
      '<div style="margin-top:18px;padding-top:18px;border-top:1px solid var(--line);line-height:1.75">' + noticeBodyHtml(n.body) + '</div>' +
      '<div class="row" style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line);justify-content:space-between;gap:8px">' +
      '<div class="row" style="gap:8px"><button type="button" class="btn" data-act="editNotice" data-id="' + esc(n.id) + '">編輯</button>' +
      '<button type="button" class="btn" data-act="pinNotice" data-id="' + esc(n.id) + '">' + (n.pinned ? '取消置頂' : '置頂') + '</button></div>' +
      '<button type="button" class="btn danger" data-act="delNotice" data-id="' + esc(n.id) + '">刪除</button></div></div>';
    return { title: n.title, html: h };
  }

  /* ---------- 活動資訊管理 ---------- */
  function actFacetText(o) {
    var f = (o && o.facet) || '勵學基金';
    return f === '博雅認證' && o && o.level ? f + ' ' + o.level : f;
  }
  function actFacetTag(o) {
    var tone = ACT_FACET_TONE[(o && o.facet) || ''] || '';
    return '<span class="tag' + (tone ? ' ' + tone : '') + '">' + esc(actFacetText(o)) + '</span>';
  }
  function actStateBadge(st) {
    if (st === 'ongoing') return badge('info', '進行中');
    if (st === 'closed') return badge('warn', '報名已截止');
    if (st === 'past') return badge('neutral', '已結束');
    return badge('ok', '報名中');
  }
  function fmtActTime(o) {
    if (!o || !o.start) return '—';
    var s = LX.fmtDate(o.start, true);
    if (!o.end || o.end === o.start) return s;
    if (LX.isoDay(o.start) === LX.isoDay(o.end)) {
      var ed = LX.tw(o.end), eh = ed.getUTCHours(), em = ed.getUTCMinutes();
      return s + '–' + (eh < 10 ? '0' : '') + eh + ':' + (em < 10 ? '0' : '') + em;
    }
    return s + ' – ' + LX.fmtDate(o.end, true);
  }
  function actTargetText(o) {
    if (o && o.forTypes && o.forTypes.length) return o.forTypes.map(planLabel).join('、');
    return '全部勵學生';
  }
  function calcActivityReach() {
    var rel = {}, all = {};
    (LX.db.students || []).forEach(function (s) {
      LX.activitiesFor(s.id).forEach(function (a) {
        all[a.id] = (all[a.id] || 0) + 1;
        if (a.relevant) rel[a.id] = (rel[a.id] || 0) + 1;
      });
    });
    return { rel: rel, all: all };
  }
  function actReachText(o, reach) {
    if (o && o.forTypes && o.forTypes.length) return '推薦給 ' + ((reach.rel && reach.rel[o.id]) || 0) + ' 位學生';
    return '全部 ' + ((reach.all && reach.all[o.id]) || 0) + ' 位';
  }
  function actRowHtml(o, reach) {
    var st = LX.activityState(o);
    var urlHtml = o.regUrl && /^https:\/\//.test(o.regUrl)
      ? '<div class="faint wrap" style="margin-top:3px"><a href="' + esc(o.regUrl) + '" target="_blank" rel="noopener">報名連結</a></div>'
      : '';
    return '<tr data-act-id="' + esc(o.id) + '">' +
      '<td class="nowrap"><div>' + esc(fmtActTime(o)) + '</div><div style="margin-top:4px">' + actStateBadge(st) + '</div></td>' +
      '<td class="wrap" style="min-width:170px"><b>' + esc(o.title) + '</b>' +
      (o.reward ? '<div class="muted wrap" style="font-size:13px;margin-top:3px">認列：' + esc(o.reward) + '</div>' : '') +
      (o.desc ? '<div class="faint wrap" style="margin-top:2px">' + esc(o.desc) + '</div>' : '') +
      urlHtml + '</td>' +
      '<td class="wrap" style="min-width:92px">' + esc(o.unit || '—') + '</td>' +
      '<td class="nowrap">' + actFacetTag(o) + '</td>' +
      '<td class="wrap" style="min-width:96px">' + esc(o.place || '—') +
      (o.quota ? '<div class="faint num" style="margin-top:2px">名額 ' + o.quota + ' 人</div>' : '') + '</td>' +
      '<td class="nowrap">' + (o.regDeadline ? esc(LX.fmtDate(o.regDeadline, true)) : '<span class="faint">—</span>') + '</td>' +
      '<td style="min-width:116px"><div class="wrap">' + esc(actTargetText(o)) + '</div>' +
      '<div class="faint num" style="margin-top:2px">' + esc(actReachText(o, reach)) + '</div></td>' +
      '<td><button type="button" class="btn small danger" data-act="delActivity" data-id="' + esc(o.id) + '">刪除</button></td></tr>';
  }
  function viewActivities() {
    var list = LX.activities().slice().sort(function (a, b) {
      return String(a.start).localeCompare(String(b.start)) || String(a.end || '').localeCompare(String(b.end || ''));
    });
    var active = [], past = [];
    list.forEach(function (o) {
      if (LX.activityState(o) === 'past') past.push(o);
      else active.push(o);
    });
    var reach = calcActivityReach();
    var heads = ['日期', '活動名稱', '主辦單位', '面向', '地點', '報名截止', '推薦對象', ''];
    var h = '<div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px">' +
      '<div style="min-width:0;flex:1 1 220px"><h1>活動資訊管理</h1>' +
      '<p class="muted wrap" style="margin-top:4px">共 ' + list.length + ' 場活動・未結束 ' + active.length + ' 場、已結束 ' + past.length + ' 場</p></div>' +
      '<button type="button" class="btn primary" data-act="newActivity">新增活動</button></div>' +
      '<div class="callout info wrap" style="margin-top:14px;padding:10px 14px;font-size:13.5px">' + esc(ACT_API_NOTE) + '</div>';
    h += '<section class="section" style="margin-top:18px">' + secHead('未結束的活動', active.length) +
      (active.length
        ? table(heads, active.map(function (o) { return actRowHtml(o, reach); }).join(''))
        : '<div class="card"><div class="empty">目前沒有未結束的活動</div></div>') + '</section>';
    h += '<details class="card flat" id="pastActs" style="margin-top:20px"' + (ui.pastActOpen ? ' open' : '') + '>' +
      '<summary style="padding:14px 16px;min-height:48px;cursor:pointer;font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:10px">' +
      '<span>已結束的活動</span><span class="faint num">' + past.length + ' 場</span></summary>' +
      (past.length
        ? '<div style="border-top:1px solid var(--line)"><div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
          heads.map(th).join('') + '</tr></thead><tbody>' +
          past.map(function (o) { return actRowHtml(o, reach); }).join('') +
          '</tbody></table></div></div>'
        : '<div class="empty" style="border-top:1px solid var(--line)">目前沒有已結束的活動</div>') +
      '</details>';
    return { title: '活動資訊管理', html: h };
  }

  /* ---------- 收件設定 ---------- */
  function viewDeadlines() {
    var h = '<h1>收件設定</h1><p class="muted" style="margin-top:4px">依計畫檢視各應繳項目的截止時間、開放時間與繳交人數；可延長截止並同步公告，或一鍵提醒未繳學生。</p>';
    h += '<div class="stack" style="margin-top:18px">' + TYPES.map(function (type) {
      var T = LX.PLAN_TYPES[type], defs = LX.ITEM_DEFS[type] || [];
      var pCount = LX.db.plans.filter(function (p) { return p.type === type; }).length;
      var rows = defs.map(function (def) {
        var info = LX.dueInfo(type, def.key);
        var allForKey = LX.db.items.filter(function (i) { var p = LX.plan(i.planId); return p && p.type === type && i.key === def.key; });
        var totalCnt = allForKey.length, pendCnt = LX.pendingFor(type, def.key).length;
        var subCnt = allForKey.filter(function (i) { return i.state === 'submitted' || i.state === 'approved'; }).length;
        var isOp = !def.opens || LX.toDate(def.opens) <= LX.NOW;
        var pendHtml = !isOp
          ? '<span class="faint">尚未開放</span>'
          : (pendCnt ? badge(LX.toDate(info.due) < LX.NOW ? 'danger' : 'warn', pendCnt + ' 人') : '<span class="faint">0 人</span>');
        return '<tr><td style="min-width:160px"><b>' + esc(def.title) + '</b><div class="faint">' + esc(def.stage) + '</div></td>' +
          '<td class="nowrap">' + esc(LX.fmtDate(info.due, true)) + (info.extended ? ' ' + badge('info', '原 ' + LX.fmtDateTime(info.origDue)) : '') + '</td>' +
          '<td class="nowrap">' + (def.opens ? esc(LX.fmtDate(def.opens, true)) + (!isOp ? ' ' + badge('neutral', '尚未開放') : '') : '—') + '</td>' +
          '<td class="num nowrap">' + subCnt + '／' + totalCnt + '</td>' +
          '<td class="nowrap">' + pendHtml + '</td>' +
          '<td><div class="row" style="gap:6px;flex-wrap:nowrap">' +
          '<button type="button" class="btn small" data-act="extend" data-type="' + esc(type) + '" data-key="' + esc(def.key) + '">延長</button>' +
          (info.extended ? '<button type="button" class="btn small danger" data-act="cleardue" data-type="' + esc(type) + '" data-key="' + esc(def.key) + '">恢復原截止</button>' : '') +
          '<button type="button" class="btn small" data-act="remind" data-type="' + esc(type) + '" data-key="' + esc(def.key) + '"' + (pendCnt ? '' : ' disabled') + '>提醒未繳者（' + pendCnt + '）</button>' +
          '</div></td></tr>';
      }).join('');
      return '<section class="card flat"><div style="padding:16px;border-bottom:1px solid var(--line);display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between">' +
        '<div class="row" style="gap:10px">' + tag(type) + '<h2>' + esc(T.name) + '</h2></div><span class="faint num">參與學生 ' + pCount + ' 位</span></div>' +
        '<div class="table-wrap" style="border:0;border-radius:0"><table class="table"><thead><tr>' +
        ['項目', '目前截止', '開放時間', '已送出／應繳', '未繳人數', ''].map(th).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div></section>';
    }).join('') + '</div>';
    return { title: '收件設定', html: h };
  }

  /* ---------- 勵學金撥款 ---------- */
  function batchProgressHtml(b) {
    var st = b.status, isSent = st === 'sent' || st === 'paid', isPaid = st === 'paid';
    var steps = [
      { label: '草稿', done: true, cur: st === 'draft', time: b.createdAt ? LX.fmtDateTime(b.createdAt) : '—' },
      { label: '最後確認・送出納組', done: isSent, cur: st === 'sent', time: b.sentAt ? LX.fmtDateTime(b.sentAt) : '待確認送出' },
      { label: '已入帳', done: isPaid, cur: st === 'paid', time: b.paidAt ? LX.fmtDate(b.paidAt) : '待入帳' }
    ];
    var barColor = isPaid ? 'var(--ok)' : 'var(--brand)';
    return '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px" role="group" aria-label="撥款進度">' +
      steps.map(function (s, idx) {
        return '<div style="min-width:0">' +
          '<div style="height:6px;border-radius:var(--r-pill);background:' + (s.done ? barColor : 'var(--sunken)') + '"></div>' +
          '<div style="margin-top:6px;font-size:13px;font-weight:' + (s.cur ? '700' : (s.done ? '600' : '400')) + ';color:' + (s.done ? 'var(--ink)' : 'var(--ink-3)') + '">' + (idx + 1) + '. ' + esc(s.label) + '</div>' +
          '<div class="num wrap" style="font-size:12px;color:var(--ink-3);margin-top:2px">' + esc(s.time) + '</div></div>';
      }).join('') + '</div>' +
      (b.confirm ? '<div class="faint wrap" style="margin-top:8px">已確認 ' + b.confirm.count + ' 筆、' + esc(LX.money(b.confirm.total)) + (b.confirm.note ? '・備註：' + esc(b.confirm.note) : '') + '</div>' : '');
  }

  function viewPayouts() {
    var all = LX.awards(), bList = LX.batches(), bMap = {};
    bList.forEach(function (b) { bMap[b.id] = b; });
    var toReview = all.filter(function (a) { return !a.batchId && a.review === 'pending'; });
    var rejected = all.filter(function (a) { return a.review === 'rejected'; });
    var revMap = {};
    toReview.forEach(function (a) { revMap[a.id] = 1; });
    Object.keys(ui.revSel).forEach(function (k) { if (!revMap[k]) delete ui.revSel[k]; });
    var pendAmt = all.filter(function (a) { return !a.batchId && a.amount == null && a.review !== 'rejected'; });
    var ready = all.filter(LX.payable);
    var readyMap = {};
    ready.forEach(function (a) { readyMap[a.id] = 1; });
    Object.keys(ui.paySel).forEach(function (k) { if (!readyMap[k]) delete ui.paySel[k]; });
    var readySum = ready.reduce(function (s, a) { return s + (a.amount || 0); }, 0);
    var sentList = all.filter(function (a) { return a.batchId && bMap[a.batchId] && bMap[a.batchId].status === 'sent'; });
    var sentSum = sentList.reduce(function (s, a) { return s + (a.amount || 0); }, 0);
    var draftBatches = bList.filter(function (b) { return b.status === 'draft'; }).length;
    var draftList = all.filter(function (a) { return a.batchId && bMap[a.batchId] && bMap[a.batchId].status === 'draft'; });
    var draftSum = draftList.reduce(function (s, a) { return s + (a.amount || 0); }, 0);
    var paidList = all.filter(function (a) { return a.batchId && bMap[a.batchId] && bMap[a.batchId].status === 'paid'; });
    var paidSum = paidList.reduce(function (s, a) { return s + (a.amount || 0); }, 0);

    var sisPayoutNote = '出納清冊所需的身分證字號與完整帳號，正式版由後端產生清冊時向東海學生資訊網即時查詢，不在本平台留存；示範版只匯出帳戶末四碼。';
    var h = '<h1>勵學金撥款</h1><p class="muted" style="margin-top:4px">流程：各單位匯入的認列先由辦公室確認 → 核定金額 → 勾選建立撥款批次（可分批，也可學期末一次）→ 最後確認後整批送交出納組 → 登錄入帳日期。撥款帳戶與身分證字號由東海學生資訊網帶入（畫面只顯示帳戶末四碼，資料有誤請學生至學生資訊網更正）。</p>';
    h += '<div class="stats" style="margin-top:16px">' +
      '<div class="card"><div class="stat num">' + toReview.length + '<small>筆</small></div><div class="muted">單位匯入待確認</div><div class="faint num">' + esc(LX.money(toReview.reduce(function (s, a) { return s + (a.amount || 0); }, 0))) + '</div></div>' +
      '<div class="card"><div class="stat num">' + ready.length + '<small>筆</small></div><div class="muted">待排入批次</div><div class="faint num">' + esc(LX.money(readySum)) + '</div></div>' +
      '<div class="card"><div class="stat num">' + pendAmt.length + '<small>筆</small></div><div class="muted">金額待核定</div><div class="faint">博雅、共通職能</div></div>' +
      '<div class="card"><div class="stat num">' + sentList.length + '<small>筆</small></div><div class="muted">撥款作業中</div><div class="faint num">' + esc(LX.money(sentSum)) +
      (draftBatches ? '（另有草稿 ' + draftBatches + ' 批' + (draftList.length ? ' ' + draftList.length + ' 筆・' + esc(LX.money(draftSum)) : '・空白') + '）' : '') + '</div></div>' +
      '<div class="card"><div class="stat num">' + paidList.length + '<small>筆</small></div><div class="muted">本學期已入帳</div><div class="faint num">' + esc(LX.money(paidSum)) + '</div></div></div>';

    // 0. 各單位匯入待確認：辦公室確認後才能排入撥款批次
    var revAllChecked = toReview.length > 0 && toReview.every(function (a) { return !!ui.revSel[a.id]; });
    var revHead = '<input type="checkbox" id="revAll" aria-label="全選待確認的匯入項目"' + (revAllChecked ? ' checked' : '') + (toReview.length ? '' : ' disabled') + ' style="width:18px;height:18px;vertical-align:middle;accent-color:var(--brand);cursor:pointer">';
    var revRows = toReview.map(function (a) {
      var s = LX.student(a.studentId) || { id: a.studentId, name: a.studentId, no: '' };
      var href = '#/student/' + encodeURIComponent(s.id);
      var hints = LX.creditHints(a);
      return '<tr><td style="width:40px"><input type="checkbox" data-rev-id="' + esc(a.id) + '" aria-label="選取 ' + esc(s.name + ' ' + a.title) + '"' + (ui.revSel[a.id] ? ' checked' : '') + ' style="width:18px;height:18px;vertical-align:middle;accent-color:var(--brand);cursor:pointer"></td>' +
        '<td><a href="' + href + '" style="color:inherit;text-decoration:none">' + stuCell(s) + '</a></td>' +
        '<td class="nowrap">' + badge('info', a.source) + '</td>' +
        '<td class="wrap" style="min-width:170px">' + esc(a.title) + '<div class="faint">' + esc(a.facet) + '・活動日 ' + esc(LX.fmtDate(a.approvedAt)) + '</div>' +
        (hints.length ? hints.map(function (t) { return '<div class="wrap" style="margin-top:4px;color:var(--warn);font-size:13px">' + esc(t) + '</div>'; }).join('') : '') + '</td>' +
        '<td class="num nowrap"><b>' + esc(LX.money(a.amount)) + '</b></td>' +
        '<td><div class="row" style="gap:6px;flex-wrap:nowrap"><button type="button" class="btn small ok" data-act="revOk" data-id="' + esc(a.id) + '">通過</button>' +
        '<details class="rej"><summary class="btn small" style="list-style:none">不認列</summary>' +
        '<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;min-width:220px"><input class="input" type="text" id="rej-' + esc(a.id) + '" data-draft="rej:' + esc(a.id) + '" maxlength="200" placeholder="原因（學生看得到）" value="' + esc(dv('rej:' + a.id)) + '" style="flex:1 1 160px;min-height:38px;padding:6px 10px">' +
        '<button type="button" class="btn small danger" data-act="revReject" data-id="' + esc(a.id) + '">確定不認列</button></div></details></div></td></tr>';
    }).join('');
    var rejHtml = rejected.length
      ? '<details style="margin-top:10px"><summary class="faint" style="cursor:pointer;min-height:40px;display:flex;align-items:center">已不認列 ' + rejected.length + ' 筆（看原因）</summary><ul class="list" style="margin-top:6px">' +
        rejected.map(function (a) {
          var s = LX.student(a.studentId) || { name: a.studentId, no: '' };
          return '<li class="wrap" style="padding:10px 14px">' + esc(s.name + '（' + s.no + '）・' + a.title + '・' + LX.money(a.amount)) + '<div class="faint">' + esc(a.source + '匯入；原因：' + (a.rejectReason || '')) + '</div>' +
            '<button type="button" class="btn small" style="margin-top:6px" data-act="revReopen" data-id="' + esc(a.id) + '">恢復待確認</button></li>';
        }).join('') + '</ul></details>'
      : '';
    h += '<section class="section" id="sec-review"><div class="section-head"><h2>各單位匯入待確認</h2><span class="faint num">' + toReview.length + ' 筆</span></div>' +
      '<p class="faint wrap" style="margin:-4px 0 10px">職涯輔導、學務處活動等由各單位自辦、自行審核後匯入；辦公室確認學生與金額無誤後按「通過」，才會進入待排入批次。</p>' +
      (toReview.length
        ? table([revHead, '學生', '匯入單位', '項目', '金額', ''], revRows) +
          '<div class="card" style="margin-top:10px;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between">' +
          '<div class="muted num" id="revSelInfo">已勾選 0 筆</div>' +
          '<button type="button" class="btn primary" data-act="revOkSel">勾選的全部通過</button></div>'
        : '<div class="card"><div class="empty">目前沒有待確認的匯入項目</div></div>') + rejHtml + '</section>';

    // 1. 金額待核定
    var pendRows = pendAmt.map(function (a) {
      var s = LX.student(a.studentId) || { id: a.studentId, name: a.studentId, no: '' };
      var href = '#/student/' + encodeURIComponent(s.id);
      return '<tr><td><a href="' + href + '" style="color:inherit;text-decoration:none">' + stuCell(s) + '</a></td>' +
        '<td style="min-width:7.5em">' + esc(a.facet) + '</td><td class="wrap" style="min-width:150px">' + esc(a.title) + '</td>' +
        '<td class="nowrap">' + esc(LX.fmtDate(a.approvedAt)) + '</td>' +
        '<td><div class="row" style="gap:6px;flex-wrap:nowrap">' +
        '<input class="input num" type="number" min="0" max="100000" step="1" inputmode="numeric" id="amt-' + esc(a.id) + '" data-draft="amt:' + esc(a.id) + '" placeholder="0–100000" aria-label="' + esc(s.name + ' ' + a.title) + ' 核定金額" style="width:132px;min-height:38px;padding:6px 10px" value="' + esc(dv('amt:' + a.id)) + '">' +
        '<button type="button" class="btn small primary" data-act="setAmt" data-id="' + esc(a.id) + '">核定</button></div></td></tr>';
    }).join('');
    h += '<section class="section"><div class="section-head"><h2>金額待核定</h2><span class="faint num">' + pendAmt.length + ' 筆</span></div>' +
      (pendAmt.length
        ? table(['學生', '面向', '項目', '通過日期', '核定金額（NT$）'], pendRows)
        : '<div class="card"><div class="empty">目前沒有待核定金額的勵學金</div></div>') + '</section>';

    // 2. 待排入批次
    var allChecked = ready.length > 0 && ready.every(function (a) { return !!ui.paySel[a.id]; });
    var chkHead = '<input type="checkbox" id="payAll" aria-label="全選待排入批次項目"' + (allChecked ? ' checked' : '') + (ready.length ? '' : ' disabled') + ' style="width:18px;height:18px;vertical-align:middle;accent-color:var(--brand);cursor:pointer">';
    var readyRows = ready.map(function (a) {
      var s = LX.student(a.studentId) || { id: a.studentId, name: a.studentId, no: '' };
      var href = '#/student/' + encodeURIComponent(s.id);
      return '<tr><td style="width:40px"><input type="checkbox" data-pay-id="' + esc(a.id) + '" data-amt="' + (a.amount || 0) + '" aria-label="選取 ' + esc(s.name + ' ' + a.title) + '"' + (ui.paySel[a.id] ? ' checked' : '') + ' style="width:18px;height:18px;vertical-align:middle;accent-color:var(--brand);cursor:pointer"></td>' +
        '<td><a href="' + href + '" style="color:inherit;text-decoration:none">' + stuCell(s) + '</a></td>' +
        '<td style="min-width:7.5em">' + esc(a.facet) + '</td><td class="wrap" style="min-width:160px">' + esc(a.title) + actDay(a) + '</td>' +
        '<td class="nowrap">' + esc(okDay(a)) + '</td>' +
        '<td class="num nowrap"><b>' + esc(LX.money(a.amount)) + '</b>' + (a.manual ? '<div><button type="button" class="btn small" style="margin-top:4px" data-act="clearAmt" data-id="' + esc(a.id) + '">重新核定</button></div>' : '') + '</td>' +
        '<td class="nowrap">' + (a.source === '本平台審核' ? badge('neutral', a.source) : badge('info', a.source) + '<div><button type="button" class="btn small" style="margin-top:4px" data-act="revReopen" data-id="' + esc(a.id) + '">退回待確認</button></div>') + '</td></tr>';
    }).join('');
    var curMonth = dv('payMonth', '2026-12');
    h += '<section class="section"><div class="section-head"><h2>待排入批次</h2><span class="faint num">' + ready.length + ' 筆・合計 ' + esc(LX.money(readySum)) + '</span></div>' +
      (ready.length
        ? table([chkHead, '學生', '面向', '項目', '核定日期', '金額', '來源'], readyRows)
        : '<div class="card"><div class="empty">目前沒有待排入批次的勵學金</div></div>') +
      '<div class="card" style="margin-top:10px;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between">' +
      '<div class="muted num" id="paySelInfo">已勾選 0 筆・合計 NT$ 0</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><label class="faint" for="payTitle">批次名稱</label>' +
      '<input class="input" type="text" id="payTitle" data-draft="payTitle" maxlength="40" placeholder="選填，例如：115-1 期末一次撥款" value="' + esc(dv('payTitle')) + '" style="width:auto;flex:1 1 200px;max-width:100%;min-height:40px;padding:6px 10px">' +
      '<label class="faint" for="payMonth">歸屬月份</label>' +
      '<input class="input" type="month" id="payMonth" data-draft="payMonth" value="' + esc(curMonth) + '" style="width:auto;max-width:100%;min-width:156px;min-height:40px;padding:6px 10px">' +
      '<button type="button" class="btn primary" id="btnCreateBatch" data-act="createBatch"' + (ready.length ? '' : ' disabled') + '>建立撥款批次</button></div></div></section>';

    // 3. 撥款批次
    var batchCards = bList.map(function (b) {
      var bItems = all.filter(function (a) { return a.batchId === b.id; });
      var bTot = LX.batchTotal(b);
      var stBadgeHtml = b.status === 'paid' ? badge('ok', '已入帳') : b.status === 'sent' ? badge('info', '已送出納組') : badge('warn', '草稿');
      var sentDay = b.sentAt ? LX.isoDay(b.sentAt) : '';
      var baseDay = sentDay && sentDay > LX.isoDay(LX.NOW) ? sentDay : LX.isoDay(LX.NOW);
      var defDay = dv('pd:' + b.id, baseDay);
      var actHtml = '';
      if (b.status === 'draft') {
        if (!bItems.length) {
          actHtml += '<button type="button" class="btn small danger" data-act="delBatch" data-id="' + esc(b.id) + '">刪除空批次</button>';
        }
        actHtml += '<button type="button" class="btn small primary" data-act="batchSend" data-id="' + esc(b.id) + '"' + (bItems.length ? '' : ' disabled') + '>送出納組</button>';
      } else if (b.status === 'sent') {
        actHtml += '<input class="input" type="date" id="paidDate-' + esc(b.id) + '" data-draft="pd:' + esc(b.id) + '"' + (sentDay ? ' min="' + esc(sentDay) + '"' : '') + ' max="' + esc(LX.isoDay(LX.NOW)) + '" aria-label="' + esc(b.title) + ' 入帳日期" value="' + esc(defDay) + '" style="width:auto;max-width:100%;min-height:38px;padding:6px 10px;font-size:16px">' +
          '<button type="button" class="btn small ok" data-act="batchPaid" data-id="' + esc(b.id) + '">登錄入帳日</button>';
      } else {
        actHtml += '<details class="rej"><summary class="btn small" style="list-style:none">更正入帳日</summary><div class="row" style="gap:6px;margin-top:8px">' +
          '<input class="input" type="date" id="paidDate-' + esc(b.id) + '" data-draft="pd:' + esc(b.id) + '" min="' + esc(sentDay) + '" max="' + esc(LX.isoDay(LX.NOW)) + '" aria-label="' + esc(b.title) + ' 更正入帳日期" value="' + esc(dv('pd:' + b.id, b.paidAt)) + '" style="width:auto;max-width:100%;min-height:38px;padding:6px 10px;font-size:16px">' +
          '<button type="button" class="btn small" data-act="batchPaid" data-id="' + esc(b.id) + '">儲存</button></div></details>';
      }
      actHtml += '<button type="button" class="btn small" data-act="batchCsv" data-id="' + esc(b.id) + '"' + (bItems.length ? '' : ' disabled') + '>匯出 CSV</button>';

      var itemRows = bItems.map(function (a) {
        var s = LX.student(a.studentId) || { id: a.studentId, name: a.studentId, no: '' };
        var acc = LX.accountOf(a.studentId);
        var href = '#/student/' + encodeURIComponent(s.id);
        return '<tr><td><a href="' + href + '" style="color:inherit;text-decoration:none">' + stuCell(s) + '</a></td>' +
          '<td style="min-width:7.5em">' + esc(a.facet) + '</td><td class="wrap" style="min-width:150px">' + esc(a.title) + '</td>' +
          '<td class="num nowrap"><b>' + esc(LX.money(a.amount)) + '</b></td>' +
          '<td class="nowrap">' + (acc ? esc(acc.bank + '・末四碼 ' + acc.last4) : '—') + '</td>' +
          '<td class="nowrap">' + esc(a.source) + '</td>' +
          (b.status === 'draft' ? '<td><button type="button" class="btn small danger" data-act="rmBatchItem" data-id="' + esc(a.id) + '">移出</button></td>' : '') + '</tr>';
      }).join('');
      var heads = ['學生', '面向', '項目', '金額', '撥款帳戶', '來源'].concat(b.status === 'draft' ? [''] : []);

      return '<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">' +
        '<div><div class="row" style="gap:8px"><h3>' + esc(b.title) + '</h3>' + stBadgeHtml + '</div>' +
        '<div class="muted num" style="margin-top:4px">共 ' + bItems.length + ' 筆・合計 <b>' + esc(LX.money(bTot)) + '</b></div></div>' +
        '<div class="row" style="gap:8px">' + actHtml + '</div></div>' +
        batchProgressHtml(b) +
        (bItems.length
          ? '<div style="margin-top:14px">' + table(heads, itemRows) + '</div>'
          : '<div class="callout warn" style="margin-top:14px;padding:12px 14px;font-size:14px">此草稿批次目前已無項目，可按上方「刪除空批次」移除，或從待排入清單重新建立新批次。</div>') +
        '<p class="faint wrap" style="margin-top:10px">' + esc(sisPayoutNote) + '</p>' +
        '</div>';
    }).join('');
    h += '<section class="section"><div class="section-head"><h2>撥款批次</h2><span class="faint num">共 ' + bList.length + ' 批</span></div>' +
      '<p class="faint wrap" style="margin:-4px 0 10px">' + esc(sisPayoutNote) + '</p>' +
      (bList.length ? '<div class="stack">' + batchCards + '</div>' : '<div class="card"><div class="empty">目前尚無撥款批次</div></div>') + '</section>';

    // 4. 外部單位匯入
    var curUnit = dv('impUnit', EXT_UNITS[0]);
    var unitOpts = EXT_UNITS.map(function (u) {
      return '<option value="' + esc(u) + '"' + (curUnit === u ? ' selected' : '') + '>' + esc(u) + '</option>';
    }).join('');
    var samplePlaceholder = 'S00030418,職涯輔導,履歷面試實戰講座,600,2026-12-01\nS00040902,多元培訓工作坊,多元培訓與服務學習增能工作坊（第一場）,5000,2026-11-28';
    var resHtml = '';
    if (ui.impRes) {
      var ir = ui.impRes;
      resHtml = '<div class="callout ' + (ir.skipped.length ? 'warn' : 'ok') + '" id="impResult" style="margin-top:14px">' +
        '<div><b>新增 ' + ir.added + ' 筆</b>（匯入單位：' + esc(ir.unit) + '）' + (ir.added ? '，已列入上方「各單位匯入待確認」，確認後才會排入撥款' : '') + '</div>' +
        (ir.skipped.length
          ? '<div style="margin-top:6px">略過 ' + ir.skipped.length + ' 筆：<ul style="margin:4px 0 0;padding-left:20px">' +
            ir.skipped.map(function (m) { return '<li class="wrap">' + esc(m) + '</li>'; }).join('') + '</ul></div>'
          : '') + '</div>';
    }
    h += '<section class="section"><div class="section-head"><h2>外部單位匯入</h2></div>' +
      '<div class="card"><div class="callout info" style="margin-bottom:14px">講座、工作坊、職涯輔導由各單位自辦並自行審核，正式版由各單位系統呼叫 API 匯入；示範版可貼上 CSV。匯入後會先進「各單位匯入待確認」。</div>' +
      '<div class="field"><label class="label" for="impUnit">辦理單位</label>' +
      '<select class="select" id="impUnit" data-draft="impUnit" style="max-width:340px">' + unitOpts + '</select></div>' +
      '<div class="field"><label class="label" for="impCsv">認列明細 CSV</label>' +
      '<div class="help">每行一筆，格式：學號,面向,項目,金額,日期（YYYY-MM-DD）</div>' +
      '<textarea class="textarea" id="impCsv" data-draft="impCsv" rows="4" maxlength="50000" placeholder="' + esc(samplePlaceholder) + '">' + esc(dv('impCsv')) + '</textarea></div>' +
      '<div style="margin-top:14px"><button type="button" class="btn primary" data-act="importCsv">匯入</button></div>' +
      resHtml + '</div></section>';

    return { title: '勵學金撥款', html: h };
  }

  function syncPayBar() {
    if (route().n !== 'payouts') return;
    var boxes = Array.prototype.slice.call(app.querySelectorAll('input[data-pay-id]'));
    var cnt = 0, sum = 0;
    boxes.forEach(function (c) {
      var id = c.getAttribute('data-pay-id');
      if (ui.paySel[id]) { c.checked = true; cnt++; sum += Number(c.getAttribute('data-amt') || 0); }
      else c.checked = false;
    });
    var allBox = document.getElementById('payAll');
    if (allBox) {
      allBox.checked = boxes.length > 0 && cnt === boxes.length;
      allBox.indeterminate = cnt > 0 && cnt < boxes.length;
    }
    var info = document.getElementById('paySelInfo');
    if (info) info.textContent = '已勾選 ' + cnt + ' 筆・合計 ' + LX.money(sum);
    var rBoxes = Array.prototype.slice.call(app.querySelectorAll('input[data-rev-id]')), rc = 0;
    rBoxes.forEach(function (c) { var on = !!ui.revSel[c.getAttribute('data-rev-id')]; c.checked = on; if (on) rc++; });
    var rAll = document.getElementById('revAll');
    if (rAll) { rAll.checked = rBoxes.length > 0 && rc === rBoxes.length; rAll.indeterminate = rc > 0 && rc < rBoxes.length; }
    var rInfo = document.getElementById('revSelInfo');
    if (rInfo) rInfo.textContent = '已勾選 ' + rc + ' 筆';
  }

  function downloadBatchCsv(batchId) {
    if (locked('csv')) return;
    var b = LX.batch(batchId);
    if (!b) return;
    var bItems = LX.awards().filter(function (a) { return a.batchId === b.id; });
    if (!bItems.length) { toast('此批次沒有可匯出的項目'); return; }
    setLock('csv', 400);
    var heads = ['學號', '姓名', '面向', '項目', '金額', '銀行', '帳號末四碼', '來源'];
    var rows = bItems.map(function (a) {
      var s = LX.student(a.studentId) || {}, acc = LX.accountOf(a.studentId) || {};
      return [s.no || '', s.name || '', a.facet || '', a.title || '', a.amount != null ? String(a.amount) : '', acc.bank || '', acc.last4 ? '****' + acc.last4 : '', a.source || ''];
    });
    saveCsvFile('勵學基金_撥款批次_' + b.title + '_' + b.month + '.csv', [heads].concat(rows));
    toast('已匯出 CSV（示範版只匯出帳戶末四碼）');
  }

  function splitCsvLine(line, seps) {   // 認得雙引號包住的欄位（欄位裡可以有逗號，兩個雙引號代表一個）
    var out = [], cur = '', q = false, i, c;
    for (i = 0; i < line.length; i++) {
      c = line[i];
      if (q) { if (c !== '"') cur += c; else if (line[i + 1] === '"') { cur += c; i++; } else q = false; }
      else if (c === '"' && !cur.trim()) { q = true; cur = ''; }
      else if (seps.indexOf(c) >= 0) { out.push(cur.trim()); cur = ''; }
      else cur += c;
    }
    return out.concat(cur.trim());
  }
  function doImportCredits() {
    if (!me() || locked('importCsv')) return;
    var uEl = document.getElementById('impUnit'), cEl = document.getElementById('impCsv');
    var unit = uEl ? uEl.value : dv('impUnit', EXT_UNITS[0]);
    if (EXT_UNITS.indexOf(unit) < 0) unit = EXT_UNITS[0];
    var raw = String(cEl ? cEl.value : dv('impCsv')).replace(/[\ufeff\u200b]/g, '');
    if (raw.length > 50000) {
      toast('輸入內容過長（單次上限 50,000 字），請分批匯入');
      if (cEl) cEl.focus();
      return;
    }
    var lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) {
      return l && !/^[,，\t\s]+$/.test(l);
    });
    if (!lines.length) {
      toast('請先貼上要匯入的 CSV 明細');
      if (cEl) cEl.focus();
      return;
    }
    if (lines.length > 200) {
      toast('單次最多匯入 200 筆（目前 ' + lines.length + ' 筆），請分批貼上');
      if (cEl) cEl.focus();
      return;
    }
    var curAwards = LX.awards();
    var validRows = [], validMap = [], preSkipped = [];
    lines.forEach(function (line, idx) {
      var byTab = line.indexOf(',') < 0 && line.indexOf('，') < 0 && line.indexOf('\t') >= 0;
      var parts = splitCsvLine(line, byTab ? '\t' : ',，');
      if (!idx && parts[0] === '學號') return;   // 標題列
      if (parts.length < 4) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：欄位不足（格式：學號,面向,項目,金額,日期）' });
        return;
      }
      if (parts.length > 5) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：欄位過多（項目名稱或金額裡有逗號時，要用雙引號包起來）' });
        return;
      }
      var studentNo = (parts[0] || '').normalize('NFKC').toUpperCase(), facet = parts[1] || '', title = parts[2] || '';
      var amtStr = (parts[3] === undefined ? '' : parts[3]).normalize('NFKC').replace(/^(?:NT\$|\$)\s*/i, '').replace(/,(?=\d{3}(?:,|$))/g, '');
      var rawDate = parts[4] || '';
      if (!studentNo) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：未填寫學號' });
        return;
      }
      if (studentNo.length > 20) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：學號過長（' + clip(studentNo, 16) + '）' });
        return;
      }
      var stu = LX.db.students.filter(function (o) { return o.no === studentNo; })[0];
      if (!stu) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：查無學號 ' + clip(studentNo, 20) });
        return;
      }
      if (!facet || !title) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：面向與項目名稱不可空白' });
        return;
      }
      if (countLen(facet) > 40 || countLen(title) > 120) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：面向或項目名稱過長（面向上限 40 字、項目上限 120 字）' });
        return;
      }
      var amt = amtStr === '' || !/^-?\d+$/.test(amtStr) ? NaN : Number(amtStr);
      if (!(amt > 0) || amt > 100000) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：金額不正確（請填 1 到 100,000 的整數）' });
        return;
      }
      var dateStr = '';
      if (rawDate) {
        var iso = parseIsoDay(rawDate);
        if (!iso) {
          preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：日期格式不正確（請用 YYYY-MM-DD 或 YYYY/MM/DD）' });
          return;
        }
        dateStr = iso;
      }
      var dupExisting = curAwards.some(function (a) {
        return a.review !== 'rejected' && a.source === unit && a.studentId === stu.id && a.title === title && (!dateStr || LX.isoDay(a.approvedAt) === dateStr);
      });
      if (dupExisting) {
        preSkipped.push({ idx: idx + 1, msg: '第 ' + (idx + 1) + ' 筆：已匯入過' });
        return;
      }
      validMap.push(idx + 1);
      validRows.push({
        studentNo: studentNo,
        ref: studentNo + ':' + facet + ':' + title + ':' + dateStr,
        facet: facet,
        title: title,
        amount: amt,
        date: dateStr
      });
    });
    var res = { added: 0, skipped: [] };
    blurActive();
    if (validRows.length) {
      ui.quiet = true;
      try { res = LX.importCredits(unit, validRows); } finally { ui.quiet = false; }
    }
    var merged = preSkipped.slice();
    (res.skipped || []).forEach(function (m) {
      var hit = m.match(/^第\s*(\d+)\s*筆：(.*)$/);
      if (hit) {
        var origNo = validMap[Number(hit[1]) - 1] || Number(hit[1]);
        merged.push({ idx: origNo, msg: '第 ' + origNo + ' 筆：' + hit[2] });
      } else {
        merged.push({ idx: 999999, msg: m });
      }
    });
    merged.sort(function (a, b) { return a.idx - b.idx; });
    var skippedMsgs = merged.map(function (o) { return o.msg; });
    ui.impRes = { unit: unit, added: res.added, skipped: skippedMsgs };
    if (res.added > 0 && !skippedMsgs.length) delete drafts.impCsv;
    setLock('importCsv', 400);
    toast('匯入完成：新增 ' + res.added + ' 筆' + (skippedMsgs.length ? '（略過 ' + skippedMsgs.length + ' 筆）' : ''));
    render();
  }

  /* ---------- 核銷名冊 ---------- */
  function ucanRoundSummary(planId) {
    var its = LX.itemsOfPlan(planId);
    function one(key, label) {
      var it = its.filter(function (x) { return x.key === key; })[0];
      if (!it) return { text: label + '—', html: '—' };
      if (it.state === 'approved') return { text: label + '已通過', html: badge('ok', label + '已通過') };
      if (it.state === 'submitted') return { text: label + '審核中', html: badge('info', label + '審核中') };
      if (it.state === 'returned') return { text: label + '需修改', html: badge('danger', label + '需修改') };
      return { text: label + '未完成', html: badge('neutral', label + '未完成') };
    }
    var a = one('pre', '期初'), b = one('post', '期末');
    return { text: a.text + '／' + b.text, html: '<div class="row" style="gap:6px;flex-wrap:nowrap">' + a.html + b.html + '</div>' };
  }

  function reportData(type) {
    if (TYPES.indexOf(type) < 0) type = TYPES[0];
    var peer = type === 'peer', T = LX.PLAN_TYPES[type], hasLog = !!T.log;
    var hasRounds = !hasLog && (LX.ITEM_DEFS[type] || []).some(function (d) { return d.amount; });
    var heads = hasLog
      ? ['學生', '學號', '系級'].concat(peer ? ['身分'] : [], peer ? ['已核定時數', '審核中時數', '單位', '核發金額', '項目'] : ['可認列時數', '級距', '核發金額', '項目'])
      : hasRounds
        ? ['學生', '學號', '系級', '兩輪通過情況', '合計金額', '項目']
        : ['學生', '學號', '系級', '核發狀態', '核發金額', '項目'];
    var total = 0, eligible = 0, fixedNull = !hasLog && !hasRounds, allAwards = LX.awards();
    var rows = LX.payoutRows(type).map(function (r) {
      var s = r.student, href = '#/student/' + encodeURIComponent(s.id), cells = [];
      var pAwards = allAwards.filter(function (a) { return a.planId === r.plan.id; });
      var awKnown = pAwards.filter(function (a) { return a.amount != null; });
      var awSum = awKnown.reduce(function (sum, a) { return sum + (a.amount || 0); }, 0);
      cells.push(
        { text: s.name, html: '<a href="' + href + '" style="color:inherit;text-decoration:none"><b>' + esc(s.name) + '</b></a>', href: href },
        { text: s.no },
        { text: dy(s) }
      );
      if (hasLog) {
        var tier = peer ? (r.counted == null ? '—' : (r.counted / 10) + ' 單位') : (r.tier ? r.tier[0] + ' 小時' : (r.counted == null ? '—' : '未達級距'));
        var amountText = '尚未完成', amountCsv = '', amountHtml = '<span class="faint">尚未完成</span>';
        if (r.done) {
          var finalAmt = awKnown.length ? awSum : r.amount;
          amountText = finalAmt == null ? '依當期規定核發' : LX.money(finalAmt);
          amountHtml = esc(amountText);
          amountCsv = finalAmt == null ? '' : finalAmt;
          if (finalAmt > 0) { eligible++; total += finalAmt; }
        }
        if (peer) cells.push({ text: r.plan.role || '—' });
        cells.push(
          { text: r.counted != null ? String(r.counted) : '—' }
        );
        if (peer) cells.push({ text: String(r.pending) });
        cells.push(
          { text: tier },
          { text: amountText, html: amountHtml, csv: amountCsv }
        );
      } else if (hasRounds) {
        var rs = ucanRoundSummary(r.plan.id);
        var uAmt = r.done && r.amount > 0 ? LX.money(r.amount) : '尚未完成';
        if (r.done && r.amount > 0) { eligible++; total += r.amount; }
        cells.push(
          rs,
          { text: uAmt, html: r.done && r.amount > 0 ? esc(uAmt) : '<span class="faint">尚未完成</span>', csv: r.done && r.amount > 0 ? r.amount : '' }
        );
      } else {
        var stText = r.done ? '符合核發資格' : '尚未完成';
        if (r.done) eligible++;
        var fxText = '依當期規定核發', fxHtml = r.done ? '依當期規定核發' : '<span class="faint">依當期規定核發</span>';
        if (r.done && awKnown.length) {
          fxText = LX.money(awSum);
          fxHtml = '<b>' + esc(fxText) + '</b>';
          total += awSum;
        }
        cells.push(
          { text: stText, html: r.done ? badge('ok', '符合核發資格') : '<span class="faint">尚未完成</span>' },
          { text: fxText, html: fxHtml, csv: r.done && awKnown.length ? awSum : '' }
        );
      }
      var allOk = r.approved === r.total;
      cells.push({ text: r.approved + '／' + r.total + ' 已通過', html: badge(allOk ? 'ok' : (r.done || awKnown.length ? 'info' : 'neutral'), r.approved + '／' + r.total + ' 已通過') });
      return cells;
    });
    return { heads: heads, rows: rows, eligible: eligible, total: total, fixedNull: fixedNull };
  }
  function viewReport() {
    var type = TYPES.indexOf(ui.rType) >= 0 ? ui.rType : TYPES[0], d = reportData(type);
    var body = d.rows.map(function (cells) {
      var href = cells[0].href || '';
      return '<tr' + (href ? ' class="click" data-href="' + href + '"' : '') + '>' +
        cells.map(function (c, i) { return '<td' + (i === 0 ? '' : ' class="nowrap"') + '>' + (c.html != null ? c.html : esc(c.text)) + '</td>'; }).join('') + '</tr>';
    }).join('');
    var summary = d.fixedNull
      ? '符合核發資格 ' + d.eligible + ' 人・' + (d.total > 0 ? '已核定合計 ' + esc(LX.money(d.total)) : '依當期規定核發')
      : '符合核發 ' + d.eligible + ' 人・合計 ' + esc(LX.money(d.total));
    var h = '<h1>核銷名冊</h1><p class="muted" style="margin-top:4px">依計畫列出參與學生的通過進度與核發金額；草稿與退回待修改的項目暫不計入，實際金額以審核核定為準。</p>' +
      '<div style="margin-top:16px">' + chipGroup('rtype', type, TYPES.map(function (k) { return [k, LX.PLAN_TYPES[k].short]; }), '計畫切換') + '</div><div style="margin-top:14px">' +
      (d.rows.length ? table(d.heads, body) : '<div class="card"><div class="empty">這個計畫目前沒有參與學生</div></div>') + '</div>' +
      '<div class="row" style="margin-top:14px;justify-content:space-between"><div><b>' + summary + '</b></div>' +
      '<div class="row"><button type="button" class="btn" data-act="csv">匯出 CSV</button><button type="button" class="btn ghost" data-act="print">列印</button></div></div>';
    return { title: '核銷名冊', html: h };
  }
  function csvCell(v) {
    v = String(v == null ? '' : v);
    if (/^[\t\r ]*[=+@]/.test(v) || (/^[\t\r ]*-/.test(v) && !/^-\d+(\.\d+)?$/.test(v))) v = "'" + v;
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function saveCsvFile(rawName, lines) {
    var csv = '\ufeff' + lines.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
    var name = String(rawName || 'export.csv').replace(/[\\/:*?"<>|]/g, '');
    var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function downloadCsv() {
    if (locked('csv')) return;
    setLock('csv', 400);
    var type = TYPES.indexOf(ui.rType) >= 0 ? ui.rType : TYPES[0], d = reportData(type);
    var lines = [d.heads].concat(d.rows.map(function (cells) { return cells.map(function (c) { return c.csv !== undefined ? c.csv : c.text; }); }));
    saveCsvFile('勵學基金_核銷名冊_' + LX.PLAN_TYPES[type].name + '_115-1.csv', lines);
  }

  /* ---------- 搜尋 ---------- */
  function searchList() {
    if (!ui.sq.trim()) return [];
    return studentsList().filter(function (s) { return matchStudent(s, ui.sq); }).slice(0, 8);
  }
  function renderResults() {
    var box = document.getElementById('results'), q = document.getElementById('q');
    if (!box || !q) return;
    if (!ui.sopen || !ui.sq.trim()) { box.hidden = true; box.innerHTML = ''; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); return; }
    var list = searchList();
    box.style.cssText = (mqNarrow.matches ? 'position:fixed;left:8px;right:8px;top:calc(var(--top) + 6px);' : '') + 'max-height:calc(100vh - 90px);overflow-y:auto';
    if (!list.length) ui.sel = -1;
    else if (ui.sel >= list.length) ui.sel = list.length - 1;
    box.innerHTML = list.length ? list.map(function (s, i) {
      return '<a class="list-row" role="option" id="sr' + i + '" aria-selected="' + (i === ui.sel) + '" href="#/student/' + encodeURIComponent(s.id) + '" style="' + (i === ui.sel ? 'background:var(--brand-soft);' : '') + (i ? 'border-top:1px solid var(--line)' : '') + '">' +
        '<div class="main"><div class="title">' + esc(s.name) + ' <span class="faint">' + esc(s.no) + '</span></div><div class="meta">' + esc(dy(s)) + '　' +
        LX.db.plans.filter(function (p) { return p.studentId === s.id; }).map(function (p) { return tag(p.type); }).join(' ') + '</div></div></a>';
    }).join('') : '<div class="empty">找不到符合的學生</div>';
    box.hidden = false;
    q.setAttribute('aria-expanded', 'true');
    if (ui.sel >= 0) {
      q.setAttribute('aria-activedescendant', 'sr' + ui.sel);
      var actEl = document.getElementById('sr' + ui.sel);
      if (actEl && actEl.scrollIntoView) actEl.scrollIntoView({ block: 'nearest' });
    } else q.removeAttribute('aria-activedescendant');
  }
  function closeSearch(clear) {
    ui.sopen = false; ui.sel = -1;
    if (clear) { ui.sq = ''; var q = document.getElementById('q'); if (q) { q.value = ''; q.blur(); } }
    renderResults();
  }

  /* ---------- 底部面板（檔案預覽／發布與編輯公告／延長收件） ---------- */
  var dlg = null;
  function okToDiscard() {   // 公告、活動、延長收件的面板打過字後要關閉，先問一次
    var sh = ui.sheet;
    return !(sh && sh.touched && ['notice', 'activity', 'extend'].indexOf(sh.kind) >= 0) || window.confirm('還沒儲存，關閉後剛才填的內容會消失，確定要關閉嗎？');
  }
  function ensureDlg() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'sheet';
    dlg.setAttribute('aria-label', '操作面板');
    document.body.appendChild(dlg);
    dlg.addEventListener('close', function () {
      ui.sheet = null;
      if (!ui.fromPop && history.state && history.state.sheet) {
        ui.sheetBack++;
        history.back();
      }
      var lf = ui.lastFocus;
      ui.lastFocus = null;
      if (lf && document.contains(lf) && lf.focus) lf.focus({ preventScroll: true });
    });
    var downOut = false;   // 在輸入框裡拖曳選字、放開時滑鼠在面板外，不能當成點背景
    dlg.addEventListener('pointerdown', function (e) { downOut = e.target === dlg; });
    dlg.addEventListener('cancel', function (e) { if (!okToDiscard()) e.preventDefault(); });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('[data-sclose]')) {
        if (e.target === dlg && !downOut) return;
        if (okToDiscard()) dlg.close();
        return;
      }
      var btn = e.target.closest('[data-sact]');
      if (!btn) return;
      var act = btn.getAttribute('data-sact');
      if (act === 'audMode' && ui.sheet && ui.sheet.kind === 'notice') {
        ui.sheet.audMode = btn.getAttribute('data-v');
        Array.prototype.forEach.call(dlg.querySelectorAll('[data-sact="audMode"]'), function (b) {
          b.setAttribute('aria-pressed', b.getAttribute('data-v') === ui.sheet.audMode ? 'true' : 'false');
        });
        var box = document.getElementById('ntTypesBox');
        if (box) {
          var show = ui.sheet.audMode === 'types';
          box.hidden = !show;
          box.style.display = show ? 'grid' : 'none';
        }
        syncSheet();
      } else if (act === 'actAudMode' && ui.sheet && ui.sheet.kind === 'activity') {
        ui.sheet.audMode = btn.getAttribute('data-v');
        Array.prototype.forEach.call(dlg.querySelectorAll('[data-sact="actAudMode"]'), function (b) {
          b.setAttribute('aria-pressed', b.getAttribute('data-v') === ui.sheet.audMode ? 'true' : 'false');
        });
        var abox = document.getElementById('acTypesBox');
        if (abox) {
          var ashow = ui.sheet.audMode === 'types';
          abox.hidden = !ashow;
          abox.style.display = ashow ? 'grid' : 'none';
        }
        hideActErr();
        syncSheet();
      } else if (act === 'saveActivity') {
        saveActivity();
      } else if (act === 'saveNotice') {
        saveNotice();
      } else if (act === 'saveExtend') {
        saveExtend();
      } else if (act === 'confirmSend' && ui.sheet && ui.sheet.kind === 'batchSend') {
        var ok2 = document.getElementById('bsOk'), note = document.getElementById('bsNote'), bid = ui.sheet.id, bb = LX.batch(bid);
        if (!ok2 || !ok2.checked || locked('batchSend')) return;
        setLock('batchSend', 600);
        var sent = false;
        ui.quiet = true;
        var sig0 = ui.sheet.sig, nowC = LX.checkBatch(bid);
        try { sent = LX.markBatch(bid, 'sent', null, { note: note ? note.value : '', seen: sig0 }); } finally { ui.quiet = false; }
        dlg.close();
        toast(sent ? '已確認並送交出納組：' + (bb ? bb.title : '')
          : (nowC && nowC.batch.status === 'draft' && nowC.sig !== sig0 ? '沒有送出：清冊在你核對時被改過，請重新開啟再核對一次' : '無法送出：批次狀態已改變，或帳戶、金額不齊全'));
        render();
      }
    });
    dlg.addEventListener('input', onSheetInput);
    dlg.addEventListener('change', onSheetInput);
    return dlg;
  }

  function openSheet(title, bodyHtml, footHtml, triggerEl, focusSel) {
    var d = ensureDlg();
    ui.lastFocus = triggerEl || document.activeElement;
    d.setAttribute('aria-label', title);
    d.innerHTML = '<div class="sheet-head"><h2 style="font-size:16px">' + esc(title) + '</h2><button type="button" class="iconbtn" data-sclose aria-label="關閉">' + ICON.x + '</button></div>' +
      '<div class="sheet-body">' + bodyHtml + '</div>' + (footHtml ? '<div class="sheet-foot">' + footHtml + '</div>' : '');
    if (!d.open) {
      d.showModal();
      try { history.pushState({ sheet: 1 }, ''); } catch (e) { /* ignore */ }
    }
    var target = (focusSel && d.querySelector(focusSel)) || d.querySelector('[data-sclose]');
    if (target) target.focus({ preventScroll: true });
  }

  function openPreview(name, triggerEl) {
    var isSis = !!(triggerEl && triggerEl.getAttribute('data-sis') === '1');
    ui.sheet = { kind: 'preview' };
    openSheet('檔案預覽',
      '<div style="background:var(--sunken);border:1px solid var(--line);border-radius:6px;width:320px;max-width:100%;aspect-ratio:210/297;margin:0 auto;display:grid;place-items:center;text-align:center;padding:16px">' +
      '<div><div class="wrap" style="font-weight:600">' + esc(name) + '</div>' +
      (isSis ? '<div class="row" style="justify-content:center;gap:6px;margin-top:8px">' + badge('ok', '學生資訊網帶入') + '<span class="faint">官方資料，免核對</span></div>' : '') +
      '<div class="faint" style="margin-top:6px">示範檔案，無實際內容</div></div></div>',
      '', triggerEl, '[data-sclose]');
  }

  function selectedNoticeTypes() {
    if (!dlg) return [];
    return Array.prototype.map.call(dlg.querySelectorAll('input[name="ntType"]:checked'), function (c) { return c.value; });
  }
  function draftNoticeAudienceCount() {
    var sh = ui.sheet;
    if (!sh || sh.kind !== 'notice') return 0;
    if (sh.mode === 'edit') {
      var orig = LX.notice(sh.editId);
      return orig ? LX.noticeAudience(orig).length : 0;
    }
    if (sh.audMode === 'students') return LX.noticeAudience({ studentIds: sh.studentIds || [] }).length;
    if (sh.audMode === 'types') {
      var tps = selectedNoticeTypes();
      return tps.length ? LX.noticeAudience({ types: tps }).length : 0;
    }
    return LX.noticeAudience({}).length;
  }

  function dueFloor(orig) { return new Date(Math.max(LX.toDate(orig).getTime(), LX.NOW.getTime())); }   // 新截止要晚於原截止，也要晚於現在
  function extendAudience(type, info) { return info.def.stage === '申請' ? null : [type]; }   // 申請延長要讓還沒參加的學生也看到
  function mkExtendNoticeText(type, info, dueVal) {
    var T = LX.PLAN_TYPES[type];
    var valid = dueVal && !isNaN(LX.toDate(dueVal).getTime()) && LX.toDate(dueVal) > dueFloor(info.origDue);
    var dStr = valid ? LX.fmtDate(dueVal, true) : '新截止時間';
    return {
      title: planLabel(type) + '「' + info.def.title + '」收件延長至 ' + dStr,
      body: '「' + T.name + '」的應繳項目「' + info.def.title + '」（原訂 ' + LX.fmtDate(info.origDue, true) + ' 截止），延長收件至 ' + dStr + '。請尚未完成繳交的同學於新期限前至平台送出。'
    };
  }

  function onSheetInput(e) {
    if (!ui.sheet || !dlg || !dlg.open) return;
    ui.sheet.touched = true;
    var el = e && e.target;
    if (ui.sheet.kind === 'batchSend') {
      var okBox = document.getElementById('bsOk'), sendBtn = document.getElementById('bsSend');
      if (sendBtn) sendBtn.disabled = !(okBox && okBox.checked);
      return;
    }
    if (ui.sheet.kind === 'activity') {
      if (el && el.id === 'acFacet') {
        var lvBox = document.getElementById('acLevelField');
        if (lvBox) {
          var isLib = el.value === '博雅認證';
          lvBox.hidden = !isLib;
          lvBox.style.display = isLib ? 'block' : 'none';
        }
      }
      if (el && el.id === 'acStart') {
        var stNorm = normDateTime(el.value), endInp = document.getElementById('acEnd');
        if (endInp && stNorm) endInp.min = stNorm;
      }
      if (el && el.hasAttribute && el.hasAttribute('aria-invalid')) {
        el.removeAttribute('aria-invalid');
        el.style.borderColor = '';
      }
      hideActErr();
      syncSheet();
      return;
    }
    if (ui.sheet.kind === 'extend' && el) {
      if (el.id === 'exTitle') ui.sheet.customTitle = true;
      else if (el.id === 'exBody') ui.sheet.customBody = true;
      else if (el.id === 'exDue') {
        var info = LX.dueInfo(ui.sheet.type, ui.sheet.key);
        var txt = mkExtendNoticeText(ui.sheet.type, info, String(el.value || '').slice(0, 16));
        var ti = document.getElementById('exTitle'), bo = document.getElementById('exBody');
        if (ti && !ui.sheet.customTitle) ti.value = txt.title;
        if (bo && !ui.sheet.customBody) bo.value = txt.body;
      } else if (el.id === 'exPost') {
        var nb = document.getElementById('exNoticeBox');
        if (nb) nb.hidden = !el.checked;
      }
    }
    syncSheet();
  }

  function syncSheet() {
    var sh = ui.sheet;
    if (!sh || !dlg || !dlg.open) return;
    if (sh.kind === 'notice') {
      var ti = document.getElementById('ntTitle'), bo = document.getElementById('ntBody'), live = document.getElementById('ntAudLive');
      var tVal = ti ? ti.value.trim() : '', bVal = bo ? bo.value : '';
      syncCounter('ntCount', bVal, '公告內文');
      var audN = draftNoticeAudienceCount();
      if (live) {
        live.textContent = sh.audMode === 'types' && !selectedNoticeTypes().length
          ? '請至少勾選 1 個計畫（將通知 0 位學生）'
          : '將通知 ' + audN + ' 位學生';
      }
      setDis('btnSaveNotice', !tVal || !reasonOk(bVal) || audN <= 0);
    } else if (sh.kind === 'extend') {
      var di = document.getElementById('exDue'), msg = document.getElementById('exDueMsg'), ck = document.getElementById('exPost');
      var eti = document.getElementById('exTitle'), ebo = document.getElementById('exBody');
      var raw = di ? String(di.value || '').slice(0, 16) : '';
      var dueOk = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) && !isNaN(LX.toDate(raw).getTime()) && LX.toDate(raw) > dueFloor(sh.origDue);
      if (msg) {
        msg.textContent = dueOk
          ? '新截止：' + LX.fmtDate(raw, true) + '（原訂 ' + LX.fmtDate(sh.origDue, true) + '）'
          : '新的截止時間必須晚於' + (LX.toDate(sh.origDue) > LX.NOW ? '原截止時間（' + LX.fmtDate(sh.origDue, true) + '）' : '現在（' + LX.fmtDate(LX.NOW, true) + '）');
        msg.style.color = dueOk ? 'var(--ink-2)' : 'var(--danger)';
      }
      var postOn = !!(ck && ck.checked), ebVal = ebo ? ebo.value : '', etVal = eti ? eti.value.trim() : '';
      syncCounter('exCount', ebVal, '公告內文');
      setDis('btnSaveExtend', !dueOk || (postOn && (!etVal || !reasonOk(ebVal))));
    } else if (sh.kind === 'activity') {
      var alive = document.getElementById('acAudLive');
      if (alive) {
        if (sh.audMode === 'types') {
          var atps = selectedActTypes();
          if (!atps.length) {
            alive.textContent = '請至少勾選 1 個計畫';
          } else {
            var acnt = (LX.db.students || []).filter(function (s) {
              return LX.plansOf(s.id).some(function (p) { return atps.indexOf(p.type) >= 0; });
            }).length;
            alive.textContent = '推薦給 ' + acnt + ' 位學生';
          }
        } else {
          alive.textContent = '全部 ' + (LX.db.students || []).length + ' 位';
        }
      }
    }
  }

  function openNoticeSheet(opts, triggerEl) {
    if (!me()) return;
    opts = opts || {};
    var mode = opts.mode || 'new', n = opts.notice || null;
    var titleVal = n ? n.title : (opts.title || '');
    var catVal = n ? n.cat : (opts.cat || '說明');
    var bodyVal = n ? n.body : (opts.body || '');
    var pinVal = n ? !!n.pinned : !!opts.pinned;
    var sids = opts.studentIds && opts.studentIds.length ? opts.studentIds.slice() : null;
    var types = opts.types && opts.types.length ? opts.types.slice() : [];
    var refVal = n ? (n.ref || '') : (opts.ref || '');
    var audMode = mode === 'edit' ? 'fixed' : (sids ? 'students' : (types.length ? 'types' : 'all'));
    ui.sheet = { kind: 'notice', mode: mode, editId: n ? n.id : null, studentIds: sids, audMode: audMode };

    var catOpts = NOTICE_CATS.map(function (c) {
      return '<option value="' + esc(c[0]) + '"' + (catVal === c[0] ? ' selected' : '') + '>' + esc(c[0]) + '</option>';
    }).join('');
    var body = '<div class="field"><label class="label" for="ntTitle">公告標題</label>' +
      '<input class="input" id="ntTitle" type="text" maxlength="120" placeholder="請輸入公告標題" value="' + esc(titleVal) + '"></div>' +
      '<div class="field"><label class="label" for="ntCat">類別</label><select class="select" id="ntCat">' + catOpts + '</select></div>' +
      '<div class="field"><label class="label" for="ntBody">公告內文</label>' +
      '<textarea class="textarea" id="ntBody" rows="5" maxlength="4000" placeholder="輸入公告內容（可包含 https:// 網址）">' + esc(bodyVal) + '</textarea>' +
      counterHtml('ntCount', bodyVal, '公告內文') + '</div>' +
      '<label class="check" style="margin-top:6px"><input type="checkbox" id="ntPin"' + (pinVal ? ' checked' : '') + '><span>置頂顯示（排在公告列表最上方）</span></label>';

    if (mode === 'edit') {
      var rl = refLabel(n.ref);
      body += '<div class="readonly-value" style="margin-top:8px;font-size:13.5px">通知對象：' + esc(audienceText(n)) +
        (rl ? '・連到應繳項目：' + esc(rl) : '') + '</div>';
    } else {
      var audChips = (sids ? '<button type="button" class="chipbtn" data-sact="audMode" data-v="students" aria-pressed="' + (audMode === 'students' ? 'true' : 'false') + '">未繳學生（' + sids.length + ' 位）</button>' : '') +
        '<button type="button" class="chipbtn" data-sact="audMode" data-v="all" aria-pressed="' + (audMode === 'all' ? 'true' : 'false') + '">全部學生</button>' +
        '<button type="button" class="chipbtn" data-sact="audMode" data-v="types" aria-pressed="' + (audMode === 'types' ? 'true' : 'false') + '">依計畫多選</button>';
      var typeChecks = TYPES.map(function (tp) {
        var ck = types.indexOf(tp) >= 0;
        return '<label class="check" style="min-height:42px;padding:8px 10px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--raised);align-items:center">' +
          '<input type="checkbox" name="ntType" value="' + esc(tp) + '"' + (ck ? ' checked' : '') + ' style="margin:0"><span class="wrap">' + esc(LX.PLAN_TYPES[tp].short) + '</span></label>';
      }).join('');
      var refOpts = '<option value="">（不連結應繳項目）</option>' + TYPES.map(function (tp) {
        var T = LX.PLAN_TYPES[tp];
        return '<optgroup label="' + esc(T.name) + '">' + (LX.ITEM_DEFS[tp] || []).map(function (df) {
          var rv = tp + '.' + df.key;
          return '<option value="' + esc(rv) + '"' + (refVal === rv ? ' selected' : '') + '>' + esc(T.short + '・' + df.title) + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
      body += '<div class="field" style="margin-top:10px"><span class="label">通知對象</span>' +
        '<div class="chips" role="group" aria-label="通知對象" style="flex-wrap:wrap;overflow:visible">' + audChips + '</div>' +
        '<div id="ntTypesBox"' + (audMode === 'types' ? '' : ' hidden') + ' style="margin-top:8px;display:' + (audMode === 'types' ? 'grid' : 'none') + ';grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px">' +
        typeChecks + '</div></div>' +
        '<div class="field"><label class="label" for="ntRef">連到應繳項目（選填）</label><select class="select" id="ntRef">' + refOpts + '</select></div>';
    }

    var foot = '<div class="row" style="width:100%;justify-content:space-between;gap:10px">' +
      '<span class="faint num" id="ntAudLive"></span>' +
      '<div class="row" style="gap:8px"><button type="button" class="btn" data-sclose>取消</button>' +
      '<button type="button" class="btn primary" id="btnSaveNotice" data-sact="saveNotice">' +
      (mode === 'edit' ? '儲存變更' : (mode === 'remind' ? '發送提醒' : '發布公告')) + '</button></div></div>';
    openSheet(mode === 'edit' ? '編輯公告' : (mode === 'remind' ? '提醒未繳學生' : '發布公告'), body, foot, triggerEl, '#ntTitle');
    syncSheet();
  }

  function openRemindSheet(type, key, triggerEl) {
    if (!me()) return;
    var sids = LX.pendingFor(type, key);
    if (!sids.length) { toast('目前沒有未繳學生'); return; }
    var info = LX.dueInfo(type, key), T = LX.PLAN_TYPES[type];
    if (!info || !T) return;
    var title = '提醒：' + planLabel(type) + '「' + info.def.title + '」' + LX.fmtDateTime(info.due) + ' 截止';
    var past = LX.toDate(info.due) < LX.NOW;
    var body = past
      ? '你參加的「' + T.name + '」尚有「' + info.def.title + '」（原訂 ' + LX.fmtDate(info.due, true) + ' 截止）尚未送出，請儘快至平台完成補交；若有被退回需修改的內容，也請依老師說明修正後重新送出。'
      : '你參加的「' + T.name + '」應繳項目「' + info.def.title + '」將於 ' + LX.fmtDate(info.due, true) + ' 截止，目前尚未收到你的送出紀錄，請於截止前至平台完成填寫並送出。';
    openNoticeSheet({ mode: 'remind', cat: '提醒', title: title, body: body, studentIds: sids, ref: type + '.' + key }, triggerEl);
  }

  function saveNotice() {
    if (!me() || !ui.sheet || ui.sheet.kind !== 'notice' || locked('saveNotice')) return;
    var sh = ui.sheet;
    var ti = document.getElementById('ntTitle'), ca = document.getElementById('ntCat'), bo = document.getElementById('ntBody'), pi = document.getElementById('ntPin'), rf = document.getElementById('ntRef');
    var title = ti ? ti.value.trim() : '', cat = ca ? ca.value : '說明', body = bo ? bo.value.trim() : '', pinned = !!(pi && pi.checked);
    if (!title) { toast('請填寫公告標題'); if (ti) ti.focus(); return; }
    if (!reasonOk(body)) { toast('公告內文至少 ' + MIN_REASON + ' 字'); if (bo) bo.focus(); return; }
    var saved = null;
    if (sh.mode === 'edit') {
      ui.quiet = true;
      try { saved = LX.updateNotice(sh.editId, { title: title, cat: cat, body: body, pinned: pinned }); } finally { ui.quiet = false; }
      if (!saved) { toast('無法更新公告'); return; }
      setLock('saveNotice', 500);
      dlg.close();
      toast('已更新公告');
      render();
      return;
    }
    var types = null, studentIds = null;
    if (sh.audMode === 'students') studentIds = sh.studentIds;
    else if (sh.audMode === 'types') {
      types = selectedNoticeTypes();
      if (!types.length) { toast('請至少勾選一個通知計畫'); return; }
    }
    var audCount = draftNoticeAudienceCount();
    if (audCount <= 0) { toast('所選對象目前沒有參與學生'); return; }
    var ref = rf && rf.value ? rf.value : null;
    ui.quiet = true;
    try { saved = LX.postNotice({ title: title, body: body, cat: cat, pinned: pinned, types: types, studentIds: studentIds, ref: ref }); } finally { ui.quiet = false; }
    if (!saved) { toast('發布失敗，請確認欄位內容'); return; }
    var nCnt = LX.noticeAudience(saved).length;
    setLock('saveNotice', 500);
    dlg.close();
    toast(sh.mode === 'remind' || studentIds ? '已提醒 ' + nCnt + ' 位學生' : '已發布公告（通知 ' + nCnt + ' 位學生）');
    render();
  }

  function openExtendSheet(type, key, triggerEl) {
    if (!me()) return;
    var info = LX.dueInfo(type, key), T = LX.PLAN_TYPES[type];
    if (!info || !T) return;
    var baseMs = Math.max(LX.toDate(info.origDue).getTime(), LX.NOW.getTime());
    var defDue = info.extended && LX.toDate(info.due) > LX.NOW ? info.due.slice(0, 16) : LX.isoDay(new Date(baseMs + 5 * 86400000)) + 'T23:59';
    var initTxt = mkExtendNoticeText(type, info, defDue);
    var auTypes = extendAudience(type, info), audN = LX.noticeAudience({ types: auTypes }).length;
    ui.sheet = { kind: 'extend', type: type, key: key, origDue: info.origDue, customTitle: false, customBody: false };

    var body = '<div class="readonly-value" style="font-size:13.5px;margin-bottom:14px"><b>' + esc(T.name + '・' + info.def.title) + '</b>' +
      '<div class="muted" style="margin-top:4px">原訂截止：' + esc(LX.fmtDate(info.origDue, true)) +
      (info.extended ? '・目前截止：' + esc(LX.fmtDate(info.due, true)) : '') + '</div></div>' +
      '<div class="field"><label class="label" for="exDue">新的截止日期與時間</label>' +
      '<input class="input" type="datetime-local" id="exDue" min="' + esc(LX.toDate(info.origDue) > LX.NOW ? info.origDue.slice(0, 16) : LX.isoDay(LX.NOW) + 'T00:00') + '" value="' + esc(defDue) + '">' +
      '<div class="help" id="exDueMsg" style="margin-top:6px"></div></div>' +
      '<label class="check" style="margin-top:8px"><input type="checkbox" id="exPost" checked>' +
      '<span>同時發布公告通知相關學生（' + esc(auTypes ? planLabel(type) : '全部學生') + '，共 ' + audN + ' 位）</span></label>' +
      '<div id="exNoticeBox" style="margin-top:8px;padding:12px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--raised)">' +
      '<div class="field"><label class="label" for="exTitle">公告標題</label><input class="input" id="exTitle" type="text" maxlength="120" value="' + esc(initTxt.title) + '"></div>' +
      '<div class="field"><label class="label" for="exBody">公告內文</label><textarea class="textarea" id="exBody" rows="4" maxlength="4000">' + esc(initTxt.body) + '</textarea>' +
      counterHtml('exCount', initTxt.body, '公告內文') + '</div></div>';

    var foot = '<button type="button" class="btn" data-sclose>取消</button>' +
      '<button type="button" class="btn primary" id="btnSaveExtend" data-sact="saveExtend">儲存延長設定</button>';
    openSheet('延長收件截止', body, foot, triggerEl, '#exDue');
    syncSheet();
  }

  function saveExtend() {
    if (!me() || !ui.sheet || ui.sheet.kind !== 'extend' || locked('saveExtend')) return;
    var sh = ui.sheet, di = document.getElementById('exDue'), ck = document.getElementById('exPost');
    var eti = document.getElementById('exTitle'), ebo = document.getElementById('exBody');
    var dueVal = di ? String(di.value || '').slice(0, 16) : '';
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dueVal) || isNaN(LX.toDate(dueVal).getTime()) || LX.toDate(dueVal) <= dueFloor(sh.origDue)) {
      toast('新的截止時間必須晚於原截止時間，也要晚於現在');
      if (di) di.focus();
      return;
    }
    var curInfo = LX.dueInfo(sh.type, sh.key);
    if (curInfo && curInfo.extended && curInfo.due.slice(0, 16) === dueVal) {
      dlg.close();
      toast('截止時間與目前設定相同，未做變更');
      return;
    }
    var postOn = !!(ck && ck.checked), nTitle = eti ? eti.value.trim() : '', nBody = ebo ? ebo.value.trim() : '';
    if (postOn) {
      if (!nTitle) { toast('請填寫公告標題'); if (eti) eti.focus(); return; }
      if (!reasonOk(nBody)) { toast('公告內文至少 ' + MIN_REASON + ' 字'); if (ebo) ebo.focus(); return; }
    }
    var ok = false, posted = null;
    ui.quiet = true;
    try {
      if (postOn) posted = LX.postNotice({ title: nTitle, body: nBody, cat: '重要', pinned: false, types: extendAudience(sh.type, curInfo), studentIds: null, ref: sh.type + '.' + sh.key });
      ok = LX.extendDue(sh.type, sh.key, dueVal, posted ? posted.id : null);
      if (!ok && posted) LX.deleteNotice(posted.id);
    } finally { ui.quiet = false; }
    if (!ok) { toast('延長失敗，新截止時間必須晚於原截止時間'); return; }
    setLock('saveExtend', 500);
    dlg.close();
    toast((posted ? '已延長截止時間並發布公告' : '已延長截止時間') + (curInfo.noticeId ? '，上一則延長公告已撤下' : ''));
    render();
  }

  function selectedActTypes() {
    if (!dlg) return [];
    return Array.prototype.map.call(dlg.querySelectorAll('input[name="acType"]:checked'), function (c) { return c.value; });
  }
  function hideActErr() {
    var box = document.getElementById('acErr');
    if (box) { box.hidden = true; box.style.display = 'none'; box.textContent = ''; }
  }
  function failAct(el, msg) {
    var box = document.getElementById('acErr');
    if (box) {
      box.textContent = msg;
      box.hidden = false;
      box.style.display = 'block';
    }
    if (el) {
      el.setAttribute('aria-invalid', 'true');
      el.style.borderColor = 'var(--danger)';
      if (el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'auto' });
      if (el.focus) el.focus({ preventScroll: true });
    }
    toast(msg);
  }
  function mkActivityNoticeBody(act) {
    var lines = [];
    if (act.desc) lines.push(act.desc);
    var rewardText = act.reward || (act.facet === '博雅認證' && act.level ? '博雅認證 ' + act.level : '依活動規定辦理');
    var info = [
      '・時間：' + fmtActTime(act),
      '・地點：' + (act.place || '詳見報名頁面')
    ];
    if (act.unit) info.push('・主辦單位：' + act.unit + '（' + actFacetText(act) + '）');
    if (act.quota) info.push('・名額：' + act.quota + ' 人');
    if (act.regDeadline) info.push('・報名截止：' + LX.fmtDate(act.regDeadline, true));
    info.push('・可認列內容：' + rewardText);
    lines.push(info.join('\n'));
    if (act.regUrl) lines.push('報名連結：' + act.regUrl);
    return lines.join('\n\n');
  }
  function openActivitySheet(triggerEl) {
    if (!me()) return;
    ui.sheet = { kind: 'activity', audMode: 'all' };
    var facetOpts = ACTIVITY_FACETS.map(function (f) {
      return '<option value="' + esc(f) + '"' + (f === '勵學基金' ? ' selected' : '') + '>' + esc(f) + '</option>';
    }).join('');
    var levelOpts = LIBERAL_LEVELS.map(function (lv) {
      return '<option value="' + esc(lv) + '"' + (lv === 'L1' ? ' selected' : '') + '>' + esc(lv) + '</option>';
    }).join('');
    var typeChecks = TYPES.map(function (tp) {
      return '<label class="check" style="min-height:42px;padding:8px 10px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--raised);align-items:center">' +
        '<input type="checkbox" name="acType" value="' + esc(tp) + '" style="margin:0"><span class="wrap">' + esc(LX.PLAN_TYPES[tp].short) + '</span></label>';
    }).join('');
    var body = '<div class="callout info wrap" style="margin-bottom:16px;padding:10px 14px;font-size:13.5px">' + esc(ACT_API_NOTE) + '</div>' +
      '<div class="callout danger wrap" id="acErr" hidden style="display:none;margin-bottom:14px;padding:10px 14px;font-size:13.5px" role="alert"></div>' +
      '<div class="field"><label class="label" for="acTitle">活動標題<span class="req">*</span></label>' +
      '<input class="input" id="acTitle" type="text" maxlength="80" placeholder="請輸入活動名稱"></div>' +
      '<div class="field"><label class="label" for="acUnit">主辦單位</label>' +
      '<input class="input" id="acUnit" type="text" maxlength="40" value="勵學基金辦公室" placeholder="預設：勵學基金辦公室"></div>' +
      '<div class="field"><label class="label" for="acFacet">面向</label>' +
      '<select class="select" id="acFacet">' + facetOpts + '</select></div>' +
      '<div class="field" id="acLevelField" hidden style="display:none"><label class="label" for="acLevel">博雅等級</label>' +
      '<select class="select" id="acLevel">' + levelOpts + '</select></div>' +
      '<div class="field"><label class="label" for="acStart">開始時間<span class="req">*</span></label>' +
      '<input class="input" type="datetime-local" id="acStart"></div>' +
      '<div class="field"><label class="label" for="acEnd">結束時間</label>' +
      '<div class="help">選填；未填則與開始時間相同</div>' +
      '<input class="input" type="datetime-local" id="acEnd"></div>' +
      '<div class="field"><label class="label" for="acPlace">地點</label>' +
      '<input class="input" id="acPlace" type="text" maxlength="60" placeholder="例如：人文大樓 H105、學務處 3F 會議室"></div>' +
      '<div class="field"><label class="label" for="acQuota">名額</label>' +
      '<input class="input num" type="number" id="acQuota" min="1" max="9999" step="1" inputmode="numeric" placeholder="選填（正整數），例如：60"></div>' +
      '<div class="field"><label class="label" for="acRegDeadline">報名截止</label>' +
      '<input class="input" type="datetime-local" id="acRegDeadline"></div>' +
      '<div class="field"><label class="label" for="acRegUrl">報名連結</label>' +
      '<div class="help">預設東海大學活動報名系統，只接受 https:// 網址</div>' +
      '<input class="input" id="acRegUrl" type="url" maxlength="300" value="' + esc(TEVENT_URL) + '" placeholder="https://..."></div>' +
      '<div class="field"><label class="label" for="acReward">可認列內容</label>' +
      '<input class="input" id="acReward" type="text" maxlength="120" placeholder="例如：博雅認證 L1 一堂、職涯輔導勵學金"></div>' +
      '<div class="field" id="acTargetField"><span class="label">推薦對象</span>' +
      '<div class="chips" role="group" aria-label="推薦對象" style="flex-wrap:wrap;overflow:visible">' +
      '<button type="button" class="chipbtn" data-sact="actAudMode" data-v="all" aria-pressed="true">全部勵學生</button>' +
      '<button type="button" class="chipbtn" data-sact="actAudMode" data-v="types" aria-pressed="false">依計畫多選</button></div>' +
      '<div id="acTypesBox" hidden style="margin-top:8px;display:none;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px">' +
      typeChecks + '</div></div>' +
      '<div class="field"><label class="label" for="acDesc">說明</label>' +
      '<textarea class="textarea" id="acDesc" rows="3" maxlength="400" style="min-height:88px" placeholder="選填，活動內容簡介或注意事項"></textarea></div>' +
      '<label class="check" style="margin-top:12px"><input type="checkbox" id="acPostNotice" checked>' +
      '<span class="wrap">同時發布公告（類別「活動」，自動帶入時間、地點與可認列內容）</span></label>';
    var foot = '<div class="row" style="width:100%;justify-content:space-between;gap:10px">' +
      '<span class="faint num" id="acAudLive"></span>' +
      '<div class="row" style="gap:8px"><button type="button" class="btn" data-sclose>取消</button>' +
      '<button type="button" class="btn primary" id="btnSaveActivity" data-sact="saveActivity">新增活動</button></div></div>';
    openSheet('新增活動', body, foot, triggerEl, '#acTitle');
    syncSheet();
  }
  function saveActivity() {
    if (!me() || !ui.sheet || ui.sheet.kind !== 'activity' || locked('saveActivity')) return;
    hideActErr();
    var tiEl = document.getElementById('acTitle'), unEl = document.getElementById('acUnit');
    var faEl = document.getElementById('acFacet'), lvEl = document.getElementById('acLevel');
    var stEl = document.getElementById('acStart'), enEl = document.getElementById('acEnd');
    var plEl = document.getElementById('acPlace'), quEl = document.getElementById('acQuota');
    var rdEl = document.getElementById('acRegDeadline'), urEl = document.getElementById('acRegUrl');
    var rwEl = document.getElementById('acReward'), dsEl = document.getElementById('acDesc');
    var pnEl = document.getElementById('acPostNotice');

    var title = String(tiEl ? tiEl.value : '').trim();
    if (!title) { failAct(tiEl, '請填寫「活動標題」（必填欄位）'); return; }

    var unit = String(unEl ? unEl.value : '').trim();
    var facet = faEl ? faEl.value : '';
    if (ACTIVITY_FACETS.indexOf(facet) < 0) { failAct(faEl, '「面向」選項不正確，請重新選擇'); return; }

    var level = null;
    if (facet === '博雅認證') {
      level = lvEl ? lvEl.value : '';
      if (LIBERAL_LEVELS.indexOf(level) < 0) { failAct(lvEl, '面向為博雅認證時，請選擇「博雅等級」（L0、L1 或 L2）'); return; }
    }

    var startBad = !!(stEl && stEl.validity && stEl.validity.badInput);
    var startRaw = String(stEl ? stEl.value : '').trim();
    var start = startBad ? null : normDateTime(startRaw);
    if (!start) {
      failAct(stEl, startRaw || startBad ? '「開始時間」格式不正確，請輸入有效的日期與時間' : '請填寫「開始時間」（必填欄位）');
      return;
    }

    var endBad = !!(enEl && enEl.validity && enEl.validity.badInput);
    var endRaw = String(enEl ? enEl.value : '').trim();
    var end = '';
    if (endBad || endRaw) {
      end = endBad ? null : normDateTime(endRaw);
      if (!end) { failAct(enEl, '「結束時間」格式不正確，請輸入有效的日期與時間'); return; }
      if (end < start) { failAct(enEl, '「結束時間」不能早於「開始時間」'); return; }
    }

    var place = String(plEl ? plEl.value : '').trim();
    var qBad = !!(quEl && quEl.validity && quEl.validity.badInput);
    var qRaw = String(quEl ? quEl.value : '').trim();
    var quota = null;
    if (qBad || qRaw) {
      if (qBad || !/^\d+$/.test(qRaw) || Number(qRaw) < 1 || Number(qRaw) > 9999) {
        failAct(quEl, '「名額」請輸入 1 到 9,999 的正整數（不限名額可留空）');
        return;
      }
      quota = Number(qRaw);
    }

    var rdBad = !!(rdEl && rdEl.validity && rdEl.validity.badInput);
    var rdRaw = String(rdEl ? rdEl.value : '').trim();
    var regDeadline = null;
    if (rdBad || rdRaw) {
      regDeadline = rdBad ? null : normDateTime(rdRaw);
      if (!regDeadline) { failAct(rdEl, '「報名截止」格式不正確，請輸入有效的日期與時間'); return; }
      if (regDeadline > (end || start)) { failAct(rdEl, '「報名截止」不能晚於活動結束時間'); return; }
    }

    var urlRaw = String(urEl ? urEl.value : '').trim();
    if (!urlRaw || !isHttpsUrl(urlRaw)) {
      failAct(urEl, !urlRaw ? '請填寫「報名連結」（只接受 https:// 網址）' : '「報名連結」只接受 https:// 開頭的有效網址');
      return;
    }
    var regUrl = urlRaw.replace(/^https:\/\//i, 'https://');

    var forTypes = null;
    if (ui.sheet.audMode === 'types') {
      forTypes = selectedActTypes();
      if (!forTypes.length) {
        var firstChk = dlg.querySelector('input[name="acType"]') || dlg.querySelector('[data-sact="actAudMode"][data-v="types"]');
        failAct(firstChk, '「推薦對象」選擇依計畫多選時，請至少勾選 1 個計畫');
        return;
      }
    }

    var reward = String(rwEl ? rwEl.value : '').trim();
    var desc = String(dsEl ? dsEl.value : '').trim();
    var postOn = !!(pnEl && pnEl.checked);
    var created = null, postedNotice = null;

    ui.quiet = true;
    try {
      created = LX.postActivity({
        title: title,
        unit: unit || '勵學基金辦公室',
        facet: facet,
        level: facet === '博雅認證' ? level : null,
        start: start,
        end: end || start,
        place: place,
        quota: quota,
        regDeadline: regDeadline,
        regUrl: regUrl,
        reward: reward,
        forTypes: forTypes,
        desc: desc
      });
      if (created && postOn) {
        postedNotice = LX.postNotice({
          cat: '活動',
          title: created.title,
          body: mkActivityNoticeBody(created),
          pinned: false,
          types: created.forTypes,
          studentIds: null,
          ref: null
        });
      }
    } finally {
      ui.quiet = false;
    }
    if (!created) {
      failAct(!title ? tiEl : stEl, !title ? '「活動標題」未填寫，新增失敗' : '「開始時間」格式不正確，新增失敗');
      return;
    }
    setLock('saveActivity', 500);
    dlg.close();
    toast(postedNotice ? '已新增活動並同步發布公告' : '已新增活動');
    render();
  }

  /* ---------- 判斷與動作 ---------- */
  function setDis(id, v) { var b = document.getElementById(id); if (b) b.disabled = !!v; }
  function syncCounter(id, val, idleText) {
    var el = document.getElementById(id);
    if (!el) return;
    var c = counterInfo(val, idleText);
    el.className = c.cls;
    el.textContent = c.text;
  }
  function syncButtons() {
    var r = route();
    if (r.n !== 'review') return;
    var id = r.id, jv = dv('j:' + id);
    syncCounter('jCount', jv, '退回時必填');
    setDis('btnReturn', !reasonOk(jv));
    setDis('btnComment', !dv('c:' + id).trim());
  }
  function goQueue(delta) {
    var r = route();
    if (r.n !== 'review') return;
    var q = queue(), idx = -1;
    q.forEach(function (o, i) { if (o.id === r.id) idx = i; });
    if (idx >= 0) {
      var n = idx + delta;
      if (n >= 0 && n < q.length) { ui.focusMain = true; location.hash = '#/review/' + encodeURIComponent(q[n].id); }
    } else if (delta > 0 && q.length) {
      ui.focusMain = true;
      location.hash = '#/review/' + encodeURIComponent(q[0].id);
    }
  }
  function judge(kind, id) {
    if (locked('judge')) return;
    var t = me(), x = LX.item(id);
    if (!t || !x) return;
    if (kind === 'return' && !reasonOk(dv('j:' + id))) {
      toast('退回原因至少 ' + MIN_REASON + ' 字，請寫明需要修改的地方');
      var jt = document.getElementById('jtext'); if (jt) jt.focus();
      return;
    }
    blurActive();
    var q = queue(), idx = -1, ok = false, msg = '', nm = x.student.name + '・' + x.def.title;
    q.forEach(function (o, i) { if (o.id === id) idx = i; });
    var seen = ui.seen && ui.seen.id === id ? ui.seen.at : null;
    ui.quiet = true;
    try {
      if (t.kind === 'office' && x.state === 'submitted') {
        if (kind === 'approve') { ok = LX.approve(id, dv('j:' + id).trim(), seen); msg = '已通過：' + nm; }
        else if (kind === 'return') { ok = LX.returnItem(id, 'office', dv('j:' + id), seen); msg = '已退回：' + nm; }
      }
    } finally { ui.quiet = false; }
    if (!ok) {
      var cur = LX.item(id);
      if (cur && (cur.state === 'draft' || cur.state === 'todo')) toast('學生已撤回或尚未送出此項目，畫面已更新');
      else if (cur && (cur.state === 'approved' || cur.state === 'returned')) toast('此項目已在其他分頁處理過，畫面已更新');
      else if (cur && cur.state === 'submitted') toast('學生剛才撤回後重新送出了，畫面已換成新的內容，請看過再審');
      else toast('無法完成操作，請確認內容後再試');
      render();
      return;
    }
    setLock('judge', 600);
    ui.focusMain = true;
    delete drafts['j:' + id];
    toast(msg);
    var rest = queue(), next = (idx >= 0 ? rest[idx] : null) || rest[0];
    if (next) { ui.done = null; location.hash = '#/review/' + encodeURIComponent(next.id); }
    else { ui.done = { id: id }; render(); window.scrollTo(0, 0); }
  }

  function actReviewId(el) {
    var r = route(), id = el && el.getAttribute('data-id');
    if (r.n !== 'review' || (id && id !== r.id)) return null;
    return r.id;
  }

  function resetUiState() {
    drafts = {}; ui.done = null; ui.paySel = {}; ui.revSel = {}; ui.impRes = null; ui.pastActOpen = false;
    ui.hplan = 'all'; ui.stQ = ''; ui.stPlan = 'all'; ui.stState = 'all';
  }

  var A = {
    login: function (el) {
      setSess(el.getAttribute('data-id')); ui.shellFor = null;
      if (!location.hash || location.hash === '#') location.hash = '#/';
      render(); window.scrollTo(0, 0);
    },
    logout: function () {
      if (dlg && dlg.open) { ui.fromPop = true; dlg.close(); ui.fromPop = false; }
      setSess(null); ui.shellFor = null; resetUiState(); closeSearch(true);
      location.hash = '#/'; render(); window.scrollTo(0, 0);
    },
    reset: function () {
      if (!window.confirm('重設後所有示範資料會回到初始狀態，確定要重設嗎？')) return;
      resetUiState();
      blurActive();
      ui.quiet = true;
      try { LX.reset(); } finally { ui.quiet = false; }
      toast('已重設示範資料');
      if (location.hash !== '#/') location.hash = '#/';
      else render();
      window.scrollTo(0, 0);
    },
    jump: function (el, e) {
      e.preventDefault();
      var t = document.getElementById(el.getAttribute('data-to'));
      if (!t) return;
      t.scrollIntoView({ behavior: mq('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      var hd = t.querySelector('h2');
      if (hd) { hd.setAttribute('tabindex', '-1'); hd.style.outline = 'none'; hd.focus({ preventScroll: true }); }
    },
    hplan: function (el) { ui.hplan = el.getAttribute('data-v'); render(); },
    stplan: function (el) { ui.stPlan = el.getAttribute('data-v'); render(); },
    ststate: function (el) { ui.stState = el.getAttribute('data-v'); render(); },
    stclear: function () {
      ui.stQ = ''; ui.stPlan = 'all'; ui.stState = 'all';
      render();
      var inp = document.getElementById('stq');
      if (inp) inp.focus();
    },
    rtype: function (el) { ui.rType = el.getAttribute('data-v'); render(); },
    seedone: function () { ui.done = null; ui.focusMain = true; render(); },
    prev: function () { goQueue(-1); },
    next: function () { goQueue(1); },
    reason: function (el) {
      var id = actReviewId(el);
      if (!id) return;
      var tid = el.getAttribute('data-target') || 'jtext', ta = document.getElementById(tid);
      if (!ta) return;
      var cur = ta.value.trim(), tx = el.getAttribute('data-text');
      ta.value = cur ? cur + '\n' + tx : tx;
      drafts['j:' + id] = ta.value;
      syncButtons(); ta.focus();
    },
    approve: function (el) { var id = actReviewId(el); if (id) judge('approve', id); },
    return: function (el) { var id = actReviewId(el); if (id) judge('return', id); },
    reopen: function (el) {
      var id = actReviewId(el), inp = document.getElementById('reopenWhy');
      if (!id || !me() || locked('judge')) return;
      var r;
      ui.quiet = true;
      try { r = LX.reopen(id, inp ? inp.value : dv('ro:' + id)); } finally { ui.quiet = false; }
      if (!r.ok) { toast(r.msg); if (inp) inp.focus(); return; }
      setLock('judge', 600); blurActive(); delete drafts['ro:' + id];
      toast('已撤銷通過，回到審核中' + (r.awardsRemoved ? '，並收回 ' + r.awardsRemoved + ' 筆勵學金' : ''));
      ui.focusMain = true; render(); window.scrollTo(0, 0);
    },
    comment: function (el) {
      var id = actReviewId(el), t = me();
      if (!id || !t) return;
      var text = dv('c:' + id).trim();
      if (!text) return;
      blurActive(); delete drafts['c:' + id];
      ui.quiet = true;
      try { LX.comment(id, 'office', text); } finally { ui.quiet = false; }
      toast('已送出留言');
      render();
      var th = document.getElementById('tlHead');
      if (th) { th.setAttribute('tabindex', '-1'); th.style.outline = 'none'; th.focus({ preventScroll: true }); }
    },
    preview: function (el) { openPreview(el.getAttribute('data-name'), el); },
    newNotice: function (el) { openNoticeSheet({ mode: 'new' }, el); },
    editNotice: function (el) {
      if (!me()) return;
      var n = LX.notice(el.getAttribute('data-id'));
      if (n) openNoticeSheet({ mode: 'edit', notice: n }, el);
    },
    pinNotice: function (el) {
      if (!me()) return;
      var n = LX.notice(el.getAttribute('data-id'));
      if (!n) return;
      var nextPin = !n.pinned;
      ui.quiet = true;
      try { LX.updateNotice(n.id, { pinned: nextPin }); } finally { ui.quiet = false; }
      toast(nextPin ? '已置頂公告' : '已取消置頂');
      render();
    },
    delNotice: function (el) {
      if (!me() || locked('delNotice')) return;
      var n = LX.notice(el.getAttribute('data-id'));
      if (!n) return;
      if (!window.confirm('確定要刪除公告「' + n.title + '」嗎？刪除後無法復原。')) return;
      setLock('delNotice', 400);
      ui.quiet = true;
      try { LX.deleteNotice(n.id); } finally { ui.quiet = false; }
      toast('已刪除公告');
      if (route().n === 'notice') location.hash = '#/notices';
      else render();
    },
    newActivity: function (el) { openActivitySheet(el); },
    delActivity: function (el) {
      if (!me() || locked('delActivity')) return;
      var o = LX.activity(el.getAttribute('data-id'));
      if (!o) { toast('找不到這場活動，畫面已更新'); render(); return; }
      if (!window.confirm('確定要刪除活動「' + o.title + '」嗎？刪除後無法復原。')) return;
      setLock('delActivity', 400);
      blurActive();
      var ok = false;
      ui.quiet = true;
      try { ok = LX.deleteActivity(o.id); } finally { ui.quiet = false; }
      toast(ok ? '已刪除活動：' + o.title : '刪除失敗，活動可能已被移除');
      render();
    },
    remind: function (el) { openRemindSheet(el.getAttribute('data-type'), el.getAttribute('data-key'), el); },
    extend: function (el) { openExtendSheet(el.getAttribute('data-type'), el.getAttribute('data-key'), el); },
    cleardue: function (el) {
      if (!me() || locked('cleardue')) return;
      var type = el.getAttribute('data-type'), key = el.getAttribute('data-key');
      var info = LX.dueInfo(type, key), T = LX.PLAN_TYPES[type];
      if (!info || !T || !info.extended) return;
      if (!window.confirm('確定要將「' + T.short + '・' + info.def.title + '」恢復為原截止時間（' + LX.fmtDate(info.origDue, true) + '）嗎？\n\n' +
        (info.noticeId ? '當時一起發布的延長公告會同時撤下。' : '如果先前有公告提到延長，請另外到「公告管理」修改或刪除。'))) return;
      setLock('cleardue', 400);
      ui.quiet = true;
      try { LX.clearDue(type, key); } finally { ui.quiet = false; }
      toast('已恢復原截止時間' + (info.noticeId ? '，延長公告已撤下' : ''));
      render();
    },
    csv: function () { downloadCsv(); },
    print: function () { window.print(); },

    /* 統一登入頁 */
    loginSso: function () {
      setSess('office'); ui.shellFor = null;
      if (!location.hash || location.hash === '#') location.hash = '#/';
      render(); window.scrollTo(0, 0);
      toast('示範站以何佩珊（承辦）的身分登入；正式版會導向學校單一登入');
    },
    loginStu: function () {
      setSess(null);
      try { sessionStorage.setItem('lx-student', 's01'); } catch (e) { /* 隱私模式 */ }
      location.href = '../';
    },

    /* 勵學金撥款 */
    setAmt: function (el) {
      if (!me() || locked('setAmt')) return;
      var id = el.getAttribute('data-id'), inp = document.getElementById('amt-' + id);
      var bad = !!(inp && inp.validity && inp.validity.badInput);
      var raw = String(inp ? inp.value : dv('amt:' + id)).trim();
      if (!bad && !raw) { toast('請輸入核定金額（0 到 100,000 的整數）'); if (inp) inp.focus(); return; }
      if (bad || !/^\d+$/.test(raw) || Number(raw) > 100000) {
        toast('核定金額請輸入 0 到 100,000 的整數（不可為負數或小數）');
        if (inp) inp.focus();
        return;
      }
      var n = Number(raw), ok = false;
      setLock('setAmt', 450);
      blurActive();
      ui.quiet = true;
      try { ok = LX.setAwardAmount(id, n); } finally { ui.quiet = false; }
      if (ok) { delete drafts['amt:' + id]; toast('已核定 ' + LX.money(n)); }
      else toast('這筆勵學金已排入批次，不能再改金額');
      render();
    },
    clearAmt: function (el) {
      if (!me() || locked('setAmt')) return;
      setLock('setAmt', 450); blurActive();
      var ok; ui.quiet = true; try { ok = LX.clearAwardAmount(el.getAttribute('data-id')); } finally { ui.quiet = false; }
      toast(ok ? '已退回「金額待核定」，請重新填寫金額' : '這筆勵學金已排入批次，不能再改金額'); render();
    },
    createBatch: function () {
      if (!me() || locked('createBatch')) return;
      var readyIds = {};
      LX.awards().forEach(function (a) { if (LX.payable(a)) readyIds[a.id] = 1; });
      var ids = Object.keys(ui.paySel).filter(function (k) { return ui.paySel[k] && readyIds[k]; });
      if (!ids.length) {
        toast('請先勾選要排入批次的勵學金');
        var allChk = document.getElementById('payAll');
        if (allChk && !allChk.disabled) allChk.focus();
        return;
      }
      var mEl = document.getElementById('payMonth');
      var month = String(mEl ? mEl.value : dv('payMonth', '')).trim();
      drafts.payMonth = month;
      if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) {
        toast('請選擇有效的撥款月份');
        if (mEl) mEl.focus();
        return;
      }
      setLock('createBatch', 600);
      blurActive();
      var b = null;
      ui.quiet = true;
      var tEl = document.getElementById('payTitle'), bTitle = String(tEl ? tEl.value : dv('payTitle', '')).trim();
      try { b = LX.createBatch(month, ids, bTitle); } finally { ui.quiet = false; }
      if (b) delete drafts.payTitle;
      if (!b) { toast('沒有可以排入的項目（可能已被排入其他批次）'); render(); return; }
      ui.paySel = {};
      toast('已建立「' + b.title + '」，合計 ' + LX.money(LX.batchTotal(b)));
      render();
    },
    batchSend: function (el) {
      if (!me() || locked('batchSend')) return;
      var id = el.getAttribute('data-id'), c = LX.checkBatch(id);
      if (!c || c.batch.status !== 'draft') { toast('這個批次的狀態已經改變，畫面已更新'); render(); return; }
      if (!c.count) { toast('空白批次無法送出納組，請先刪除或重新建立'); return; }
      var okAcc = !c.missingAccount.length, okAmt = !c.nullAmount;
      function chk(ok, text) { return '<li style="display:flex;gap:8px;align-items:flex-start;margin-top:6px">' + badge(ok ? 'ok' : 'danger', ok ? '通過' : '未通過') + '<span class="wrap">' + esc(text) + '</span></li>'; }
      var rows = c.students.map(function (o) {
        return '<tr><td>' + stuCell({ name: o.name, no: o.no }) + '</td><td class="num nowrap">' + o.n + '</td><td class="num nowrap"><b>' + esc(LX.money(o.amount)) + '</b></td><td class="nowrap">' +
          (o.account ? esc(o.account) : badge('danger', '缺撥款帳戶')) + '</td></tr>';
      }).join('');
      var body = '<p class="muted">送交出納組前，請再核對一次清冊。送出後這個批次就不能再增減項目。</p>' +
        '<div class="stats" style="margin-top:12px"><div class="card"><div class="stat num">' + c.count + '<small>筆</small></div><div class="muted">勵學金</div></div>' +
        '<div class="card"><div class="stat num">' + c.students.length + '<small>位</small></div><div class="muted">學生</div></div>' +
        '<div class="card"><div class="stat num" style="font-size:22px">' + esc(LX.money(c.total)) + '</div><div class="muted">合計</div></div></div>' +
        '<ul style="list-style:none;padding:0;margin:14px 0 0">' +
        chk(okAmt, okAmt ? '每一筆都已核定金額' : '還有 ' + c.nullAmount + ' 筆金額未核定') +
        chk(okAcc, okAcc ? '每位學生都有撥款帳戶（東海學生資訊網）' : c.missingAccount.map(function (o) { return o.name; }).join('、') + ' 缺撥款帳戶，請學生到學生資訊網補齊') +
        chk(true, '身分證字號與完整帳號由後端產生出納清冊時向學生資訊網即時查詢（示範版只顯示末四碼）') + '</ul>' +
        '<div style="margin-top:14px">' + table(['學生', '筆數', '合計', '撥款帳戶'], rows) + '</div>' +
        '<div class="field" style="margin-top:14px"><label class="label" for="bsNote">給出納組的備註（選填）</label><textarea class="textarea" id="bsNote" maxlength="200" style="min-height:64px" placeholder="例如：本批為 115-1 期末一次撥款"></textarea></div>' +
        '<label class="check" style="margin-top:10px"><input type="checkbox" id="bsOk"' + (okAcc && okAmt ? '' : ' disabled') + '> 我已核對清冊內容無誤</label>';
      var foot = '<button type="button" class="btn ghost" data-sclose>取消</button><button type="button" class="btn primary" id="bsSend" data-sact="confirmSend" disabled>確認送出納組</button>';
      ui.sheet = { kind: 'batchSend', id: id, sig: c.sig };
      openSheet('最後確認：' + c.batch.title, body, foot, el, '#bsOk');
    },
    batchPaid: function (el) {
      if (!me() || locked('batchPaid')) return;
      var id = el.getAttribute('data-id'), b = LX.batch(id), inp = document.getElementById('paidDate-' + id);
      if (!b || b.status === 'draft') { toast('這個批次的狀態已經改變，畫面已更新'); render(); return; }
      var fixing = b.status === 'paid', rawDay = String(inp ? inp.value : dv('pd:' + id, '')).trim();
      drafts['pd:' + id] = rawDay;
      var day = parseIsoDay(rawDay);
      if (!day) { toast('請選擇有效的入帳日期'); if (inp) inp.focus(); return; }
      if (b.sentAt && day < LX.isoDay(b.sentAt)) {
        toast('入帳日不能早於送出納組日期（' + LX.fmtDate(b.sentAt) + '）');
        if (inp) inp.focus();
        return;
      }
      if (day > LX.isoDay(LX.NOW)) { toast('入帳日不能晚於今天，等款項入帳後再登錄'); if (inp) inp.focus(); return; }
      var full = day.replace(/-/g, '/');
      if (!window.confirm((fixing ? '把「' + b.title + '」的入帳日更正為 ' + full : '登錄「' + b.title + '」已於 ' + full + ' 入帳，合計 ' + LX.money(LX.batchTotal(b))) + '，確定嗎？學生端會同步顯示。')) return;
      setLock('batchPaid', 600);
      blurActive();
      var ok = false;
      ui.quiet = true;
      try { ok = LX.markBatch(id, 'paid', day); } finally { ui.quiet = false; }
      if (ok) delete drafts['pd:' + id];
      toast(ok ? (fixing ? '已更正入帳日 ' : '已登錄入帳日 ') + full : '這個批次的狀態已經改變，畫面已更新');
      render();
    },
    batchCsv: function (el) { downloadBatchCsv(el.getAttribute('data-id')); },
    rmBatchItem: function (el) {
      if (!me() || locked('rmBatchItem')) return;
      var aid = el.getAttribute('data-id');
      var aw = LX.awards().filter(function (a) { return a.id === aid; })[0];
      var b = aw && aw.batchId ? LX.batch(aw.batchId) : null;
      setLock('rmBatchItem', 400);
      blurActive();
      var ok = false;
      ui.quiet = true;
      try { ok = LX.removeFromBatch(aid); } finally { ui.quiet = false; }
      if (!ok) { toast('只有草稿批次可以移出項目'); render(); return; }
      var left = b ? LX.awards().filter(function (a) { return a.batchId === b.id; }).length : 1;
      toast(left === 0 && b
        ? '已移出最後一筆項目；「' + b.title + '」目前已空，可按「刪除空批次」移除'
        : '已移出批次，回到待排入');
      render();
    },
    delBatch: function (el) {
      if (!me() || locked('delBatch')) return;
      var id = el.getAttribute('data-id'), b = LX.batch(id);
      if (!b || b.status !== 'draft') { toast('只有空白的草稿批次可以刪除'); render(); return; }
      var hasItems = LX.awards().some(function (a) { return a.batchId === b.id; });
      if (hasItems) { toast('請先將批次內的項目移出後再刪除'); return; }
      setLock('delBatch', 400);
      blurActive();
      ui.quiet = true;
      try {
        LX.deleteBatch(b.id);
        delete drafts['pd:' + b.id];
      } finally { ui.quiet = false; }
      toast('已刪除空白草稿批次：' + b.title);
      render();
    },
    importCsv: function () { doImportCredits(); },
    revOk: function (el) {
      if (!me() || locked('rev')) return;
      var id = el.getAttribute('data-id'); setLock('rev', 300); blurActive();
      var n; ui.quiet = true; try { n = LX.reviewCredits([id], 'ok'); } finally { ui.quiet = false; }
      delete ui.revSel[id];
      toast(n ? '已通過，移到「待排入批次」' : '這筆已經處理過了'); render();
    },
    revOkSel: function () {
      if (!me() || locked('rev')) return;
      var ids = Object.keys(ui.revSel).filter(function (k) { return ui.revSel[k]; });
      if (!ids.length) { toast('請先勾選要通過的項目'); var ra = document.getElementById('revAll'); if (ra && !ra.disabled) ra.focus(); return; }
      setLock('rev', 400); blurActive();
      var n; ui.quiet = true; try { n = LX.reviewCredits(ids, 'ok'); } finally { ui.quiet = false; }
      ui.revSel = {};
      toast('已通過 ' + n + ' 筆，移到「待排入批次」'); render();
    },
    revReopen: function (el) {
      if (!me() || locked('rev')) return;
      setLock('rev', 300); blurActive();
      var n; ui.quiet = true; try { n = LX.reviewCredits([el.getAttribute('data-id')], 'reopen'); } finally { ui.quiet = false; }
      toast(n ? '已恢復成待確認' : '這筆已經處理過了'); render();
    },
    revReject: function (el) {
      if (!me() || locked('rev')) return;
      var id = el.getAttribute('data-id'), inp = document.getElementById('rej-' + id);
      var why = String(inp ? inp.value : dv('rej:' + id)).trim();
      if (why.length < 2) { toast('請寫不認列的原因（學生看得到）'); if (inp) inp.focus(); return; }
      setLock('rev', 400); blurActive();
      var n; ui.quiet = true; try { n = LX.reviewCredits([id], 'reject', why); } finally { ui.quiet = false; }
      delete ui.revSel[id]; delete drafts['rej:' + id];
      toast(n ? '已不認列，學生端會看到原因' : '這筆已經處理過了'); render();
    }
  };

  /* ---------- 事件（全部委派） ---------- */
  app.addEventListener('change', function (e) {   // 撥款頁的勾選框與日期／下拉草稿同步
    var el = e.target;
    if (el.id === 'payAll') {
      Array.prototype.forEach.call(app.querySelectorAll('input[data-pay-id]'), function (c) { ui.paySel[c.getAttribute('data-pay-id')] = el.checked; });
      syncPayBar();
      return;
    }
    if (el.id === 'revAll') {
      Array.prototype.forEach.call(app.querySelectorAll('input[data-rev-id]'), function (c) { ui.revSel[c.getAttribute('data-rev-id')] = el.checked; });
      syncPayBar();
      return;
    }
    if (el.hasAttribute && el.hasAttribute('data-rev-id')) {
      ui.revSel[el.getAttribute('data-rev-id')] = el.checked;
      syncPayBar();
      return;
    }
    if (el.hasAttribute && el.hasAttribute('data-pay-id')) {
      ui.paySel[el.getAttribute('data-pay-id')] = el.checked;
      syncPayBar();
      return;
    }
    var dk = el.getAttribute && el.getAttribute('data-draft');
    if (dk) { drafts[dk] = el.value; syncButtons(); }
  });
  document.addEventListener('compositionstart', function () { ui.ime = true; });
  document.addEventListener('compositionend', function (e) {
    ui.ime = false;
    var el = e.target;
    if (!el) return;
    if (dlg && dlg.open && dlg.contains(el)) { onSheetInput(e); return; }
    if (el.id === 'q') { ui.sq = el.value; ui.sel = -1; ui.sopen = true; renderResults(); }
    else if (el.getAttribute && el.getAttribute('data-act') === 'stq') {
      ui.stQ = el.value;
      var box = document.getElementById('stTable');
      if (box) box.innerHTML = studentTable();
    } else if (el.getAttribute && el.getAttribute('data-draft')) {
      drafts[el.getAttribute('data-draft')] = el.value;
      syncButtons();
    }
  });
  app.addEventListener('click', function (e) {
    if (e.target.closest('#results a')) { closeSearch(true); return; }
    var el = e.target.closest('[data-act]');
    if (el && app.contains(el)) {
      var f = A[el.getAttribute('data-act')];
      if (f) { f(el, e); return; }
    }
    var row = e.target.closest('[data-href]');
    if (row && !e.target.closest('a,button,input,select,textarea,label')) {
      if (window.getSelection && String(window.getSelection()).trim()) return;
      location.hash = row.getAttribute('data-href');
    }
  });
  app.addEventListener('mousedown', function (e) { if (e.target.closest('#results')) e.preventDefault(); });
  app.addEventListener('toggle', function (e) { if (e.target && e.target.id === 'pastActs') ui.pastActOpen = !!e.target.open; }, true);
  app.addEventListener('focusin', function (e) { if (e.target.id === 'q' && ui.sq.trim()) { ui.sopen = true; renderResults(); } });
  app.addEventListener('input', function (e) {
    var el = e.target;
    if (el.id === 'q') { ui.sq = el.value; ui.sel = -1; ui.sopen = true; renderResults(); return; }
    if (el.getAttribute('data-act') === 'stq') {
      ui.stQ = el.value;
      var box = document.getElementById('stTable');
      if (box) box.innerHTML = studentTable();
      return;
    }
    var key = el.getAttribute('data-draft');
    if (key) { drafts[key] = el.value; syncButtons(); }
  });
  app.addEventListener('keydown', function (e) {
    if (e.target.id !== 'q' || ui.ime || e.isComposing || e.keyCode === 229) return;
    var list = searchList();
    if (e.key === 'ArrowDown') {
      e.preventDefault(); ui.sopen = true;
      ui.sel = list.length ? (ui.sel < list.length - 1 ? ui.sel + 1 : 0) : -1;
      renderResults();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault(); ui.sopen = true;
      ui.sel = list.length ? (ui.sel > 0 ? ui.sel - 1 : list.length - 1) : -1;
      renderResults();
    } else if (e.key === 'Enter') {
      if (list.length) { e.preventDefault(); var s = list[ui.sel >= 0 ? ui.sel : 0]; closeSearch(true); location.hash = '#/student/' + encodeURIComponent(s.id); }
    } else if (e.key === 'Escape') { closeSearch(false); }
  });
  document.addEventListener('click', function (e) {
    if (ui.sopen && !e.target.closest('#search')) closeSearch(false);
  });
  function inHScroll(el) {
    var box = el && el.closest ? el.closest('.table-wrap, .chips, .sidenav') : null;
    return !!(box && box.scrollWidth > box.clientWidth + 1);
  }
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || ui.ime || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey || !me() || (dlg && dlg.open)) return;
    var tp = typing();
    if (e.key === '/' && !tp) {
      var q = document.getElementById('q');
      if (q) { e.preventDefault(); q.focus(); q.select(); }
      return;
    }
    if (tp || route().n !== 'review') return;
    if (e.key === 'j') { e.preventDefault(); goQueue(1); }
    else if (e.key === 'k') { e.preventDefault(); goQueue(-1); }
    else if (e.key === 'ArrowRight' && !inHScroll(document.activeElement)) { e.preventDefault(); goQueue(1); }
    else if (e.key === 'ArrowLeft' && !inHScroll(document.activeElement)) { e.preventDefault(); goQueue(-1); }
  });
  window.addEventListener('popstate', function () {
    if (ui.sheetBack > 0) { ui.sheetBack--; return; }
    if (dlg && dlg.open && !okToDiscard()) { try { history.pushState({ sheet: 1 }, ''); } catch (e) { /* ignore */ } return; }
    if (dlg && dlg.open) { ui.fromPop = true; dlg.close(); ui.fromPop = false; }
  });
  window.addEventListener('hashchange', function () {
    if (dlg && dlg.open) { ui.fromPop = true; dlg.close(); ui.fromPop = false; }
    ui.done = null; closeSearch(true); render(); window.scrollTo(0, 0);
  });
  [mqNarrow, mqDesk, mqWide].forEach(function (m) { listen(m, function () { ui.shellFor = null; render(); }); });
  LX.onChange(function () {
    if (ui.quiet) return;
    var t = me();
    if (!t) { render(); return; }
    if (typing() || ui.ime || ui.sopen || (dlg && dlg.open)) {
      renderNav();
      showStale();
      return;
    }
    render();
  });

  render();
})();
