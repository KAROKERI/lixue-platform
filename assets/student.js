/* 勵學基金繳交與審核平台｜學生端
   單頁應用（hash 路由），透過 window.LX 讀寫資料。 */
(function () {
  'use strict';

  var SESSION_KEY = 'lx-student';
  var DEMO_STUDENT_ID = 's01';
  var MAX_FILE_BYTES = 20 * 1024 * 1024;
  var ALLOWED_EXT_RE = /\.(pdf|jpe?g|png|heic|docx|pptx)$/i;
  var ALLOWED_EXT_LABEL = 'PDF、JPG、PNG、HEIC、DOCX、PPTX';

  var appEl = document.getElementById('app');
  if (!appEl || !window.LX) return;

  appEl.innerHTML =
    '<div id="lx-page"></div>' +
    '<dialog class="sheet" id="lx-sheet"></dialog>' +
    '<div id="lx-toast" aria-live="polite"></div>';

  var pageEl = document.getElementById('lx-page');
  var sheetEl = document.getElementById('lx-sheet');
  var toastEl = document.getElementById('lx-toast');

  /* ---------- 行內 SVG 圖示（20px，stroke=currentColor） ---------- */
  function svg(body) {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }
  var ICONS = {
    back: svg('<path d="M15 18l-6-6 6-6"/>'),
    chev: svg('<path d="M9 18l6-6-6-6"/>'),
    upload: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'),
    close: svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
    trash: svg('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
    ext: svg('<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>'),
    bell: svg('<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'),
    pen: svg('<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>'),
    link: svg('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
    copy: svg('<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    share: svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>'),
    calendar: svg('<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'),
    bookmark: svg('<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
    bookmarkFill: svg('<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="currentColor"/>')
  };

  /* ---------- 內嵌幾何插圖 ---------- */

  var HERO_ART_SVG =
    '<svg class="hero-art" viewBox="0 0 160 120" fill="none" aria-hidden="true">' +
      '<circle cx="110" cy="58" r="42" fill="rgba(255,255,255,0.12)"/>' +
      '<circle cx="110" cy="58" r="28" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-dasharray="4 4"/>' +
      '<rect x="14" y="34" width="84" height="58" rx="14" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.32)" stroke-width="1.5"/>' +
      '<rect x="26" y="48" width="44" height="7" rx="3.5" fill="rgba(255,255,255,0.82)"/>' +
      '<rect x="26" y="61" width="58" height="6" rx="3" fill="rgba(255,255,255,0.36)"/>' +
      '<rect x="26" y="73" width="38" height="7" rx="3.5" fill="#FFB84D"/>' +
      '<circle cx="116" cy="34" r="10" fill="#FFB14A"/>' +
      '<circle cx="40" cy="18" r="5" fill="#FF8C5A"/>' +
      '<circle cx="132" cy="94" r="6" fill="rgba(255,255,255,0.35)"/>' +
    '</svg>';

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

  function emptyBox(kind, title, sub) {
    var inner = '';
    if (kind === 'todo') {
      inner = '<circle cx="28" cy="28" r="22" fill="var(--ok-soft)"/><circle cx="28" cy="28" r="14" stroke="var(--ok)" stroke-width="2" fill="var(--surface)"/><path d="M22 28l4.5 4.5L35 24" stroke="var(--ok)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="45" cy="13" r="4" fill="var(--accent)"/>';
    } else if (kind === 'notice') {
      inner = '<circle cx="28" cy="28" r="22" fill="var(--brand-soft)"/><rect x="15" y="19" width="26" height="18" rx="4" stroke="var(--brand)" stroke-width="2" fill="var(--surface)"/><path d="M16 21l12 9 12-9" stroke="var(--brand)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44" cy="15" r="4" fill="var(--accent)"/>';
    } else if (kind === 'money') {
      inner = '<circle cx="28" cy="28" r="22" fill="var(--accent-soft)"/><rect x="14" y="19" width="28" height="18" rx="5" stroke="var(--brand)" stroke-width="2" fill="var(--surface)"/><circle cx="28" cy="28" r="4.5" fill="var(--accent)"/><circle cx="44" cy="14" r="3.5" fill="var(--brand)"/>';
    } else {
      inner = '<circle cx="28" cy="28" r="22" fill="var(--brand-soft)"/><rect x="16" y="17" width="24" height="22" rx="5" stroke="var(--brand)" stroke-width="2" fill="var(--surface)"/><path d="M16 24h24M22 14v5M34 14v5" stroke="var(--brand)" stroke-width="2" stroke-linecap="round"/><circle cx="34" cy="31" r="3.5" fill="var(--accent)"/>';
    }
    return (
      '<div class="empty">' +
        '<svg class="empty-illu" viewBox="0 0 56 56" fill="none" aria-hidden="true">' + inner + '</svg>' +
        '<div class="empty-title">' + LX.esc(title) + '</div>' +
        (sub ? '<div class="empty-sub wrap">' + LX.esc(sub) + '</div>' : '') +
      '</div>'
    );
  }

  /* ---------- 響應式斷點 ---------- */
  var mqWide = window.matchMedia('(min-width: 720px)');
  var mqNarrow = window.matchMedia('(max-width: 520px)');
  var mqDesk = window.matchMedia('(min-width: 1024px)');   // 電腦版：固定側欄、左右分欄、表格清單；以下維持手機操作方式

  /* ---------- 狀態變數 ---------- */
  var currentItemId = null;
  var lastRenderedState = null;
  var lastRenderedSignStatus = null;
  var draftTimer = null;
  var dirty = {};          // 使用者在這一頁真的改過、還沒存的表單欄位；存檔只寫這些，不會用舊畫面蓋掉別的分頁
  var composing = false;   // 中文輸入法選字中
  var sheetStash = {};     // 面板沒存就關掉時留下的內容，再打開會帶回
  var sheetClosedAt = 0;
  var localMutation = false;
  var pendingSyncRender = false;
  var submitting = false;
  var savingLog = false;
  var signingNow = false;
  var toastTimer = null;
  var toastUndoFn = null;
  var activeSheet = null; // { kind: 'log'|'submit'|'sign'|'sign-link'|'clear-sign', itemId, ... }
  var signPadCtrl = null;
  var lastSheetTrigger = null; // { el, selector }
  var pendingBackCount = 0;
  var uploadErrMsg = '';
  var uploadErrItemId = null;
  var lastSaveFailed = false;
  var lastSaveFailedItemId = null;
  var logViewState = { itemId: null, query: '', onlyFlagged: false, month: '', desc: false };
  var noticeFilter = '全部';
  var activityFilter = '全部';
  var tourStep = 0;
  var routeScroll = {};
  var currentRouteHash = '';
  var navStack = [];
  var itemReturnMap = {};
  var activityReturnMap = {};
  var navIntent = null; // 'forward' | 'back' | null

  /* 開機清掉上次重整殘留的面板歷史狀態 */
  try {
    if (history.state && history.state.sheet) {
      history.replaceState(null, '');
    }
  } catch (e) { /* ignore */ }

  /* ---------- 工具函式 ---------- */
  var memStudent = '';   // 瀏覽器封鎖網站資料時，登入狀態只留在記憶體
  function getStudentId() {
    try { return sessionStorage.getItem(SESSION_KEY) || memStudent; } catch (e) { return memStudent; }
  }
  function setStudentId(id) {
    memStudent = id || '';
    try {
      if (id) sessionStorage.setItem(SESSION_KEY, id);
      else sessionStorage.removeItem(SESSION_KEY);
    } catch (e) { /* 隱私模式降級 */ }
  }
  function currentStudent() {
    var id = getStudentId();
    return id ? LX.student(id) : null;
  }
  function givenName(name) {
    name = String(name || '');
    return name.length > 1 ? name.slice(1) : name;
  }
  function lastChar(name) {
    name = String(name || '');
    return name ? name.slice(-1) : '學';
  }
  function mentorLabel(plan) {
    var m = plan ? LX.mentorOf(plan) : null;
    return m && m.name ? (m.name + ' 老師') : '指導老師';
  }
  function awardTone(award) {
    if (award.planId) {
      var p = LX.plan(award.planId);
      if (p && LX.PLAN_TYPES[p.type]) return LX.PLAN_TYPES[p.type].tone;
    }
    var keys = Object.keys(LX.PLAN_TYPES);
    for (var i = 0; i < keys.length; i++) {
      var pt = LX.PLAN_TYPES[keys[i]];
      if (pt.name === award.facet || pt.short === award.facet) return pt.tone;
    }
    return '';
  }
  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }
  function fmtHHMM(isoStr) {
    var d = isoStr ? LX.toDate(isoStr) : LX.NOW;
    if (isNaN(d.getTime())) d = LX.NOW;
    d = LX.tw(d);
    return pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
  }
  function shortMD(v) {
    var d = LX.tw(v);
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate();
  }
  function noticeCatTone(cat) {
    if (cat === '重要') return 'danger';
    if (cat === '提醒') return 'warn';
    if (cat === '活動') return 'info';
    return 'neutral';
  }
  function extUrlLabel(url) {
    return /ucan/i.test(String(url || '')) ? '前往 UCAN 平台' : '開啟連結';
  }
  function formatNoticeBody(text) {
    var safe = LX.esc(String(text || ''));
    safe = safe.replace(/https:\/\/(?:(?!&(?:lt|gt|quot|#39);)[^\s\u3000-\u303f\uff00-\uffef\u4e00-\u9fff])+/g, function (url) {
      var trail = '';
      while (/[.,;:!?)]$/.test(url)) {
        trail = url.slice(-1) + trail;
        url = url.slice(0, -1);
      }
      if (!url || url === 'https://') return url + trail;
      return '<a href="' + url + '" target="_blank" rel="noopener" style="word-break:break-all">' + url + '</a>' + trail;
    });
    var paras = safe.split(/\n{2,}/).map(function (p) {
      return '<p class="wrap">' + p.replace(/\n/g, '<br>') + '</p>';
    });
    return '<div class="stack">' + paras.join('') + '</div>';
  }
  function isPastDue(item) {
    return LX.toDate(item.def.due) < LX.NOW;
  }
  function showLateBadge(item) {
    return !LX.editable(item) && LX.isLate(item);
  }
  function fmtSize(bytes) {
    bytes = Number(bytes) || 0;
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
  function fileIconInfo(name, type) {
    var n = String(name || '');
    var t = String(type || '');
    if (/\.(jpe?g|png|heic|webp|gif)$/i.test(n) || /^image\//.test(t)) return { text: 'IMG', cls: 'ficon img' };
    if (/\.pdf$/i.test(n) || t === 'application/pdf') return { text: 'PDF', cls: 'ficon' };
    return { text: 'DOC', cls: 'ficon' };
  }
  function validateFile(file) {
    if (!file) return '未選擇檔案';
    var name = String(file.name || '');
    if (!ALLOWED_EXT_RE.test(name)) {
      return '格式不支援（僅限 ' + ALLOWED_EXT_LABEL + '）';
    }
    if (Number(file.size) <= 0) {
      return '檔案內容為空（0 B）';
    }
    if (Number(file.size) > MAX_FILE_BYTES) {
      return '超過 20 MB 上限（' + fmtSize(file.size) + '）';
    }
    return '';
  }
  function dotClass(ds) {
    if (ds === 'approved') return 'dot ok';
    if (ds === 'submitted') return 'dot info';
    if (ds === 'returned' || ds === 'overdue') return 'dot danger';
    if (ds === 'draft') return 'dot neutral half';
    return 'dot';
  }
  function lastReturn(item) {
    var list = (item.thread || []).filter(function (t) { return !t.hidden && t.action === 'return'; });
    if (!list.length) return null;
    var last = list[list.length - 1];
    return { who: '勵學基金辦公室', at: last.at ? LX.fmtDateTime(last.at) : '', text: last.text || '' };
  }
  function planSummarySub(plan) {
    var pt = LX.PLAN_TYPES[plan.type];
    var mt = LX.mentorOf(plan);
    if (mt && mt.name) return '指導老師 ' + mt.name;
    if (plan.type === 'peer') {
      return '身分 ' + (plan.role || '—') + (plan.topic ? '・' + plan.topic : '');
    }
    if (plan.type === 'common') {
      return (plan.role || '社群幹部') + (plan.topic ? '・' + plan.topic : '');
    }
    var parts = String(pt.summary || '').split(/[，。；]/);
    return parts[0] || pt.summary || '';
  }
  function planLogSummary(plan, pItems) {
    var pt = LX.PLAN_TYPES[plan.type];
    if (!pt || !pt.log) return null;
    var st = LX.planLogStats(plan);
    return {
      counted: st.counted,
      logged: st.logged,
      count: st.count,
      logItemCount: pItems.filter(function (x) { return x.def.kind === 'log'; }).length,
      st: st
    };
  }
  function planItemMeta(item) {
    var base = '';
    if (item.state === 'approved') base = '已通過' + (item.reviewedAt ? '・' + LX.fmtDate(item.reviewedAt) : '');
    else if (item.state === 'submitted') base = '已送出' + (item.submittedAt ? '・' + LX.fmtDateTime(item.submittedAt) : '');
    else if (!LX.isOpen(item)) base = LX.fmtDateTime(item.def.opens) + ' 起開放繳交・' + LX.fmtDate(item.def.due, true) + ' 截止';
    else base = LX.dueText(item.def.due);

    if (item.def.kind === 'log') {
      var st = LX.logStats(item.plan.type, item.log, item.def, item.plan.role);
      var cnt = (item.log || []).length;
      base += '・可認列 ' + st.counted + ' 小時（' + cnt + ' 筆）';
    }
    if (item.def.sup && LX.editable(item) && LX.signStatus(item) === 'stale') {
      base += '・需重新簽名';
    }
    return base;
  }
  function isTyping() {
    var el = document.activeElement;
    if (!el) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }
  function safeDecode(s) {
    try { return decodeURIComponent(s); } catch (e) { return null; }
  }
  function splitHash(h) {
    var s = String(h || '#/').replace(/^#/, '');
    var qi = s.indexOf('?');
    return { path: qi >= 0 ? s.slice(0, qi) : s, query: qi >= 0 ? s.slice(qi + 1) : '' };
  }
  function normHash(h) {
    var p = splitHash(h).path;
    if (!p || p === '/') return '#/';
    return '#' + p;
  }
  function parseActivityFilterParam(qs) {
    if (!qs) return '';
    var parts = String(qs).split('&');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      if (kv[0] === 'filter' || kv[0] === 'f') {
        var val = safeDecode((kv[1] || '').replace(/\+/g, ' '));
        if (!val) return '';
        var alias = { liberal: '博雅認證', career: '職涯輔導', recommended: '為你推薦', saved: '已收藏', all: '全部' };
        var mapped = alias[val] || val;
        if (['全部', '為你推薦', '博雅認證', '職涯輔導', '已收藏'].indexOf(mapped) >= 0) return mapped;
      }
    }
    return '';
  }
  function syncActivityFilterFromHash() {
    var sp = splitHash(location.hash);
    if (sp.path !== '/activities' || !sp.query) return;
    var f = parseActivityFilterParam(sp.query);
    if (f) activityFilter = f;
    try { history.replaceState(history.state, '', '#/activities'); } catch (e) { /* ignore */ }
  }
  syncActivityFilterFromHash();
  currentRouteHash = normHash(location.hash);
  navStack = [currentRouteHash];
  function tourKey(stuId) {
    return 'lx-tour-' + (stuId || DEMO_STUDENT_ID);
  }
  function hasSeenTour(stuId) {
    try { return !!localStorage.getItem(tourKey(stuId)); } catch (e) { return true; }
  }
  function markTourSeen(stuId) {
    try { localStorage.setItem(tourKey(stuId), '1'); } catch (e) { /* ignore */ }
  }
  function resetTourSeen(stuId) {
    try { localStorage.removeItem(tourKey(stuId)); } catch (e) { /* ignore */ }
  }
  function parseRoute() {
    var sp = splitHash(location.hash);
    var h = sp.path;
    if (!h || h === '/') return { name: 'home' };
    if (h === '/all') return { name: 'all' };
    if (h === '/apply') return { name: 'apply' };
    if (h === '/activities') return { name: 'activities', filter: parseActivityFilterParam(sp.query) };
    if (h === '/notices') return { name: 'notices' };
    if (h === '/money') return { name: 'money' };
    if (h === '/help') return { name: 'help' };
    var mAct = h.match(/^\/activity\/([^/?#]+)$/);
    if (mAct) {
      var aid = safeDecode(mAct[1]);
      return aid ? { name: 'activity', id: aid } : { name: 'notfound' };
    }
    var mNotice = h.match(/^\/notice\/([^/?#]+)$/);
    if (mNotice) {
      var nid = safeDecode(mNotice[1]);
      return nid ? { name: 'notice', id: nid } : { name: 'notfound' };
    }
    var mPlan = h.match(/^\/plan\/([^/?#]+)$/);
    if (mPlan) {
      var pid = safeDecode(mPlan[1]);
      return pid ? { name: 'plan', id: pid } : { name: 'notfound' };
    }
    var mItem = h.match(/^\/item\/([^/?#]+)$/);
    if (mItem) {
      var iid = safeDecode(mItem[1]);
      return iid ? { name: 'item', id: iid } : { name: 'notfound' };
    }
    return { name: 'notfound' };
  }
  function runLocal(fn) {
    localMutation = true;
    try { return fn(); } finally { localMutation = false; }
  }
  function focusElSafely(el) {
    if (!el || typeof el.focus !== 'function') return false;
    try { el.focus({ preventScroll: true }); } catch (e) {
      try { el.focus(); } catch (e2) { return false; }
    }
    return document.activeElement === el;
  }
  function captureFocusTarget(el) {
    var target = el || document.activeElement;
    if (!target || target === document.body || target === document.documentElement) return null;
    var selector = null, idx = 0, s = null, e = null;
    if (target.id) {
      selector = '#' + target.id;
    } else if (target.getAttribute) {
      var act = target.getAttribute('data-act'), href = target.getAttribute('href');
      if (act) selector = '[data-act="' + act.replace(/"/g, '') + '"]';
      else if (href) selector = (target.closest('#lx-nav') ? '#lx-nav ' : '') + 'a[href="' + href.replace(/["\\]/g, '') + '"]';
      if (selector) {   // 畫面上可能有好幾顆同名按鈕（每一列都有刪除），少記一個屬性就會還原到別列
        ['data-entry', 'data-file', 'data-key', 'data-idx', 'data-val', 'data-slot-name', 'data-mkey', 'data-mslot', 'data-mentry', 'data-filter', 'data-activity-id', 'data-month', 'data-type'].forEach(function (k) {
          var v = target.getAttribute(k);
          if (v) selector += '[' + k + '="' + v.replace(/["\\]/g, '') + '"]';
        });
        try { idx = Math.max(0, Array.prototype.indexOf.call(pageEl.querySelectorAll(selector), target)); } catch (err) { idx = 0; }
      }
    }
    try { s = target.selectionStart; e = target.selectionEnd; } catch (err2) { /* date、select 沒有游標 */ }
    return { el: target, selector: selector, idx: idx, s: s, e: e };
  }
  function restoreFocusTarget(info) {
    if (info && info.el && document.contains(info.el) && !info.el.disabled) {
      if (focusElSafely(info.el)) return;
    }
    if (info && info.selector) {
      try {
        var all = pageEl.querySelectorAll(info.selector), found = all[info.idx || 0] || all[0];
        if (found && !found.disabled && focusElSafely(found)) {
          if (info.s != null && found.setSelectionRange) { try { found.setSelectionRange(info.s, info.e); } catch (err) { /* ignore */ } }
          return;
        }
      } catch (e) { /* ignore */ }
    }
    var fallback = pageEl.querySelector('h1');
    if (fallback) {
      if (!fallback.hasAttribute('tabindex')) fallback.setAttribute('tabindex', '-1');
      focusElSafely(fallback);
    }
  }

  /* ---------- 時數進度條 ---------- */
  function meterConfig(type, itemDef) {
    if (type === 'practice') return { max: 55, ticks: [30, 45, 55] };
    if (type === 'cross') return { max: 30, ticks: [30] };
    if (type === 'peer') {
      var semCap = (LX.PLAN_TYPES.peer && LX.PLAN_TYPES.peer.log && LX.PLAN_TYPES.peer.log.semCap) || 30;
      if (itemDef && itemDef.key === 'log10') return { max: 20, ticks: [10, 20] };
      var ticks = [];
      for (var t = 10; t <= semCap; t += 10) ticks.push(t);
      return { max: semCap, ticks: ticks };
    }
    return null;
  }
  function renderMeter(type, counted, itemDef) {
    var cfg = meterConfig(type, itemDef);
    if (!cfg) return '';
    var pct = Math.min(100, Math.max(0, (counted / cfg.max) * 100));
    var ticksHtml = cfg.ticks.map(function (t) {
      var left = (t / cfg.max) * 100;
      return '<span class="tick" style="left:' + left + '%"></span>';
    }).join('');
    var labelsHtml = cfg.ticks.map(function (t) {
      var left = (t / cfg.max) * 100;
      var st = left >= 98 ? 'right:0;left:auto;transform:none' : (left <= 2 ? 'left:0;transform:none' : 'left:' + left + '%');
      return '<span style="' + st + '">' + t + '</span>';
    }).join('');
    return (
      '<div class="meter">' +
        '<div class="fill" style="width:' + pct + '%"></div>' +
        ticksHtml +
      '</div>' +
      '<div class="meter-labels num">' + labelsHtml + '</div>'
    );
  }

  /* ---------- 提示 toast ---------- */
  function sameActs(el) { return Array.prototype.slice.call(pageEl.querySelectorAll('[data-act="' + el.getAttribute('data-act') + '"]')); }
  var toastReturn = null;
  function focusAfterDelete(act, pos, byKeyboard) {
    function neighbour() {
      var all = pageEl.querySelectorAll('[data-act="' + act + '"]');
      if (all.length) focusElSafely(all[Math.min(pos, all.length - 1)]); else restoreFocusTarget(null);
    }
    var undo = byKeyboard && toastEl.querySelector('[data-act="toast-undo"]');
    if (!undo) { neighbour(); return; }
    toastReturn = neighbour;
    focusElSafely(undo);
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 10000);   // 用鍵盤操作的人需要多一點時間
  }
  function hideToast() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    toastUndoFn = null;
    var back = toastReturn && toastEl.contains(document.activeElement) ? toastReturn : null;
    toastReturn = null;
    if (back) setTimeout(back, 0);
    toastEl.innerHTML = '';
  }
  function showToast(msg, undoFn, duration) {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (LX.saveFailed()) { msg = '這次的變更沒有存下來：瀏覽器儲存空間已滿或被封鎖，重新整理後會消失'; undoFn = null; duration = 6000; }
    toastUndoFn = undoFn || null;
    toastEl.innerHTML =
      '<div class="toast" role="status">' +
        '<span class="wrap" style="min-width:0">' + LX.esc(msg) + '</span>' +
        (undoFn ? '<button type="button" data-act="toast-undo" style="flex:none">復原</button>' : '') +
      '</div>';
    toastTimer = setTimeout(hideToast, duration || (undoFn ? 5000 : 2800));
  }

  /* ---------- 底部面板（支援手機返回鍵先關面板與焦點還原） ---------- */
  function applyFullscreenSheetStyle() {
    if (!sheetEl.open || !activeSheet || !activeSheet.fullscreen) {
      sheetEl.style.cssText = '';
      return;
    }
    if (mqWide.matches) {
      sheetEl.style.cssText = 'max-width:min(920px,96vw);width:96vw;max-height:94dvh;height:auto;border-radius:var(--r-lg);margin:auto;display:flex;flex-direction:column;';
    } else {
      sheetEl.style.cssText = 'max-width:100vw;width:100vw;max-height:100dvh;height:100dvh;border-radius:0;margin:0;display:flex;flex-direction:column;';
    }
  }
  function destroySignPad() {
    if (signPadCtrl && typeof signPadCtrl.destroy === 'function') {
      signPadCtrl.destroy();
    }
    signPadCtrl = null;
  }
  function openSheet(html, meta, triggerEl, initialFocusSelector) {
    destroySignPad();
    lastSheetTrigger = captureFocusTarget(triggerEl);
    activeSheet = meta || null;
    sheetEl.innerHTML = html;
    if (!sheetEl.open) {
      sheetEl.showModal();
      try { history.pushState({ sheet: 1 }, ''); } catch (e) { /* ignore */ }
    }
    applyFullscreenSheetStyle();
    if (initialFocusSelector) {
      var initEl = sheetEl.querySelector(initialFocusSelector);
      if (initEl) focusElSafely(initEl);
    }
  }
  function stashKey(meta) { return meta.kind + '|' + meta.itemId + '|' + (meta.entryId || ''); }
  function stashSheet() {   // 只收使用者打的文字；手寫簽名不保留，要老師重新簽
    var m = activeSheet;
    if (!m || (m.kind !== 'log' && m.kind !== 'sign')) return;
    var vals = {}, changed = false;
    Array.prototype.forEach.call(sheetEl.querySelectorAll('input[id], textarea[id], select[id]'), function (el) {
      vals[el.id] = el.value;
      if (el.tagName === 'TEXTAREA' && el.value.trim() && el.value !== el.defaultValue) changed = true;
    });
    if (m.saved || !changed) delete sheetStash[stashKey(m)]; else sheetStash[stashKey(m)] = vals;
  }
  function unstashSheet() {
    var v = activeSheet && sheetStash[stashKey(activeSheet)];
    if (!v) return;
    Object.keys(v).forEach(function (id) { var el = document.getElementById(id); if (el) el.value = v[id]; });
    showToast('已帶回剛才沒儲存的內容');
  }
  function closeSheet(fromPopstate, skipFocusRestore) {
    stashSheet();
    sheetClosedAt = Date.now();
    destroySignPad();
    var focusTarget = lastSheetTrigger;
    lastSheetTrigger = null;
    activeSheet = null;
    sheetEl.style.cssText = '';
    if (sheetEl.open) {
      sheetEl.close();
    }
    sheetEl.innerHTML = '';
    if (!fromPopstate && history.state && history.state.sheet) {
      pendingBackCount++;
      history.back();
    }
    if (!skipFocusRestore) {
      if (pendingSyncRender && !isTyping()) {
        applyDeferredSyncRender();
      }
      restoreFocusTarget(focusTarget);
    }
    return focusTarget;
  }

  /* ---------- 頂列與登入畫面 ---------- */
  function renderLogin() {
    document.title = '登入｜東海大學 勵學基金平台';
    return (
      '<main class="login">' +
        '<div class="theme-corner">' + (window.LXTheme ? LXTheme.buttonHtml() : '') + '</div>' +
        '<div class="login-shell">' +
          '<section class="login-hero">' +
            '<div class="login-hero-top">' +
              '<span class="login-badge">東海大學 學務處 勵學基金</span>' +
              '<div class="login-slogan">以學習取代工讀</div>' +
              '<p class="login-desc">線上完成計畫申請、學習紀錄、指導老師手寫簽名與勵學金撥款追蹤，讓每一步學習都能累積成獎勵。</p>' +
              '<ul class="login-points">' +
                '<li>各面向線上申請與繳交，草稿自動儲存</li>' +
                '<li>指導老師免帳號，當面或傳連結簽名</li>' +
                '<li>審核通過即核定，即時追蹤撥款入帳</li>' +
              '</ul>' +
            '</div>' +
            LOGIN_ART_SVG +
          '</section>' +
          '<div class="card">' +
            '<div class="seal">' + LX.MARK_SVG + '</div>' +
            '<h1>東海大學 勵學基金平台</h1>' +
            '<p class="muted" style="margin-top:4px">學習輔導申請、繳交與勵學金</p>' +
            '<button type="button" class="btn primary block" style="margin-top:24px" data-act="login-sso">以東海大學帳號登入</button>' +
            '<div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line)">' +
              '<div class="faint" style="margin-bottom:10px">示範身分快速進入</div>' +
              '<ul class="list">' +
                '<li>' +
                  '<button type="button" class="list-row" data-act="login-student" style="min-height:56px">' +
                    '<div class="main">' +
                      '<div class="title">學生：陳映潔</div>' +
                      '<div class="meta">化學系二年級</div>' +
                    '</div>' +
                    '<span class="chev">' + ICONS.chev + '</span>' +
                  '</button>' +
                '</li>' +
                '<li>' +
                  '<button type="button" class="list-row" data-act="login-student" data-id="s03" style="min-height:56px">' +
                    '<div class="main">' +
                      '<div class="title">學生：林語彤（試指導老師簽名）</div>' +
                      '<div class="meta">企管系三年級・實作計畫的學習紀錄與期末評估表等老師簽名</div>' +
                    '</div>' +
                    '<span class="chev">' + ICONS.chev + '</span>' +
                  '</button>' +
                '</li>' +
                '<li>' +
                  '<button type="button" class="list-row" data-act="login-office" style="min-height:56px">' +
                    '<div class="main">' +
                      '<div class="title">勵學基金辦公室</div>' +
                      '<div class="meta">何佩珊（承辦）</div>' +
                    '</div>' +
                    '<span class="chev">' + ICONS.chev + '</span>' +
                  '</button>' +
                '</li>' +
              '</ul>' +
            '</div>' +
            '<p class="faint" style="margin-top:16px;text-align:center">示範站：點選身分即可進入・所有資料皆為虛構</p>' +
            '<p class="faint" style="margin-top:8px;text-align:center"><a href="docs/">系統工程師：後端接入說明</a></p>' +
          '</div>' +
        '</div>' +
      '</main>'
    );
  }

  function renderTopbar(stu) {
    var r = parseRoute();
    var unread = LX.unreadCount(stu.id);
    var onActivities = r.name === 'activities' || r.name === 'activity';
    var onMoney = r.name === 'money';
    var onNotices = r.name === 'notices' || r.name === 'notice';
    var onHelp = r.name === 'help';
    var activeStyle = 'background:var(--brand-soft);color:var(--brand-ink);';
    var unreadBadge = unread > 0
      ? '<span class="unread-pill">' + unread + '</span>'
      : '';
    var noticeAria = unread > 0 ? ('公告（' + unread + ' 則未讀）') : '公告';
    var narrow = mqNarrow.matches;
    var rightHtml = '';
    if (mqDesk.matches) {   // 主要功能都在側欄，頂列只留帳號相關
      rightHtml =
        '<div style="display:flex;align-items:center;gap:8px;flex:none">' +
          '<span class="demo-chip">示範日期 ' + LX.esc(LX.fmtDate(LX.NOW)) + '</span>' +
          (window.LXTheme ? LXTheme.buttonHtml() : '') +
          '<span class="avatar" aria-hidden="true">' + LX.esc(lastChar(stu.name)) + '</span>' +
          '<span class="wrap" style="font-size:14px;line-height:1.3"><b>' + LX.esc(stu.name) + '</b><span class="faint" style="display:block;font-size:12px">' + LX.esc(stu.dept + ' ' + stu.year + ' 年級') + '</span></span>' +
          '<button type="button" class="btn ghost small" data-act="logout" style="min-height:44px">登出</button>' +
        '</div>';
    } else if (narrow) {
      rightHtml =
        '<div style="display:flex;align-items:center;gap:1px;flex:none">' +
          '<a class="btn ghost small" href="#/activities" data-nav="fresh"' + (onActivities ? ' aria-current="page"' : '') + ' style="' + (onActivities ? activeStyle : '') + 'min-height:44px;padding:0 5px;font-size:13px">活動</a>' +
          '<a class="btn ghost small" href="#/money" data-nav="fresh"' + (onMoney ? ' aria-current="page"' : '') + ' style="' + (onMoney ? activeStyle : '') + 'min-height:44px;padding:0 5px;font-size:13px">勵學金</a>' +
          '<a class="btn ghost small" href="#/notices" data-nav="fresh" aria-label="' + LX.esc(noticeAria) + '"' + (onNotices ? ' aria-current="page"' : '') + ' style="' + (onNotices ? activeStyle : '') + 'min-height:44px;padding:0 5px;gap:2px">' +
            ICONS.bell + unreadBadge +
          '</a>' +
          '<a class="btn ghost small" href="#/help" data-nav="fresh"' + (onHelp ? ' aria-current="page"' : '') + ' style="' + (onHelp ? activeStyle : '') + 'min-height:44px;padding:0 5px;font-size:13px">說明</a>' +
          (window.LXTheme ? LXTheme.buttonHtml() : '') +
          '<button type="button" class="btn ghost small" data-act="logout" style="min-height:44px;padding:0 5px;font-size:13px">登出</button>' +
        '</div>';
    } else {
      rightHtml =
        '<div style="display:flex;align-items:center;gap:6px;flex:none">' +
          '<span class="demo-chip">示範日期 ' + LX.esc(LX.fmtDate(LX.NOW)) + '</span>' +
          '<a class="btn ghost small" href="#/activities" data-nav="fresh"' + (onActivities ? ' aria-current="page"' : '') + ' style="' + (onActivities ? activeStyle : '') + 'min-height:44px;padding:0 10px">活動</a>' +
          '<a class="btn ghost small" href="#/money" data-nav="fresh"' + (onMoney ? ' aria-current="page"' : '') + ' style="' + (onMoney ? activeStyle : '') + 'min-height:44px;padding:0 10px">勵學金</a>' +
          '<a class="btn ghost small" href="#/notices" data-nav="fresh" aria-label="' + LX.esc(noticeAria) + '"' + (onNotices ? ' aria-current="page"' : '') + ' style="' + (onNotices ? activeStyle : '') + 'min-height:44px;padding:0 10px;gap:6px">' +
            ICONS.bell + '<span>公告</span>' + unreadBadge +
          '</a>' +
          '<a class="btn ghost small" href="#/help" data-nav="fresh"' + (onHelp ? ' aria-current="page"' : '') + ' style="' + (onHelp ? activeStyle : '') + 'min-height:44px;padding:0 10px">說明</a>' +
          (window.LXTheme ? LXTheme.buttonHtml() : '') +
          '<span class="avatar" title="' + LX.esc(stu.name) + '">' + LX.esc(lastChar(stu.name)) + '</span>' +
          '<button type="button" class="btn ghost small" data-act="logout" style="min-height:44px">登出</button>' +
        '</div>';
    }
    var headerStyle = narrow ? 'padding:0 6px;gap:2px' : '';
    var brandStyle = narrow ? 'gap:5px' : '';
    var sealStyle = narrow ? 'width:30px;height:30px;font-size:14px' : '';
    var nameStyle = narrow ? 'font-size:14px' : '';
    return (
      '<header class="topbar" style="' + headerStyle + '">' +
        '<button type="button" class="skip-btn" data-act="skip-main">跳到主要內容</button>' +
        '<a class="brandmark" href="#/" data-nav="fresh" aria-label="勵學基金首頁" style="' + brandStyle + '">' +
          '<span class="seal" style="' + sealStyle + '">' + LX.MARK_SVG + '</span>' +
          '<span>' +
            '<span class="name" style="' + nameStyle + '">' + (narrow ? '勵學' : '勵學基金') + '</span>' +
            (narrow ? '' : '<span class="sub">' + LX.esc(LX.TERM) + '</span>') +
          '</span>' +
        '</a>' +
        '<div class="spacer"></div>' +
        rightHtml +
      '</header>'
    );
  }

  /* ---------- 電腦版側欄：功能、每個計畫，以及目前計畫底下的項目 ---------- */
  function navLabel(pt) { return pt.name.replace(/^課業輔導\s*[-－–—]\s*/, '').replace(/（.*）$/, ''); }
  function renderSideNav(stu) {
    var r = parseRoute(), items = LX.itemsOfStudent(stu.id), unread = LX.unreadCount(stu.id);
    var openCnt = items.filter(function (it) { return LX.isOpen(it) && LX.editable(it) && !it.def.appPending; }).length;   // 申請還沒通過的後續項目現在不能送，不算
    var curItem = r.name === 'item' ? LX.item(r.id) : null;
    var curPlan = r.name === 'plan' ? r.id : (curItem ? curItem.planId : '');
    function link(href, label, on, extra) {
      return '<a href="' + href + '" data-nav="fresh"' + (on ? ' aria-current="page"' : '') + '><span>' + LX.esc(label) + '</span>' + (extra || '') + '</a>';
    }
    return (
      link('#/', '首頁', r.name === 'home') +
      link('#/all', '全部項目', r.name === 'all', openCnt ? '<span class="count num" title="還要處理的項目">' + openCnt + '</span>' : '') +
      link('#/activities', '活動', r.name === 'activities' || r.name === 'activity') +
      link('#/money', '勵學金', r.name === 'money') +
      link('#/notices', '公告', r.name === 'notices' || r.name === 'notice', unread ? '<span class="unread-pill" style="margin-left:auto" title="未讀公告">' + unread + '</span>' : '') +
      link('#/help', '說明', r.name === 'help') +
      '<div class="nav-label">我的計畫</div>' +
      LX.plansOf(stu.id).map(function (p) {
        var pt = LX.PLAN_TYPES[p.type], its = LX.itemsOfPlan(p.id), on = p.id === curPlan;
        var ok = its.filter(function (x) { return x.state === 'approved'; }).length;
        return (
          '<a class="nav-plan ' + LX.esc(pt.tone) + (on ? ' is-open' : '') + '" href="#/plan/' + LX.esc(p.id) + '" data-nav="fresh"' + (on && !curItem ? ' aria-current="page"' : '') + '>' +
            '<span class="nav-dot" aria-hidden="true"></span><span>' + LX.esc(navLabel(pt)) + '</span>' +
            '<span class="count num" title="已通過／全部">' + ok + '／' + its.length + '</span></a>' +
          (on ? '<div class="nav-sub">' + its.map(function (x) {
            var ds = LX.displayState(x), shut = !LX.isOpen(x) && (x.state === 'todo' || x.state === 'draft');
            var label = shut ? '尚未開放' : x.def.appPending && LX.editable(x) ? '申請通過後才能送出' : LX.stateMeta(ds).label;
            return '<a href="#/item/' + LX.esc(x.id) + '" data-nav="fresh" title="' + LX.esc(label) + '"' + (curItem && curItem.id === x.id ? ' aria-current="page"' : '') + '>' +
              '<span class="' + (shut ? 'dot' : dotClass(ds)) + '" aria-hidden="true"></span><span>' + LX.esc(x.def.title) + '</span><span class="sr-only">（' + LX.esc(label) + '）</span></a>';
          }).join('') + '</div>' : '')
        );
      }).join('') +
      '<a class="nav-add" href="#/apply" data-nav="fresh"' + (r.name === 'apply' ? ' aria-current="page"' : '') + '><span>＋ 申請新計畫</span></a>'
    );
  }
  function updateSideNavLive() {
    var nav = document.getElementById('lx-nav'), stu = currentStudent();
    if (nav && stu && !nav.contains(document.activeElement)) nav.innerHTML = renderSideNav(stu);
  }
  function placeSideNav(top) {   // 重畫後回到原本的捲動位置，並確保目前項目看得到；只捲側欄，不動頁面
    var nav = document.getElementById('lx-nav'), cur = nav && nav.querySelector('[aria-current="page"]');
    if (!nav) return;
    nav.scrollTop = top || 0;
    if (!cur) return;
    var n = nav.getBoundingClientRect(), c = cur.getBoundingClientRect(), bottom = Math.min(n.bottom, window.innerHeight);
    if (c.bottom > bottom - 12) nav.scrollTop += c.bottom - bottom + 48;
    else if (c.top < n.top) nav.scrollTop -= n.top - c.top + 12;
  }

  /* 電腦版的項目表格；groups：[{ title, list }]，沒有 title 就不加分組列 */
  function renderItemTable(groups) {
    return (
      '<div class="table-wrap"><table class="table item-table"><thead><tr><th scope="col">計畫</th><th scope="col">項目</th><th scope="col">期限與進度</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead>' +
      groups.map(function (g) {
        if (!g.list.length) return '';
        return '<tbody>' +
          (g.title ? '<tr class="group"><th scope="rowgroup" colspan="5">' + LX.esc(g.title) + '<span class="faint num">' + g.list.length + ' 項</span></th></tr>' : '') +
          g.list.map(function (it) {
            var pt = LX.PLAN_TYPES[it.plan.type], ds = LX.displayState(it), sm = LX.stateMeta(ds), href = '#/item/' + LX.esc(it.id);
            var shut = !LX.isOpen(it) && (it.state === 'todo' || it.state === 'draft');
            var past = it.state === 'returned' && isPastDue(it);
            var parts = planItemMeta(it).split('・'), act = shut ? '先看說明' : it.state === 'returned' ? '去修改' : it.state === 'draft' ? '繼續填寫' : it.state === 'todo' ? '開始填寫' : '查看';
            return (
              '<tr class="click" data-href="' + href + '">' +
                '<td><span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span></td>' +
                '<td class="wrap"><b>' + LX.esc(it.def.title) + '</b></td>' +
                '<td><div>' + LX.esc(parts[0]) + '</div>' + (parts.length > 1 ? '<div class="faint">' + LX.esc(parts.slice(1).join('・')) + '</div>' : '') + '</td>' +
                '<td><span class="badge ' + LX.esc(shut ? 'neutral' : sm.tone) + '">' + LX.esc(shut ? '尚未開放' : sm.label + (past ? '・已逾期' : '')) + '</span></td>' +
                '<td class="nowrap" style="text-align:right"><a class="btn small' + (it.state === 'returned' ? ' primary' : '') + '" href="' + href + '" aria-label="' + LX.esc(act + '：' + it.def.title) + '">' + act + '</a></td>' +
              '</tr>'
            );
          }).join('') + '</tbody>';
      }).join('') +
      '</table></div>'
    );
  }

  function renderNotFound(stu) {
    document.title = '找不到這個頁面｜勵學基金';
    return (
      '<main class="page">' +
        '<div class="card" style="text-align:center;padding:32px 20px">' +
          '<h1>找不到這個頁面</h1>' +
          '<p class="muted" style="margin-top:8px">網址可能已過期，或這個項目不屬於目前登入的帳號。</p>' +
          '<div style="margin-top:20px"><a class="btn primary" href="#/">返回首頁</a></div>' +
        '</div>' +
      '</main>'
    );
  }

  /* ---------- 首頁 #/ ---------- */
  function pickNextStepItem(items) {
    var returned = items.filter(function (it) { return it.state === 'returned'; })
      .sort(function (a, b) { return LX.toDate(a.def.due) - LX.toDate(b.def.due); });
    if (returned.length) return returned[0];

    var overdue = items.filter(function (it) {
      return LX.editable(it) && LX.isOpen(it) && LX.displayState(it) === 'overdue';
    }).sort(function (a, b) { return LX.toDate(a.def.due) - LX.toDate(b.def.due); });
    if (overdue.length) return overdue[0];

    var openTodo = items.filter(function (it) {
      return LX.isOpen(it) && (it.state === 'todo' || it.state === 'draft');
    }).sort(function (a, b) { return LX.toDate(a.def.due) - LX.toDate(b.def.due); });
    if (openTodo.length) return openTodo[0];

    return null;
  }

  function nextStepDuePhrase(item) {
    var due = item.def.due;
    if (LX.toDate(due) < LX.NOW) return '已逾期（仍可補交）';
    var d = LX.daysLeft(due);
    if (d === 0) return '今天截止';
    if (d === 1) return '還剩 1 天';
    return '還剩 ' + d + ' 天';
  }

  function renderNextStepCard(items) {
    var nextItem = pickNextStepItem(items);
    if (!nextItem) {
      return (
        '<section class="section" id="lx-next-step" style="margin-top:20px">' +
          '<div class="card next-card is-done">' +
            '<div class="next-label">下一步</div>' +
            '<div class="next-headline">目前沒有需要處理的項目</div>' +
            '<p class="muted wrap" style="margin-top:6px;font-size:14px">所有開放中的項目都已處理完畢，保持節奏繼續前進！</p>' +
          '</div>' +
        '</section>'
      );
    }
    var pt = LX.PLAN_TYPES[nextItem.plan.type];
    var ds = LX.displayState(nextItem);
    var isRet = nextItem.state === 'returned';
    var isOver = ds === 'overdue';
    var miss = LX.missing(nextItem);
    var cardCls = (isRet || isOver) ? 'card next-card is-danger' : 'card next-card';
    var badgeTone = (isRet || isOver) ? 'danger' : (nextItem.state === 'draft' ? 'info' : 'accent');
    var badgeText = isRet ? '需要修改' : (isOver ? '逾期可補交' : (nextItem.state === 'draft' ? '草稿未送出' : '最接近截止'));
    var headline = pt.short + ' ' + nextItem.def.title + '・' + nextStepDuePhrase(nextItem);
    var btnLabel = isRet ? '去修改' : '繼續完成';
    var missLine = miss.length
      ? ('還差：' + miss[0] + (miss.length > 1 ? '（共缺 ' + miss.length + ' 項）' : ''))
      : '必填內容已齊全，進入即可送出';

    return (
      '<section class="section" id="lx-next-step" style="margin-top:20px">' +
        '<div class="' + cardCls + '">' +
          '<div class="row" style="justify-content:space-between;gap:6px">' +
            '<div class="row" style="gap:8px">' +
              '<span class="next-label">下一步</span>' +
              '<span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span>' +
            '</div>' +
            '<span class="badge ' + LX.esc(badgeTone) + '">' + LX.esc(badgeText) + '</span>' +
          '</div>' +
          '<div class="wrap next-headline">' + LX.esc(headline) + '</div>' +
          '<div style="margin-top:14px">' +
            '<a class="btn primary" href="#/item/' + LX.esc(nextItem.id) + '" data-act="next-step-btn">' + LX.esc(btnLabel) + '</a>' +
          '</div>' +
          '<div class="faint wrap" style="margin-top:10px">' + LX.esc(missLine) + '</div>' +
        '</div>' +
      '</section>'
    );
  }

  var TOUR_STEPS = [
    {
      title: '先看首頁「下一步」卡',
      body: '每次登入直接看最上方這張卡，系統已幫你排好最急的一件事（退回修改最優先，再來是逾期與最接近截止），按主按鈕就能立刻處理。'
    },
    {
      title: '項目頁邊填邊存、點缺漏直接跳',
      body: '表單會自動儲存草稿；畫面會列出還缺哪些項目，點一下就能捲到該欄位。補齊後按「送出」即可。'
    },
    {
      title: '請指導老師簽名，老師免註冊帳號',
      body: '需要老師簽名的項目，補齊內容後按「請老師簽名」當面手寫，或按「傳簽名連結」把一次性連結傳給老師簽名。'
    }
  ];

  function renderTourCard(stu) {
    if (!stu || hasSeenTour(stu.id)) return '';
    var idx = Math.max(0, Math.min(TOUR_STEPS.length - 1, tourStep));
    var step = TOUR_STEPS[idx];
    var dotsHtml = TOUR_STEPS.map(function (_, i) {
      var active = i === idx;
      return '<span style="width:8px;height:8px;border-radius:50%;display:inline-block;background:' + (active ? 'var(--brand)' : 'var(--line-strong)') + '"></span>';
    }).join('');
    var isLast = idx === TOUR_STEPS.length - 1;
    return (
      '<section class="section" id="lx-tour-card" style="margin-top:16px">' +
        '<div class="card" style="background:var(--raised);border-color:var(--brand)">' +
          '<div class="row" style="justify-content:space-between;gap:8px">' +
            '<span class="faint num" style="font-weight:700;color:var(--brand-ink)">快速導覽・第 ' + (idx + 1) + '／' + TOUR_STEPS.length + ' 步</span>' +
            '<button type="button" class="btn ghost small" data-act="tour-skip">略過</button>' +
          '</div>' +
          '<div class="wrap" style="font-weight:700;font-size:16px;margin-top:6px">' + LX.esc(step.title) + '</div>' +
          '<p class="muted wrap" style="margin-top:6px;font-size:14px">' + LX.esc(step.body) + '</p>' +
          '<div class="row" style="justify-content:space-between;margin-top:12px">' +
            '<div class="row" style="gap:6px" aria-hidden="true">' + dotsHtml + '</div>' +
            '<div class="row" style="gap:8px">' +
              (idx > 0 ? '<button type="button" class="btn small" data-act="tour-prev">上一步</button>' : '') +
              (isLast
                ? '<button type="button" class="btn primary small" data-act="tour-done">開始使用</button>'
                : '<button type="button" class="btn primary small" data-act="tour-next">下一步</button>') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function renderHome(stu) {
    document.title = '勵學基金｜學生繳交';
    var plans = LX.plansOf(stu.id);
    var items = LX.itemsOfStudent(stu.id);
    var allNotices = LX.noticesFor(stu.id);
    var unreadNotices = allNotices.filter(function (n) { return !n.read; }).length;
    var homeNotices = allNotices.filter(function (n) { return n.pinned || !n.read; }).slice(0, 3);

    var noticesHtml = '';
    if (homeNotices.length) {
      var allNoticeLabel = unreadNotices > 0
        ? '查看全部公告（' + unreadNotices + ' 則未讀）'
        : '查看全部公告';
      noticesHtml =
        '<section class="section">' +
          '<div class="section-head"><h2>公告</h2>' + (unreadNotices ? '<span class="faint">' + unreadNotices + ' 則未讀</span>' : '') + '</div>' +
          '<ul class="list">' +
            homeNotices.map(function (n) {
              var dotEl = !n.read
                ? '<span class="dot unread" title="未讀" aria-label="未讀"></span>'
                : '<span class="dot" style="visibility:hidden" aria-hidden="true"></span>';
              return (
                '<li>' +
                  '<a class="list-row" href="#/notice/' + LX.esc(n.id) + '">' +
                    dotEl +
                    '<div class="main">' +
                      '<div class="row">' +
                        '<span class="badge ' + LX.esc(noticeCatTone(n.cat)) + '">' + LX.esc(n.cat) + '</span>' +
                        (n.pinned ? '<span class="faint" style="font-weight:600;color:var(--brand-ink)">置頂</span>' : '') +
                        '<span class="title">' + LX.esc(n.title) + '</span>' +
                      '</div>' +
                      '<div class="meta">' + LX.esc(LX.fmtDate(n.at)) + '</div>' +
                    '</div>' +
                    '<span class="chev">' + ICONS.chev + '</span>' +
                  '</a>' +
                '</li>'
              );
            }).join('') +
            '<li>' +
              '<a class="list-row" href="#/notices" style="min-height:48px">' +
                '<div class="main"><div class="title" style="color:var(--brand-ink);font-weight:600">' + LX.esc(allNoticeLabel) + '</div></div>' +
                '<span class="chev">' + ICONS.chev + '</span>' +
              '</a>' +
            '</li>' +
          '</ul>' +
        '</section>';
    }

    var returnedItems = items.filter(function (it) { return it.state === 'returned'; })
      .sort(function (a, b) { return LX.toDate(a.def.due) - LX.toDate(b.def.due); });
    var todoItems = items.filter(function (it) {
      var ds = LX.displayState(it);
      return ds === 'todo' || ds === 'draft' || ds === 'overdue';
    }).sort(function (a, b) {
      return LX.toDate(a.def.due) - LX.toDate(b.def.due);
    });
    var inReviewCount = items.filter(function (it) {
      return it.state === 'submitted';
    }).length;
    var approvedCount = items.filter(function (it) {
      return it.state === 'approved';
    }).length;

    var returnedHtml = '';
    if (returnedItems.length) {
      returnedHtml =
        '<section class="section">' +
          '<div class="section-head"><h2>需要修改</h2><span class="faint">' + returnedItems.length + ' 項</span></div>' +
          '<div class="stack">' +
            returnedItems.map(function (it) {
              var pt = LX.PLAN_TYPES[it.plan.type];
              var ret = lastReturn(it);
              var whoLine = ret ? (ret.who + ' 退回' + (ret.at ? '・' + ret.at : '')) : '退回修改';
              var quote = ret && ret.text ? ret.text : '請修改後重新送出。';
              var past = isPastDue(it);
              return (
                '<div class="callout danger">' +
                  '<div class="row">' +
                    '<span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span>' +
                    '<strong class="wrap" style="min-width:0">' + LX.esc(it.def.title) + '</strong>' +
                    (past ? '<span class="badge danger">已逾期</span>' : '') +
                  '</div>' +
                  '<div class="faint wrap" style="margin-top:4px">' + LX.esc(LX.dueText(it.def.due)) + '</div>' +
                  '<div class="who wrap" style="margin-top:8px">' + LX.esc(whoLine) + '</div>' +
                  '<div class="quote wrap">' + LX.esc(quote) + '</div>' +
                  '<div style="display:flex;justify-content:flex-end;margin-top:12px">' +
                    '<a class="btn primary small" href="#/item/' + LX.esc(it.id) + '">去修改</a>' +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</section>';
    }

    var todoHtml = '';
    if (!todoItems.length) {
      todoHtml = '<div class="card">' + emptyBox('todo', '目前沒有待繳項目', '這階段的進度都跟上了，好好享受學習吧！') + '</div>';
    } else {
      todoHtml =
        '<ul class="list">' +
          todoItems.map(function (it) {
            var pt = LX.PLAN_TYPES[it.plan.type];
            var open = LX.isOpen(it);
            var ds = LX.displayState(it);
            var dotCls = !open ? 'dot' : (it.state === 'draft' && ds !== 'overdue' ? 'dot neutral half' : dotClass(ds));
            var meta = !open
              ? (shortMD(it.def.opens) + ' 起開放・' + LX.fmtDate(it.def.due, true) + ' 截止')
              : (LX.dueText(it.def.due) +
                  (ds === 'overdue' && it.state === 'draft' ? '・草稿未送出' : '') +
                  (it.def.sup && LX.signStatus(it) === 'stale' ? '・需重新簽名' : ''));
            var badgeHtml = '';
            if (!open) badgeHtml = '<span class="badge neutral">尚未開放</span>';
            else if (ds === 'overdue') badgeHtml = '<span class="badge danger">逾期未交</span>';
            else if (ds === 'draft') badgeHtml = '<span class="badge neutral">草稿未送出</span>';
            return (
              '<li>' +
                '<a class="list-row" href="#/item/' + LX.esc(it.id) + '">' +
                  '<span class="' + dotCls + '"></span>' +
                  '<div class="main">' +
                    '<div class="row">' +
                      '<span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span>' +
                      '<span class="title">' + LX.esc(it.def.title) + '</span>' +
                    '</div>' +
                    '<div class="meta">' + LX.esc(meta) + '</div>' +
                  '</div>' +
                  badgeHtml +
                  '<span class="chev">' + ICONS.chev + '</span>' +
                '</a>' +
              '</li>'
            );
          }).join('') +
        '</ul>';
    }

    var gridStyle = mqWide.matches
      ? 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px'
      : 'display:grid;grid-template-columns:minmax(0,1fr);gap:12px';

    var plansHtml = plans.map(function (p) {
      var pt = LX.PLAN_TYPES[p.type];
      var pItems = LX.itemsOfPlan(p.id);
      var pApproved = pItems.filter(function (x) { return x.state === 'approved'; }).length;
      var dotsHtml = pItems.map(function (x) {
        var open = LX.isOpen(x);
        var ds = LX.displayState(x);
        var sm = LX.stateMeta(ds);
        var isUnopened = !open && (x.state === 'todo' || x.state === 'draft');
        var label = x.def.title + '：' + (isUnopened ? '尚未開放' : sm.label);
        return '<span class="' + (isUnopened ? 'dot' : dotClass(ds)) + '" title="' + LX.esc(label) + '" aria-label="' + LX.esc(label) + '"></span>';
      }).join('');

      var meterHtml = '';
      var lsum = planLogSummary(p, pItems);
      if (lsum) {
        meterHtml =
          '<div style="margin-top:14px">' +
            '<div class="faint num wrap" style="margin-bottom:6px">可認列 ' + lsum.counted + ' 小時・已登錄 ' + lsum.logged + ' 小時（共 ' + lsum.count + ' 筆）</div>' +
            renderMeter(p.type, lsum.counted, null) +
          '</div>';
      }

      return (
        '<a class="card" href="#/plan/' + LX.esc(p.id) + '" style="display:block;text-decoration:none;color:inherit">' +
          '<span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span>' +
          '<h2 class="wrap" style="margin-top:8px">' + LX.esc(pt.name) + '</h2>' +
          '<p class="muted wrap" style="margin-top:4px;font-size:14px">' + LX.esc(planSummarySub(p)) + '</p>' +
          '<div class="row" style="margin-top:14px;gap:6px">' +
            dotsHtml +
            '<span class="faint" style="margin-left:4px">' + pItems.length + ' 項中 ' + pApproved + ' 項已通過</span>' +
          '</div>' +
          meterHtml +
        '</a>'
      );
    }).join('');

    var allApproved = items.length > 0 && approvedCount === items.length;
    var desk = mqDesk.matches;
    if (desk && todoItems.length + returnedItems.length) todoHtml = renderItemTable([{ list: returnedItems.concat(todoItems) }]);
    var heroHtml =
      '<section class="hero-banner">' +
        '<div class="hero-content">' +
          '<div class="hero-pill"><span class="hero-pill-dot"></span><span>' + LX.esc(LX.TERM) + ' 勵學基金平台</span></div>' +
          '<h1 class="wrap">你好，' + LX.esc(givenName(stu.name)) + '</h1>' +
          '<p class="hero-sub wrap">本學期參與 ' + plans.length + ' 個計畫，以學習取代工讀，穩步累積成果。</p>' +
          '<div class="hero-chips">' +
            '<span class="hero-chip">已通過 ' + approvedCount + '／' + items.length + ' 項</span>' +
            (inReviewCount > 0 ? '<span class="hero-chip">審核中 ' + inReviewCount + ' 項</span>' : '') +
            (allApproved ? '<span class="hero-chip celebrate">全部項目已通過</span>' : '') +
          '</div>' +
        '</div>' +
        HERO_ART_SVG +
      '</section>';

    if (desk) {   // 左邊是要做的事，右邊是消息；其他入口都在側欄
      return (
        '<main class="page">' +
          heroHtml +
          renderTourCard(stu) +
          '<div class="cols">' +
            '<div class="col-main">' +
              renderNextStepCard(items) +
              '<section class="section">' +
                '<div class="section-head"><h2>還要處理的項目</h2><a class="faint" href="#/all">看全部 ' + items.length + ' 項</a></div>' +
                todoHtml +
              '</section>' +
              '<section class="section">' +
                '<div class="section-head"><h2>我的計畫</h2><a class="faint" href="#/apply">申請新計畫</a></div>' +
                '<div class="plan-grid">' + plansHtml + '</div>' +
              '</section>' +
            '</div>' +
            '<aside class="col-side" aria-label="公告與活動">' + noticesHtml + renderHomeActivities(stu) + '</aside>' +
          '</div>' +
          '<p class="footer-note">學務處 勵學基金辦公室・本站為示範原型，所有人名與資料皆為虛構</p>' +
        '</main>'
      );
    }

    return (
      '<main class="page">' +
        heroHtml +
        renderTourCard(stu) +
        renderNextStepCard(items) +
        noticesHtml +
        returnedHtml +
        '<section class="section">' +
          '<div class="section-head"><h2>接下來要繳</h2>' + (todoItems.length ? '<span class="faint">' + todoItems.length + ' 項</span>' : '') + '</div>' +
          todoHtml +
        '</section>' +
        renderHomeActivities(stu) +
        '<section class="section">' +
          '<div class="section-head"><h2>我的計畫</h2></div>' +
          '<div style="' + gridStyle + '">' + plansHtml + '</div>' +
          '<a class="btn block" href="#/apply" style="margin-top:12px;min-height:44px">申請新計畫</a>' +
        '</section>' +
        '<section class="section">' +
          '<ul class="list">' +
            '<li>' +
              '<a class="list-row" href="#/money">' +
                '<div class="main">' +
                  '<div class="title">勵學金與撥款進度</div>' +
                  '<div class="meta">查看核定明細、撥款批次與入帳帳戶</div>' +
                '</div>' +
                '<span class="chev">' + ICONS.chev + '</span>' +
              '</a>' +
            '</li>' +
            '<li>' +
              '<a class="list-row" href="#/all">' +
                '<div class="main">' +
                  '<div class="title">審核中 ' + inReviewCount + ' 項・已通過 ' + approvedCount + ' 項</div>' +
                '</div>' +
                '<span class="faint" style="white-space:nowrap">查看全部項目</span>' +
                '<span class="chev">' + ICONS.chev + '</span>' +
              '</a>' +
            '</li>' +
            '<li>' +
              '<a class="list-row" href="#/help">' +
                '<div class="main">' +
                  '<div class="title">說明</div>' +
                  '<div class="meta">常用連結與常見問題</div>' +
                '</div>' +
                '<span class="chev">' + ICONS.chev + '</span>' +
              '</a>' +
            '</li>' +
          '</ul>' +
        '</section>' +
        '<p class="footer-note">學務處 勵學基金辦公室・本站為示範原型，所有人名與資料皆為虛構</p>' +
      '</main>'
    );
  }

  /* ---------- 計畫頁 #/plan/:id ---------- */
  function renderPlan(stu, planId) {
    var plan = LX.plan(planId);
    if (!plan || plan.studentId !== stu.id) return renderNotFound(stu);
    var pt = LX.PLAN_TYPES[plan.type];
    document.title = pt.name + '｜勵學基金';

    var detailLines = [];
    var mt = LX.mentorOf(plan);
    if (mt && mt.name) detailLines.push('指導老師：' + mt.name + (mt.title ? '（' + mt.title + '）' : ''));
    if (plan.type === 'peer' && (plan.role || plan.topic)) {
      detailLines.push('組伴身分：' + (plan.role || '—') + (plan.topic ? '・科目：' + plan.topic : ''));
    }
    if (plan.type === 'cross' && (plan.category || plan.topic)) {
      detailLines.push((plan.category ? '類別：' + plan.category : '') + (plan.category && plan.topic ? '・' : '') + (plan.topic ? '主題：' + plan.topic : ''));
    }
    if (plan.type === 'practice' && plan.topic) {
      detailLines.push('學習主題：' + plan.topic);
    }
    if (plan.type === 'common' && (plan.role || plan.topic)) {
      detailLines.push((plan.role ? '幹部類別：' + plan.role : '') + (plan.role && plan.topic ? '・' : '') + (plan.topic ? '社群與職務：' + plan.topic : ''));
    }

    var pItems = LX.itemsOfPlan(plan.id);
    var lsum = planLogSummary(plan, pItems);
    var overviewCardHtml = '';
    if (lsum) {
      var scopeNote = lsum.logItemCount > 1 ? '<div class="faint" style="margin-top:8px">合計本計畫所有學習紀錄項目</div>' : '';
      overviewCardHtml =
        '<section class="section">' +
          '<div class="card">' +
            '<div class="stats">' +
              '<div><div class="faint">可認列</div><div class="stat">' + lsum.counted + '<small>小時</small></div></div>' +
              '<div><div class="faint">已登錄</div><div class="stat">' + lsum.logged + '<small>小時</small></div></div>' +
              '<div><div class="faint">紀錄筆數</div><div class="stat">' + lsum.count + '<small>筆</small></div></div>' +
            '</div>' +
            '<div style="margin-top:14px">' + renderMeter(plan.type, lsum.counted, null) + '</div>' +
            scopeNote +
          '</div>' +
        '</section>';
    } else if (plan.type === 'ucan') {
      var roundCols = mqWide.matches
        ? 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px'
        : 'display:grid;grid-template-columns:minmax(0,1fr);gap:12px';
      overviewCardHtml =
        '<section class="section">' +
          '<div style="' + roundCols + '">' +
            pItems.map(function (it) {
              var open = LX.isOpen(it);
              var ds = LX.displayState(it);
              var sm = LX.stateMeta(ds);
              var rLabel = it.key === 'pre' ? '期初輪' : (it.key === 'post' ? '期末輪' : it.def.stage);
              var tDate = it.data && it.data.testDate ? '測驗日期：' + LX.fmtDate(it.data.testDate) : '尚未填寫測驗日期';
              var isUnopened = !open && (it.state === 'todo' || it.state === 'draft');
              var badgeText = isUnopened ? '尚未開放' : sm.label;
              var badgeTone = isUnopened ? 'neutral' : sm.tone;
              return (
                '<div class="card">' +
                  '<div class="row" style="justify-content:space-between">' +
                    '<strong>' + LX.esc(rLabel) + '</strong>' +
                    '<span class="badge ' + LX.esc(badgeTone) + '">' + LX.esc(badgeText) + '</span>' +
                  '</div>' +
                  '<div class="faint wrap" style="margin-top:8px">' + LX.esc(tDate) + '</div>' +
                  (it.def.amount ? '<div class="faint num" style="margin-top:4px">審查通過核發 ' + Number(it.def.amount).toLocaleString('en-US') + ' 元</div>' : '') +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</section>';
    } else if (plan.type === 'common') {
      overviewCardHtml =
        '<section class="section">' +
          '<div class="callout info wrap">' +
            '<strong>學年制計畫</strong>：本計畫跨整學年執行，學年初完成申請表與共通職能前測問卷，學年末（116 年 5 月 24 日至 6 月 18 日）才開放收件自評表與推薦評語。' +
          '</div>' +
        '</section>';
    } else if (plan.type === 'liberal') {
      overviewCardHtml = renderLiberalProgressCard(stu, false);
    }

    var stagesHtml = LX.STAGES.map(function (stage) {
      var list = pItems.filter(function (it) { return it.def.stage === stage; });
      if (!list.length) return '';
      return (
        '<section class="section">' +
          '<div class="section-head"><h2>' + LX.esc(stage) + '</h2></div>' +
          '<ul class="list">' +
            list.map(function (it) {
              var open = LX.isOpen(it);
              var ds = LX.displayState(it);
              var sm = LX.stateMeta(ds);
              var pastRet = it.state === 'returned' && isPastDue(it);
              var showUnopened = !open && (it.state === 'todo' || it.state === 'draft');
              var bTone = showUnopened ? 'neutral' : sm.tone;
              var bLabel = showUnopened ? '尚未開放' : (sm.label + (pastRet ? '・已逾期' : ''));
              return (
                '<li>' +
                  '<a class="list-row" href="#/item/' + LX.esc(it.id) + '">' +
                    '<span class="' + (showUnopened ? 'dot' : dotClass(ds)) + '"></span>' +
                    '<div class="main">' +
                      '<div class="title">' + LX.esc(it.def.title) + '</div>' +
                      '<div class="meta">' + LX.esc(planItemMeta(it)) + '</div>' +
                    '</div>' +
                    '<span class="badge ' + LX.esc(bTone) + '">' + LX.esc(bLabel) + '</span>' +
                    '<span class="chev">' + ICONS.chev + '</span>' +
                  '</a>' +
                '</li>'
              );
            }).join('') +
          '</ul>' +
        '</section>'
      );
    }).join('');

    var rulesHtml =
        '<section class="section">' +
          '<div class="card">' +
            '<h2>規定速覽</h2>' +
            '<ul style="margin:10px 0 0;padding-left:20px;color:var(--ink-2)">' +
              pt.rules.map(function (r) { return '<li class="wrap" style="margin-top:4px">' + LX.esc(r) + '</li>'; }).join('') +
            '</ul>' +
          '</div>' +
        '</section>';
    var cancelHtml =
        (LX.planCancellable(plan.id) ? '<section class="section"><button type="button" class="btn danger" data-act="cancel-plan" data-plan="' + LX.esc(plan.id) + '">取消這個申請</button>' +
          '<p class="faint wrap" style="margin-top:6px">申請表還沒送出過，可以整份取消；已填的內容會一起刪除。</p></section>' : '');

    return (
      '<main class="page">' +
        '<a class="crumb" href="#/" data-nav="back">' + ICONS.back + '<span>返回首頁</span></a>' +
        '<div style="margin-top:4px"><span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span></div>' +
        '<h1 class="wrap" style="margin-top:8px">' + LX.esc(pt.name) + '</h1>' +
        '<p class="muted wrap" style="margin-top:6px">' + LX.esc(pt.summary) + '</p>' +
        (detailLines.length ? '<p class="faint wrap" style="margin-top:8px;font-size:14px">' + detailLines.map(LX.esc).join('<br>') + '</p>' : '') +
        (mqDesk.matches
          ? '<div class="cols"><div class="col-main">' + overviewCardHtml + stagesHtml + cancelHtml + '</div><aside class="col-side" aria-label="規定">' + rulesHtml + '</aside></div>'
          : overviewCardHtml + rulesHtml + stagesHtml + cancelHtml) +
      '</main>'
    );
  }

  /* ---------- 申請新計畫 #/apply ---------- */
  function renderApply(stu) {
    document.title = '申請新計畫｜勵學基金';
    var infos = Object.keys(LX.PLAN_TYPES).map(function (k) { return { type: k, pt: LX.PLAN_TYPES[k], info: LX.applyInfo(stu.id, k) }; });
    var anyOpen = infos.some(function (o) { return o.info.ok; });
    return (
      '<main class="page">' +
        '<a class="crumb" href="#/" data-nav="back">' + ICONS.back + '<span>返回首頁</span></a>' +
        '<h1 style="margin-top:4px">申請新計畫</h1>' +
        '<p class="muted wrap" style="margin-top:4px">' + LX.esc(LX.TERM) + '・選一個面向，填好申請表送出；申請通過當天起的學習才會認列。</p>' +
        (anyOpen ? '' : '<div class="callout info wrap" style="margin-top:14px">目前各面向的申請都已截止或你已經參加。下學期開放時會發公告；若辦公室延長收件，這裡會自動開放。</div>') +
        '<div class="stack grid2" style="margin-top:16px">' +
          infos.map(function (o) {
            var btn = o.info.ok
              ? '<button type="button" class="btn primary" data-act="apply-plan" data-type="' + LX.esc(o.type) + '">開始申請</button>'
              : (o.info.plan ? '<a class="btn" href="#/plan/' + LX.esc(o.info.plan.id) + '">查看計畫</a>' : '<button type="button" class="btn" disabled>已截止</button>');
            return (
              '<section class="card" data-apply="' + LX.esc(o.type) + '">' +
                '<span class="tag ' + LX.esc(o.pt.tone) + '">' + LX.esc(o.pt.short) + '</span>' +
                '<h2 class="wrap" style="margin-top:8px">' + LX.esc(o.pt.name) + '</h2>' +
                '<p class="muted wrap" style="margin-top:4px;font-size:14px">' + LX.esc(o.pt.summary) + '</p>' +
                '<div class="row" style="margin-top:12px;justify-content:space-between;gap:10px"><span class="faint wrap">' + LX.esc(o.info.reason) + '</span>' + btn + '</div>' +
              '</section>'
            );
          }).join('') +
          '<section class="card"><h2>職涯輔導</h2><p class="muted wrap" style="margin-top:4px;font-size:14px">不用在這裡申請。直接參加職涯單位舉辦的活動，主辦單位核定後會把結果匯入「勵學金」頁。</p>' +
            '<div style="margin-top:12px"><a class="btn" href="#/activities?filter=career">看職涯活動</a></div></section>' +
        '</div>' +
      '</main>'
    );
  }

  /* ---------- 全部項目 #/all ---------- */
  function renderAll(stu) {
    document.title = '全部項目｜勵學基金';
    var items = LX.itemsOfStudent(stu.id);
    var groups = [
      { title: '需修改', match: function (ds) { return ds === 'returned'; } },
      { title: '逾期未交', match: function (ds, it) { return LX.isOpen(it) && ds === 'overdue'; } },
      { title: '未繳交／草稿', match: function (ds, it) { return LX.isOpen(it) && (ds === 'todo' || ds === 'draft'); } },
      { title: '尚未開放', match: function (ds, it) { return !LX.isOpen(it) && (ds === 'todo' || ds === 'draft'); } },
      { title: '審核中', match: function (ds) { return ds === 'submitted'; } },
      { title: '已通過', match: function (ds) { return ds === 'approved'; } }
    ];

    groups.forEach(function (g) {
      g.list = items.filter(function (it) { return g.match(LX.displayState(it), it); })
        .sort(function (a, b) { return LX.toDate(a.def.due) - LX.toDate(b.def.due); });
    });
    var sectionsHtml = mqDesk.matches && items.length ? '<div style="margin-top:18px">' + renderItemTable(groups) + '</div>' : groups.map(function (g) {
      var list = g.list;
      if (!list.length) return '';
      return (
        '<section class="section">' +
          '<div class="section-head"><h2>' + LX.esc(g.title) + '</h2><span class="faint">' + list.length + ' 項</span></div>' +
          '<ul class="list">' +
            list.map(function (it) {
              var pt = LX.PLAN_TYPES[it.plan.type];
              var open = LX.isOpen(it);
              var ds = LX.displayState(it);
              var sm = LX.stateMeta(ds);
              var showUnopened = !open && (it.state === 'todo' || it.state === 'draft');
              var pastRet = it.state === 'returned' && isPastDue(it);
              var meta = planItemMeta(it) + (ds === 'overdue' && it.state === 'draft' ? '・草稿未送出' : '');
              return (
                '<li>' +
                  '<a class="list-row" href="#/item/' + LX.esc(it.id) + '">' +
                    '<span class="' + (showUnopened ? 'dot' : dotClass(ds)) + '"></span>' +
                    '<div class="main">' +
                      '<div class="row">' +
                        '<span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span>' +
                        '<span class="title">' + LX.esc(it.def.title) + '</span>' +
                      '</div>' +
                      '<div class="meta">' + LX.esc(meta) + '</div>' +
                    '</div>' +
                    '<span class="badge ' + LX.esc(showUnopened ? 'neutral' : sm.tone) + '">' + LX.esc(showUnopened ? '尚未開放' : (sm.label + (pastRet ? '・已逾期' : ''))) + '</span>' +
                    '<span class="chev">' + ICONS.chev + '</span>' +
                  '</a>' +
                '</li>'
              );
            }).join('') +
          '</ul>' +
        '</section>'
      );
    }).join('');

    return (
      '<main class="page">' +
        '<a class="crumb" href="#/" data-nav="back">' + ICONS.back + '<span>返回首頁</span></a>' +
        '<h1 style="margin-top:4px">全部項目</h1>' +
        '<p class="muted" style="margin-top:4px">' + LX.esc(LX.TERM) + '・共 ' + items.length + ' 項</p>' +
        sectionsHtml +
      '</main>'
    );
  }

  /* ---------- 勵學金 #/money ---------- */
  function renderMoneyStat(label, amount, highlight) {
    var cls = highlight ? 'card stat-card is-highlight' : 'card stat-card';
    return (
      '<div class="' + cls + '">' +
        '<div class="faint">' + LX.esc(label) + '</div>' +
        '<div class="stat num" style="margin-top:6px;font-size:24px"><small style="margin:0 4px 0 0">NT$</small>' + Number(amount || 0).toLocaleString('en-US') + '</div>' +
      '</div>'
    );
  }

  function renderMoney(stu) {
    document.title = '勵學金｜勵學基金';
    var awards = LX.awardsFor(stu.id);
    var acc = LX.accountOf(stu.id);

    var paidTotal = 0;
    var processingTotal = 0;
    var pendingPayoutTotal = 0;
    var pendingAmountCount = 0, reviewCount = 0;
    awards.forEach(function (a) {
      var k = a.status && a.status.key;
      if (k === 'rejected') return;
      if (k === 'review') { reviewCount++; return; }
      if (a.amount == null) { pendingAmountCount++; return; }
      if (k === 'paid') paidTotal += a.amount;
      else if (k === 'sent' || k === 'batched') processingTotal += a.amount;
      else if (k === 'approved') pendingPayoutTotal += a.amount;
    });

    var accountCardHtml = '';
    if (acc) {
      accountCardHtml =
        '<section class="section">' +
          '<div class="section-head"><h2>撥款帳戶</h2></div>' +
          '<div class="card">' +
            '<div style="font-weight:600;font-size:16px" class="wrap num">' +
              '撥款帳戶：' + LX.esc(acc.bank + ' ****' + acc.last4 + '（' + acc.holder + '）') +
            '</div>' +
            '<p class="faint wrap" style="margin-top:8px">撥款帳戶與身分證字號由東海學生資訊網帶入（學雜費退費帳戶）；本平台只顯示帳戶末四碼、不顯示身分證字號。資料有誤請到學生資訊網更正。</p>' +
          '</div>' +
        '</section>';
    } else {
      accountCardHtml =
        '<section class="section">' +
          '<div class="section-head"><h2>撥款帳戶</h2></div>' +
          '<div class="card">' +
            '<p class="muted wrap">尚未從東海學生資訊網取得撥款帳戶，請確認已在學生資訊網登錄學雜費退費帳戶。</p>' +
          '</div>' +
        '</section>';
    }

    var listHtml = !awards.length
      ? '<div class="card">' + emptyBox('money', '本學期尚無核定的勵學金', '完成計畫項目並通過審核後，核定明細與入帳進度會顯示在這裡。') + '</div>'
      : '<ul class="list">' +
          awards.map(function (a) {
            var tone = awardTone(a);
            var tagCls = tone ? ('tag ' + LX.esc(tone)) : 'tag';
            var amtText = a.amount == null ? '待承辦核定' : LX.money(a.amount);
            var amtStyle = a.amount == null
              ? 'font-size:14px;color:var(--warn);font-weight:600;white-space:nowrap'
              : a.status.key === 'rejected'
                ? 'font-size:16px;font-weight:600;white-space:nowrap;color:var(--ink-3);text-decoration:line-through'
                : 'font-size:16px;font-weight:700;white-space:nowrap';
            var isExternal = a.source && a.source !== '本平台審核';
            var metaParts = [];
            if (a.approvedAt) metaParts.push(LX.fmtDate(a.approvedAt));
            if (isExternal) metaParts.push(a.source);
            else metaParts.push('本平台審核');
            return (
              '<li style="padding:14px 16px">' +
                '<div class="row" style="justify-content:space-between;align-items:flex-start">' +
                  '<span class="' + tagCls + '">' + LX.esc(a.facet) + '</span>' +
                  '<span class="num" style="' + amtStyle + '">' + LX.esc(amtText) + '</span>' +
                '</div>' +
                '<div class="wrap" style="font-weight:600;margin-top:8px">' + LX.esc(a.title) + '</div>' +
                '<div class="row" style="justify-content:space-between;margin-top:8px">' +
                  '<span class="faint wrap">' + LX.esc(metaParts.join('・')) + '</span>' +
                  '<span class="badge ' + LX.esc(a.status.tone) + '">' + LX.esc(a.status.label) + '</span>' +
                '</div>' +
              '</li>'
            );
          }).join('') +
        '</ul>';

    if (mqDesk.matches && awards.length) {
      listHtml =
        '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">日期</th><th scope="col">面向</th><th scope="col">項目</th><th scope="col" style="text-align:right">金額</th><th scope="col">狀態</th></tr></thead><tbody>' +
        awards.map(function (a) {
          var amt = a.amount == null ? '<span style="color:var(--warn);font-weight:600">待承辦核定</span>'
            : a.status.key === 'rejected' ? '<span style="color:var(--ink-3);text-decoration:line-through">' + LX.esc(LX.money(a.amount)) + '</span>' : '<b>' + LX.esc(LX.money(a.amount)) + '</b>';
          return '<tr><td class="nowrap">' + LX.esc(a.approvedAt ? LX.fmtDate(a.approvedAt) : '—') + '</td><td><span class="tag ' + LX.esc(awardTone(a) || '') + '">' + LX.esc(a.facet) + '</span></td>' +
            '<td class="wrap" style="min-width:170px"><b>' + LX.esc(a.title) + '</b><div class="faint">' + LX.esc(a.source || '本平台審核') + '</div>' + (a.rejectReason ? '<div class="faint wrap">原因：' + LX.esc(a.rejectReason) + '</div>' : '') + '</td>' +
            '<td class="num nowrap" style="text-align:right">' + amt + '</td><td><span class="badge ' + LX.esc(a.status.tone) + '">' + LX.esc(a.status.label) + '</span></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    var detailHtml =
      '<section class="section">' +
        '<div class="section-head"><h2>核定明細</h2><span class="faint">' + awards.length + ' 筆</span></div>' +
        listHtml +
        '<p class="faint wrap" style="margin-top:12px">講座、工作坊、職涯輔導等活動由主辦單位辦理並審核，匯入這裡後再由勵學基金辦公室確認，和其他勵學金一起送出納組撥款。</p>' +
      '</section>';

    return (
      '<main class="page">' +
        '<a class="crumb" href="#/" data-nav="back">' + ICONS.back + '<span>返回首頁</span></a>' +
        '<h1 style="margin-top:4px">勵學金</h1>' +
        '<p class="muted" style="margin-top:4px">' + LX.esc(LX.TERM) + '・核定與撥款進度</p>' +
        '<section class="section">' +
          '<div class="stats">' +
            renderMoneyStat('本學期已入帳', paidTotal, paidTotal > 0) +
            renderMoneyStat('撥款作業中', processingTotal, false) +
            renderMoneyStat('已核定待撥款', pendingPayoutTotal, false) +
          '</div>' +
          (pendingAmountCount > 0 ? '<p class="faint wrap" style="margin-top:8px">另有 ' + pendingAmountCount + ' 筆金額核定中，核定後會計入待撥款金額。</p>' : '') +
          (reviewCount > 0 ? '<p class="faint wrap" style="margin-top:8px">另有 ' + reviewCount + ' 筆由主辦單位匯入、勵學基金辦公室確認中，確認後會計入待撥款金額。</p>' : '') +
        '</section>' +
        (mqDesk.matches ? detailHtml + accountCardHtml : accountCardHtml + detailHtml) +
      '</main>'
    );
  }

  /* ---------- 公告列表 #/notices ---------- */
  function noticeScopeLabel(n) {
    if (n.studentIds && n.studentIds.length) return '個人提醒';
    if (n.types && n.types.length) {
      return n.types.map(function (t) { return (LX.PLAN_TYPES[t] && LX.PLAN_TYPES[t].short) || t; }).join('、');
    }
    return '全體公告';
  }

  /* openId、viewHtml：電腦版打開某一則時，列表留在左邊，內文放右邊 */
  function renderNotices(stu, openId, viewHtml) {
    if (!openId) document.title = '公告｜勵學基金';
    var all = LX.noticesFor(stu.id);
    var unread = all.filter(function (n) { return !n.read; }).length;
    var filters = ['全部', '未讀', '重要', '提醒', '活動'];
    if (filters.indexOf(noticeFilter) < 0) noticeFilter = '全部';

    var filtered = all.filter(function (n) {
      if (noticeFilter === '全部') return true;
      if (noticeFilter === '未讀') return !n.read || n.id === openId;
      return n.cat === noticeFilter;
    });

    var chipsHtml = filters.map(function (f) {
      var label = f;
      if (f === '全部') label = '全部（' + all.length + '）';
      else if (f === '未讀') label = '未讀（' + unread + '）';
      return (
        '<button type="button" class="chipbtn" data-act="notice-filter" data-filter="' + LX.esc(f) + '" aria-pressed="' + (noticeFilter === f ? 'true' : 'false') + '">' +
          LX.esc(label) +
        '</button>'
      );
    }).join('');

    var listHtml = !filtered.length
      ? '<div class="card" style="margin-top:14px">' + emptyBox('notice', '目前沒有符合條件的公告', '可以切換上方分類標籤，或稍後再回來查看最新消息。') + '</div>'
      : '<ul class="list" style="margin-top:14px">' +
          filtered.map(function (n) {
            var dotEl = !n.read
              ? '<span class="dot unread" title="未讀" aria-label="未讀"></span>'
              : '<span class="dot" style="visibility:hidden" aria-hidden="true"></span>';
            var titleStyle = n.read ? 'font-weight:500' : 'font-weight:600';
            return (
              '<li>' +
                '<a class="list-row" href="#/notice/' + LX.esc(n.id) + '"' + (n.id === openId ? ' aria-current="true"' : '') + '>' +
                  dotEl +
                  '<div class="main">' +
                    '<div class="row">' +
                      '<span class="badge ' + LX.esc(noticeCatTone(n.cat)) + '">' + LX.esc(n.cat) + '</span>' +
                      (n.pinned ? '<span class="faint" style="font-weight:600;color:var(--brand-ink)">置頂</span>' : '') +
                      '<span class="title" style="' + titleStyle + '">' + LX.esc(n.title) + '</span>' +
                    '</div>' +
                    '<div class="meta">' + LX.esc(LX.fmtDateTime(n.at) + '・' + noticeScopeLabel(n)) + '</div>' +
                  '</div>' +
                  '<span class="chev">' + ICONS.chev + '</span>' +
                '</a>' +
              '</li>'
            );
          }).join('') +
        '</ul>';

    return (
      '<main class="page">' +
        '<a class="crumb" href="#/" data-nav="back">' + ICONS.back + '<span>返回首頁</span></a>' +
        '<div class="row" style="justify-content:space-between;margin-top:4px">' +
          '<div>' +
            (openId ? '<h2 class="like-h1">公告</h2>' : '<h1>公告</h1>') +
            '<p class="muted" style="margin-top:4px">' + (unread > 0 ? ('尚有 ' + unread + ' 則未讀') : '已全部閱讀') + '</p>' +
          '</div>' +
          '<button type="button" class="btn small" data-act="mark-all-read"' + (unread === 0 ? ' disabled' : '') + '>全部標為已讀</button>' +
        '</div>' +
        (mqDesk.matches
          ? '<div class="split"><div class="split-list"><div class="chips" style="margin-top:16px">' + chipsHtml + '</div>' + listHtml + '</div>' +
            '<div class="split-view">' + (viewHtml || '<div class="card empty-view">' + emptyBox('notice', '選一則公告', '從左邊點一則公告，內容會顯示在這裡。') + '</div>') + '</div></div>'
          : '<div class="chips" style="margin-top:16px">' + chipsHtml + '</div>' + listHtml) +
      '</main>'
    );
  }

  /* ---------- 公告內文 #/notice/:id ---------- */
  function renderNoticeDetail(stu, noticeId) {
    var n = LX.notice(noticeId);
    if (!n || LX.noticeAudience(n).indexOf(stu.id) < 0) {
      document.title = '找不到這則公告｜勵學基金';
      return (
        '<main class="page">' +
          '<a class="crumb" href="#/notices" data-nav="back">' + ICONS.back + '<span>返回公告列表</span></a>' +
          '<div class="card" style="text-align:center;padding:32px 20px;margin-top:8px">' +
            '<h1>找不到這則公告</h1>' +
            '<p class="muted" style="margin-top:8px">這則公告可能已刪除，或不是發給目前登入帳號的公告。</p>' +
            '<div class="row" style="justify-content:center;margin-top:20px">' +
              '<a class="btn primary" href="#/notices">返回公告列表</a>' +
              '<a class="btn" href="#/">返回首頁</a>' +
            '</div>' +
          '</div>' +
        '</main>'
      );
    }

    /* 打開即標記已讀（避免觸發額外重繪，且先標記讓頂列徽章立即更新） */
    runLocal(function () {
      LX.markRead(stu.id, n.id);
    });
    document.title = n.title + '｜勵學基金';

    var refBtnHtml = '';
    if (n.ref && String(n.ref).indexOf('.') > 0) {
      var parts = String(n.ref).split('.');
      var refPlan = LX.plansOf(stu.id).filter(function (p) { return p.type === parts[0]; })[0];
      var refItem = refPlan ? LX.item(refPlan.id + '-' + parts[1]) : null;
      if (!refPlan && LX.PLAN_TYPES[parts[0]] && LX.ITEM_DEFS[parts[0]][0].key === parts[1]) refBtnHtml = '<div style="margin-top:20px"><a class="btn primary block" href="#/apply">前往：申請新計畫</a></div>';
      if (refItem && refItem.student && refItem.student.id === stu.id) {
        var refPt = LX.PLAN_TYPES[refPlan.type];
        refBtnHtml =
          '<div style="margin-top:20px">' +
            '<a class="btn primary block" href="#/item/' + LX.esc(refItem.id) + '" style="white-space:normal;text-align:center;padding:10px 16px">' +
              '前往：' + LX.esc(refPt.name) + '・' + LX.esc(refItem.def.title) +
            '</a>' +
          '</div>';
      }
    }

    var actLinkHtml = n.cat === '活動'
      ? '<div style="margin-top:' + (refBtnHtml ? '10px' : '20px') + '">' +
          '<a class="btn ' + (refBtnHtml ? '' : 'primary ') + 'block" href="#/activities" style="min-height:44px">看所有近期活動</a>' +
        '</div>'
      : '';

    var articleHtml =
        '<article class="card" style="margin-top:' + (mqDesk.matches ? '16' : '8') + 'px">' +
          '<div class="row">' +
            '<span class="badge ' + LX.esc(noticeCatTone(n.cat)) + '">' + LX.esc(n.cat) + '</span>' +
            (n.pinned ? '<span class="badge neutral">置頂</span>' : '') +
            '<span class="faint">' + LX.esc(LX.fmtDateTime(n.at) + '・' + noticeScopeLabel(n)) + '</span>' +
          '</div>' +
          '<h1 class="wrap" style="margin-top:12px">' + LX.esc(n.title) + '</h1>' +
          '<div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--line)">' +
            formatNoticeBody(n.body) +
          '</div>' +
          refBtnHtml +
          actLinkHtml +
        '</article>';
    if (mqDesk.matches) return renderNotices(stu, n.id, articleHtml);
    return (
      '<main class="page">' +
        '<a class="crumb" href="#/notices" data-nav="back">' + ICONS.back + '<span>返回公告列表</span></a>' +
        articleHtml +
      '</main>'
    );
  }

  /* ---------- 活動資訊（首頁區、活動列表 #/activities、活動內頁 #/activity/:id） ---------- */
  var ACTIVITY_FILTERS = ['全部', '為你推薦', '博雅認證', '職涯輔導', '已收藏'];
  var WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

  function activityFacetTone(facet) {
    if (facet === '博雅認證') return 't4';
    if (facet === '共通職能') return 't6';
    if (facet === '職涯輔導') return 't7';
    if (facet === '學務處活動') return 't1';
    if (facet === '勵學基金') return 't3';
    return 't2';
  }

  function activityDateBox(start) {
    var d = LX.tw(start);
    return {
      md: (d.getUTCMonth() + 1) + '/' + d.getUTCDate(),
      wd: '週' + WEEKDAYS_ZH[d.getUTCDay()]
    };
  }

  function activityTimeRange(a, full) {
    var s = LX.toDate(a.start);
    var e = LX.toDate(a.end || a.start);
    var sameDay = LX.isoDay(s) === LX.isoDay(e);
    var sHM = fmtHHMM(s);
    var eHM = fmtHHMM(e);
    if (sameDay) {
      if (full) {
        return LX.fmtDate(s, true) + (e > s ? ('–' + eHM) : '');
      }
      return sHM + (e > s ? ('–' + eHM) : '');
    }
    if (full) {
      return LX.fmtDate(s, true) + ' – ' + LX.fmtDate(e, true);
    }
    return shortMD(s) + ' ' + sHM + '–' + shortMD(e) + ' ' + eHM;
  }

  function activityDeadlineText(a) {
    if (!a.regDeadline) return '依主辦單位公告';
    var base = LX.fmtDate(a.regDeadline, true);
    if (LX.toDate(a.regDeadline) < LX.NOW) return base + '（已截止報名）';
    var n = LX.daysLeft(a.regDeadline);
    if (n === 0) return base + '（今天截止）';
    if (n === 1) return base + '（明天截止・剩 1 天）';
    return base + '（還有 ' + n + ' 天）';
  }

  function activityGroupKey(a) {
    var nowDay = LX.toDate(LX.isoDay(LX.NOW));
    var thisMon = new Date(nowDay.getTime() - ((LX.tw(nowDay).getUTCDay() + 6) % 7) * 86400000);
    var nextMon = new Date(thisMon.getTime() + 7 * 86400000);
    var afterNextMon = new Date(thisMon.getTime() + 14 * 86400000);
    var startDay = LX.toDate(LX.isoDay(a.start));
    if (startDay < nextMon) return '本週';
    if (startDay < afterNextMon) return '下週';
    return '之後';
  }

  function activityStateBadge(a) {
    if (a.state === 'closed') return '<span class="badge neutral">已截止報名</span>';
    if (a.state === 'ongoing') return '<span class="badge info">進行中</span>';
    if (a.state === 'past') return '<span class="badge neutral">已結束</span>';
    return '';
  }

  function renderActivityCard(a) {
    var box = activityDateBox(a.start);
    var timePlace = activityTimeRange(a, false) + (a.place ? ('・' + a.place) : '');
    var relBadge = a.relevant ? '<span class="badge accent">為你推薦</span>' : '';
    var levelBadge = a.level ? '<span class="badge ok">' + LX.esc(a.level) + '</span>' : '';
    var stateBadge = activityStateBadge(a);
    var savedBadge = a.saved ? '<span class="badge warn">已收藏</span>' : '';
    var badgesHtml = (relBadge || levelBadge || stateBadge || savedBadge)
      ? '<div class="row" style="gap:6px;margin-top:6px">' + relBadge + levelBadge + stateBadge + savedBadge + '</div>'
      : '';
    var whyHtml = a.why
      ? '<div class="wrap act-why">' + LX.esc(a.why) + '</div>'
      : '';
    var rewardHtml = a.reward
      ? '<div style="font-size:13px;color:var(--ink-3);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + LX.esc(a.reward) + '">' +
          LX.esc(a.reward) +
        '</div>'
      : '';
    return (
      '<a class="card act-card' + (a.relevant ? ' is-relevant' : '') + '" href="#/activity/' + LX.esc(a.id) + '">' +
        '<div class="act-date">' +
          '<div class="num" style="font-weight:700;font-size:15px;line-height:1.2;color:var(--ink)">' + LX.esc(box.md) + '</div>' +
          '<div style="font-size:12px;line-height:1.25;color:var(--ink-2);margin-top:3px">' + LX.esc(box.wd) + '</div>' +
        '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<div class="wrap" style="font-weight:600;line-height:1.35;color:var(--ink)">' + LX.esc(a.title) + '</div>' +
          badgesHtml +
          '<div class="num" style="font-size:13px;color:var(--ink-2);margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + LX.esc(timePlace) + '">' +
            LX.esc(timePlace) +
          '</div>' +
          whyHtml +
          rewardHtml +
        '</div>' +
        '<span class="chev" style="align-self:center">' + ICONS.chev + '</span>' +
      '</a>'
    );
  }

  function renderHomeActivities(stu) {
    var all = LX.activitiesFor(stu.id);
    var active = all.filter(function (a) { return a.state !== 'past'; }).slice().sort(function (x, y) {
      return (y.relevant ? 1 : 0) - (x.relevant ? 1 : 0) || String(x.start).localeCompare(String(y.start));
    });
    var top3 = active.slice(0, 3);
    var lp = LX.liberalProgress(stu.id);
    var headExtra = lp
      ? '<span class="faint num">博雅 ' + lp.done + '／' + lp.need + ' 堂</span>'
      : (active.length ? '<span class="faint num">' + active.length + ' 場</span>' : '');
    var cardsHtml = !top3.length
      ? '<div class="card">' + emptyBox('activity', '目前沒有近期活動', '有新的講座、工作坊或博雅活動時會立即顯示在這裡。') + '</div>'
      : '<div class="stack">' + top3.map(renderActivityCard).join('') + '</div>';
    return (
      '<section class="section" id="lx-home-activities">' +
        '<div class="section-head"><h2>近期活動</h2>' + headExtra + '</div>' +
        cardsHtml +
        '<ul class="list" style="margin-top:10px">' +
          '<li>' +
            '<a class="list-row" href="#/activities" style="min-height:48px">' +
              '<div class="main"><div class="title" style="color:var(--brand-ink);font-weight:600">全部活動</div></div>' +
              (active.length ? '<span class="faint num" style="white-space:nowrap">共 ' + active.length + ' 場</span>' : '') +
              '<span class="chev">' + ICONS.chev + '</span>' +
            '</a>' +
          '</li>' +
        '</ul>' +
      '</section>'
    );
  }

  function renderLiberalProgressCard(stu, isItemPage) {
    var lp = LX.liberalProgress(stu.id);
    if (!lp) return '';
    var pct = Math.min(100, Math.max(0, (lp.done / lp.need) * 100));
    var statusHtml = lp.done >= lp.need
      ? '<span class="badge ok" id="lx-liberal-progress-badge">已達 ' + lp.need + ' 堂</span>'
      : '<span class="faint num" id="lx-liberal-progress-badge">還差 ' + (lp.need - lp.done) + ' 堂</span>';
    var inner =
      '<div class="card" id="lx-liberal-progress" style="' + (isItemPage ? 'margin-top:16px' : '') + '">' +
        '<div class="row" style="justify-content:space-between;gap:10px">' +
          '<div class="grow">' +
            '<div class="row" style="gap:8px">' +
              '<strong class="num" id="lx-liberal-progress-text">已填 ' + lp.done + '／' + lp.need + ' 堂</strong>' +
              statusHtml +
            '</div>' +
            '<div class="faint wrap" style="margin-top:4px">博雅認證 L0–L2 活動進度（不含職涯輔導與勞教處課程）</div>' +
          '</div>' +
          '<a class="btn primary small" href="#/activities?filter=%E5%8D%9A%E9%9B%85%E8%AA%8D%E8%AD%89" style="min-height:44px">找博雅認證活動</a>' +
        '</div>' +
        '<div class="meter" style="margin-top:12px">' +
          '<div class="fill" id="lx-liberal-progress-fill" style="width:' + pct + '%"></div>' +
        '</div>' +
      '</div>';
    return isItemPage ? inner : ('<section class="section">' + inner + '</section>');
  }

  function filterActivitiesList(list, filterName) {
    if (filterName === '為你推薦') return list.filter(function (a) { return a.relevant; });
    if (filterName === '博雅認證') return list.filter(function (a) { return a.facet === '博雅認證'; });
    if (filterName === '職涯輔導') return list.filter(function (a) { return a.facet === '職涯輔導'; });
    if (filterName === '已收藏') return list.filter(function (a) { return a.saved; });
    return list;
  }

  function renderActivities(stu) {
    document.title = '活動｜勵學基金';
    var all = LX.activitiesFor(stu.id);
    if (ACTIVITY_FILTERS.indexOf(activityFilter) < 0) activityFilter = '全部';
    var filtered = filterActivitiesList(all, activityFilter);
    var activeList = filtered.filter(function (a) { return a.state !== 'past'; });
    var pastList = filtered.filter(function (a) { return a.state === 'past'; });
    var savedCount = all.filter(function (a) { return a.saved; }).length;
    var lp = LX.liberalProgress(stu.id);

    var chipsHtml = ACTIVITY_FILTERS.map(function (f) {
      var label = f;
      if (f === '全部') label = '全部（' + all.filter(function (a) { return a.state !== 'past'; }).length + '）';
      else if (f === '已收藏') label = '已收藏（' + savedCount + '）';
      return (
        '<button type="button" class="chipbtn" data-act="activity-filter" data-filter="' + LX.esc(f) + '" aria-pressed="' + (activityFilter === f ? 'true' : 'false') + '" style="min-height:44px">' +
          LX.esc(label) +
        '</button>'
      );
    }).join('');

    var groupOrder = ['本週', '下週', '之後'];
    var grouped = { '本週': [], '下週': [], '之後': [] };
    activeList.forEach(function (a) {
      var gk = activityGroupKey(a);
      grouped[gk].push(a);
    });

    var groupsHtml = groupOrder.map(function (gk) {
      var arr = grouped[gk];
      if (!arr.length) return '';
      return (
        '<section class="section">' +
          '<div class="section-head"><h2>' + LX.esc(gk) + '</h2><span class="faint num">' + arr.length + ' 場</span></div>' +
          '<div class="stack grid2">' + arr.map(renderActivityCard).join('') + '</div>' +
        '</section>'
      );
    }).join('');

    if (!activeList.length) {
      var emptyMsg = activityFilter === '已收藏'
        ? '目前沒有已收藏的近期活動，點進任一場活動就能加入收藏。'
        : '目前沒有符合「' + activityFilter + '」條件的近期活動。';
      groupsHtml =
        '<section class="section">' +
          '<div class="card">' + emptyBox('activity', '找不到符合條件的活動', emptyMsg) + '</div>' +
        '</section>';
    }

    var pastSectionHtml =
      '<section class="section">' +
        '<details class="card" id="lx-past-activities" style="padding:0">' +
          '<summary style="padding:14px 16px;min-height:48px;cursor:pointer;font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:8px">' +
            '<span>已結束</span>' +
            '<span class="faint num">' + pastList.length + ' 場</span>' +
          '</summary>' +
          '<div style="padding:12px 16px 16px;border-top:1px solid var(--line)">' +
            (pastList.length
              ? '<div class="stack grid2">' + pastList.map(renderActivityCard).join('') + '</div>'
              : '<div class="faint" style="text-align:center;padding:8px 0">目前沒有已結束的活動</div>') +
          '</div>' +
        '</details>' +
      '</section>';

    return (
      '<main class="page">' +
        '<a class="crumb" href="#/" data-nav="back">' + ICONS.back + '<span>返回首頁</span></a>' +
        '<div class="row" style="justify-content:space-between;margin-top:4px">' +
          '<div>' +
            '<h1>活動</h1>' +
            '<p class="muted wrap" style="margin-top:4px">各單位辦理的講座、工作坊與博雅認證活動' + (lp ? ('・博雅已填 ' + lp.done + '／' + lp.need + ' 堂') : '') + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="chips" style="margin-top:16px">' + chipsHtml + '</div>' +
        groupsHtml +
        pastSectionHtml +
      '</main>'
    );
  }

  function resolveActivityForStudent(stu, actId) {
    var rec = LX.activitiesFor(stu.id).filter(function (o) { return o.id === actId; })[0];
    if (rec) return rec;
    var raw = LX.activity(actId);
    if (!raw) return null;
    var savedArr = (LX.db && LX.db.saved && LX.db.saved[stu.id]) || [];
    return Object.assign({}, raw, {
      state: LX.activityState(raw),
      why: '',
      relevant: false,
      saved: savedArr.indexOf(raw.id) >= 0
    });
  }

  function renderActivityDetail(stu, actId) {
    var a = resolveActivityForStudent(stu, actId);
    if (!a) {
      document.title = '找不到這場活動｜勵學基金';
      return (
        '<main class="page">' +
          '<a class="crumb" href="#/activities" data-nav="back">' + ICONS.back + '<span>返回活動列表</span></a>' +
          '<div class="card" style="text-align:center;padding:32px 20px;margin-top:8px">' +
            '<h1>找不到這場活動</h1>' +
            '<p class="muted" style="margin-top:8px">這場活動可能已取消或連結不正確。</p>' +
            '<div class="row" style="justify-content:center;margin-top:20px">' +
              '<a class="btn primary" href="#/activities">返回活動列表</a>' +
              '<a class="btn" href="#/">返回首頁</a>' +
            '</div>' +
          '</div>' +
        '</main>'
      );
    }

    document.title = a.title + '｜勵學基金';
    var retInfo = activityReturnMap['#/activity/' + a.id];
    var backHref = (retInfo && retInfo.hash && !mqDesk.matches) ? retInfo.hash : '#/activities';
    var backLabel = (retInfo && retInfo.label && !mqDesk.matches) ? retInfo.label : '返回活動列表';
    var tone = activityFacetTone(a.facet);
    var statusLabel = a.state === 'upcoming' ? '開放報名中'
      : a.state === 'closed' ? '已截止報名'
      : a.state === 'ongoing' ? '活動進行中'
      : '已結束';
    var statusTone = a.state === 'upcoming' ? 'ok'
      : a.state === 'ongoing' ? 'info'
      : 'neutral';

    var whyCardHtml = a.why
      ? '<div class="callout ' + (a.relevant ? '' : 'info') + ' wrap" style="margin-top:16px;' +
          (a.relevant ? 'background:var(--brand-soft);border-color:color-mix(in srgb, var(--brand) 30%, transparent);color:var(--brand-ink);font-weight:500' : '') + '">' +
          '<strong>推薦理由：</strong>' + LX.esc(a.why) +
        '</div>'
      : '';

    var infoRows = [
      ['主辦單位', a.unit || '—'],
      ['輔導面向', a.facet + (a.level ? ('（' + a.level + '）') : '')],
      ['活動時間', activityTimeRange(a, true)],
      ['活動地點', a.place || '依主辦單位通知'],
      ['名額上限', a.quota ? (a.quota + ' 人') : '依主辦單位公告'],
      ['報名截止', activityDeadlineText(a)],
      ['可認列內容', a.reward || '依主辦單位公告']
    ];
    if (a.level) {
      infoRows.splice(2, 0, ['博雅等級', a.level]);
    }

    var canRegister = a.state === 'upcoming' && /^https:\/\//.test(String(a.regUrl || ''));
    var regDisabledReason = a.state === 'closed'
      ? '這場活動的報名期限已截止（' + (a.regDeadline ? LX.fmtDate(a.regDeadline, true) : '已截止') + '），無法再線上報名。'
      : a.state === 'ongoing'
        ? '活動進行中，已停止線上報名。'
        : a.state === 'past'
          ? '這場活動已經結束。'
          : '目前尚未提供線上報名網址。';

    var regBtnHtml = canRegister
      ? '<a class="btn primary block" href="' + LX.esc(a.regUrl) + '" target="_blank" rel="noopener" style="min-height:44px">' +
          '<span>前往報名</span>' + ICONS.ext +
        '</a>'
      : '<button type="button" class="btn primary block" disabled style="min-height:44px">' +
          LX.esc(a.state === 'past' ? '活動已結束' : (a.state === 'ongoing' ? '活動進行中' : '已截止報名')) +
        '</button>' +
        '<p class="faint wrap" style="margin-top:8px">' + LX.esc(regDisabledReason) + '</p>';

    var canShare = typeof navigator.share === 'function';
    var shareLabel = canShare ? '分享' : '複製連結';
    var shareIcon = canShare ? ICONS.share : ICONS.copy;

    var descHtml = a.desc
      ? '<section class="section">' +
          '<div class="section-head"><h2>活動說明</h2></div>' +
          '<div class="card">' + formatNoticeBody(a.desc) + '</div>' +
        '</section>'
      : '';

    var infoHtml =
        '<section class="section">' +
          '<div class="card">' +
            infoRows.map(function (r, idx) {
              return (
                '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:10px 0;' + (idx > 0 ? 'border-top:1px solid var(--line);' : '') + '">' +
                  '<span class="faint" style="flex:none;width:78px">' + LX.esc(r[0]) + '</span>' +
                  '<span class="wrap num" style="flex:1;min-width:0;text-align:' + (mqDesk.matches ? 'left' : 'right') + ';font-weight:500">' + LX.esc(r[1]) + '</span>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</section>';
    var regHtml =
        '<section class="section">' +
          '<div class="card">' +
            regBtnHtml +
            '<div class="row" style="margin-top:12px;gap:8px">' +
              '<button type="button" class="btn" data-act="toggle-save-activity" data-activity-id="' + LX.esc(a.id) + '" aria-pressed="' + (a.saved ? 'true' : 'false') + '" style="flex:1 1 auto;min-height:44px;' + (a.saved ? 'background:var(--brand-soft);border-color:var(--brand);color:var(--brand-ink)' : '') + '">' +
                (a.saved ? ICONS.bookmarkFill : ICONS.bookmark) +
                '<span>' + (a.saved ? '已收藏' : '收藏') + '</span>' +
              '</button>' +
              '<button type="button" class="btn" data-act="download-ics" data-activity-id="' + LX.esc(a.id) + '" style="flex:1 1 auto;min-height:44px">' +
                ICONS.calendar +
                '<span>加入行事曆</span>' +
              '</button>' +
              '<button type="button" class="btn" data-act="share-activity" data-activity-id="' + LX.esc(a.id) + '" style="flex:1 1 auto;min-height:44px">' +
                shareIcon +
                '<span>' + LX.esc(shareLabel) + '</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</section>';
    var footHtml =
        '<p class="faint wrap" style="margin-top:24px;padding:12px 14px;border-radius:var(--r-sm);background:var(--raised);border:1px solid var(--line)">' +
          '報名與點名由主辦單位辦理；完成後的勵學金由主辦單位核定匯入，可在「<a href="#/money">勵學金</a>」頁查看。' +
        '</p>';

    return (
      '<main class="page">' +
        '<a class="crumb" href="' + LX.esc(backHref) + '" data-nav="back">' + ICONS.back + '<span>' + LX.esc(backLabel) + '</span></a>' +
        '<div class="row" style="margin-top:6px;gap:6px">' +
          '<span class="tag ' + LX.esc(tone) + '">' + LX.esc(a.facet) + '</span>' +
          (a.level ? '<span class="badge ok">' + LX.esc(a.level) + '</span>' : '') +
          '<span class="badge ' + LX.esc(statusTone) + '">' + LX.esc(statusLabel) + '</span>' +
        '</div>' +
        '<h1 class="wrap" style="margin-top:10px">' + LX.esc(a.title) + '</h1>' +
        (mqDesk.matches
          ? '<div class="cols work"><div class="col-main">' + whyCardHtml + infoHtml + descHtml + '</div><aside class="col-side sticky" aria-label="報名與收藏">' + regHtml + footHtml + '</aside></div>'
          : whyCardHtml + infoHtml + regHtml + descHtml + footHtml) +
      '</main>'
    );
  }

  function downloadActivityIcs(act) {
    if (!act) return;
    var ics = LX.icsFor(act.id);
    if (!ics) { showToast('無法產生行事曆檔案'); return; }
    try {
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      var safeName = String(act.title || 'activity').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
      a.download = safeName + '.ics';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('已下載行事曆檔案');
    } catch (e) {
      showToast('無法下載行事曆檔案');
    }
  }

  function copyTextWithFallback(text, okMsg) {
    var fallback = function () {
      var okExec = false;
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        okExec = !!(document.execCommand && document.execCommand('copy'));
        document.body.removeChild(ta);
      } catch (e) { okExec = false; }
      showToast(okExec ? okMsg : '無法自動複製，請手動複製網址列');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(text).then(function () {
          showToast(okMsg);
        }, fallback);
      } catch (e) {
        fallback();
      }
    } else {
      fallback();
    }
  }

  /* ---------- 說明頁 #/help ---------- */
  function renderHelp(stu) {
    document.title = '說明｜勵學基金';
    var resHtml = (LX.RESOURCES || []).map(function (r) {
      return (
        '<li>' +
          '<a class="list-row" href="' + LX.esc(r.url) + '" target="_blank" rel="noopener">' +
            '<div class="main">' +
              '<div class="title">' + LX.esc(r.title) + '</div>' +
              '<div class="meta">' + LX.esc(r.desc || '') + '</div>' +
            '</div>' +
            '<span class="chev">' + ICONS.ext + '</span>' +
          '</a>' +
        '</li>'
      );
    }).join('');

    var faqHtml = (LX.FAQ || []).map(function (qa) {
      return (
        '<details class="card" style="padding:0">' +
          '<summary class="wrap" style="padding:14px 16px;min-height:48px;cursor:pointer;font-weight:600;line-height:1.45">' +
            LX.esc(qa[0]) +
          '</summary>' +
          '<div class="muted wrap" style="padding:12px 16px 14px;border-top:1px solid var(--line)">' +
            LX.esc(qa[1]) +
          '</div>' +
        '</details>'
      );
    }).join('');

    var linkSec =
        '<section class="section">' +
          '<div class="section-head"><h2>常用連結</h2></div>' +
          '<ul class="list">' + resHtml + '</ul>' +
        '</section>';
    var faqSec =
        '<section class="section">' +
          '<div class="section-head"><h2>常見問題</h2></div>' +
          '<div class="stack">' + faqHtml + '</div>' +
        '</section>';
    var restSec =
        '<section class="section">' +
          '<div class="section-head"><h2>聯絡</h2></div>' +
          '<div class="card">' +
            '<p class="wrap">學務處 3 樓 勵學基金辦公室，聯絡方式請見<a href="https://src.thu.edu.tw/" target="_blank" rel="noopener">勵學基金官網</a>。</p>' +
          '</div>' +
        '</section>' +
        '<section class="section">' +
          '<div class="section-head"><h2>資料來源</h2></div>' +
          '<div class="card">' +
            '<p class="wrap">以下資料由<strong>' + LX.esc((LX.SIS && LX.SIS.name) || '東海學生資訊網') + '</strong>直接提供，本平台不會要你重填這些資料；資料若有誤，請到學生資訊網更正。</p>' +
            '<ul style="margin:10px 0 0;padding-left:20px;color:var(--ink-2)">' +
              ((LX.SIS && LX.SIS.fields) || []).map(function (sf) {
                return '<li class="wrap" style="margin-top:4px">' + LX.esc(sf) + '</li>';
              }).join('') +
            '</ul>' +
          '</div>' +
        '</section>';

    return (
      '<main class="page">' +
        '<a class="crumb" href="#/" data-nav="back">' + ICONS.back + '<span>返回首頁</span></a>' +
        '<h1 style="margin-top:4px">說明</h1>' +
        '<p class="muted" style="margin-top:4px">常用平台連結、常見問題、聯絡資訊與資料來源</p>' +
        '<section class="section" style="margin-top:18px">' +
          '<div class="card">' +
            '<div class="row" style="justify-content:space-between;gap:12px">' +
              '<div class="grow">' +
                '<div style="font-weight:600">新手快速導覽</div>' +
                '<div class="faint wrap" style="margin-top:2px">三步驟認識首頁下一步卡、項目填寫送出與請老師簽名。</div>' +
              '</div>' +
              '<button type="button" class="btn small" data-act="replay-tour">再看一次導覽</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
        (mqDesk.matches
          ? '<div class="cols"><div class="col-main">' + faqSec + '</div><aside class="col-side" aria-label="連結與聯絡">' + linkSec + restSec + '</aside></div>'
          : linkSec + faqSec + restSec) +
      '</main>'
    );
  }

  /* ---------- 項目頁 #/item/:id ---------- */
  function renderStatusCallout(item) {
    var staleHtml = (LX.editable(item) && item.def && item.def.sup && LX.signStatus(item) === 'stale')
      ? '<div class="callout warn wrap" style="margin-top:12px">簽名後內容有修改，先前的老師簽名已失效，送出前請重新請老師簽名。</div>'
      : '';
    if (LX.editable(item) && !LX.isOpen(item)) {
      return (
        '<div class="callout info wrap" style="margin-top:16px">' +
          LX.esc(LX.fmtDateTime(item.def.opens)) + ' 起開放繳交。目前可先瀏覽說明與欄位，開放後即可送出。' +
        '</div>' + staleHtml
      );
    }
    if (item.state === 'returned') {
      var ret = lastReturn(item);
      var who = ret ? (ret.who + ' 退回' + (ret.at ? '・' + ret.at : '')) : '退回修改';
      return (
        '<div class="callout danger" style="margin-top:16px">' +
          '<div class="who wrap">' + LX.esc(who) + '</div>' +
          '<div class="quote wrap">' + LX.esc(ret && ret.text ? ret.text : '請修改後重新送出。') + '</div>' +
        '</div>' + staleHtml
      );
    }
    if (item.state === 'submitted') {
      return (
        '<div class="callout info" style="margin-top:16px">' +
          '<div>已送出，勵學基金辦公室審核中。</div>' +
          '<div style="margin-top:10px"><button type="button" class="btn small" data-act="withdraw">撤回修改</button></div>' +
        '</div>'
      );
    }
    if (item.state === 'approved') {
      return (
        '<div class="callout ok" style="margin-top:16px">' +
          '已通過' + (item.reviewedAt ? '・' + LX.esc(LX.fmtDateTime(item.reviewedAt)) : '') +
        '</div>'
      );
    }
    return staleHtml;
  }

  function renderSelectField(f, val, canEdit, numPrefix) {
    var reqMark = f.required ? '<span class="req">*</span>' : '';
    var helpHtml = f.help ? '<p class="help wrap">' + LX.esc(f.help) + '</p>' : '';
    var titleText = (numPrefix ? (numPrefix + '. ') : '') + f.label;
    if (!canEdit) {
      return '<div class="field"><span class="label">' + LX.esc(titleText) + '</span><div class="readonly-value">' + LX.esc(val || '（未選擇）') + '</div></div>';
    }
    var opts = '<option value="">請選擇</option>' + (f.options || []).map(function (o) {
      return '<option value="' + LX.esc(o) + '"' + (val === o ? ' selected' : '') + '>' + LX.esc(o) + '</option>';
    }).join('');
    return (
      '<div class="field" data-field="' + LX.esc(f.key) + '">' +
        '<label class="label" for="f-' + LX.esc(f.key) + '">' + LX.esc(titleText) + reqMark + '</label>' +
        helpHtml +
        '<select class="select" id="f-' + LX.esc(f.key) + '" name="' + LX.esc(f.key) + '">' + opts + '</select>' +
        '<div class="lx-field-err" data-err-for="' + LX.esc(f.key) + '"></div>' +
      '</div>'
    );
  }

  function renderRowCellInput(fKey, idx, c, curVal, maxDay) {
    var cellId = 'fr-' + fKey + '-' + idx + '-' + c.key;
    var val = String(curVal || '');
    var ctrl = '';
    if (c.key === 'date') {
      ctrl = '<input class="input" id="' + LX.esc(cellId) + '" type="date" max="' + LX.esc(maxDay) + '" value="' + LX.esc(val) + '" data-row-key="' + LX.esc(fKey) + '" data-row-col="' + LX.esc(c.key) + '">';
    } else if (c.key === 'level') {
      var lvOpts = ['L0', 'L1', 'L2'];
      if (val && lvOpts.indexOf(val) < 0) lvOpts.unshift(val);
      ctrl =
        '<select class="select" id="' + LX.esc(cellId) + '" data-row-key="' + LX.esc(fKey) + '" data-row-col="' + LX.esc(c.key) + '">' +
          '<option value="">請選擇</option>' +
          lvOpts.map(function (lv) {
            return '<option value="' + LX.esc(lv) + '"' + (val === lv ? ' selected' : '') + '>' + LX.esc(lv) + '</option>';
          }).join('') +
        '</select>';
    } else if (c.key === 'name') {
      ctrl = '<input class="input" id="' + LX.esc(cellId) + '" type="text" value="' + LX.esc(val) + '" data-row-key="' + LX.esc(fKey) + '" data-row-col="' + LX.esc(c.key) + '">';
    } else {
      ctrl = '<textarea class="textarea" id="' + LX.esc(cellId) + '" rows="2" style="min-height:72px" data-row-key="' + LX.esc(fKey) + '" data-row-col="' + LX.esc(c.key) + '">' + LX.esc(val) + '</textarea>';
    }
    return (
      '<div style="min-width:0">' +
        '<label class="label" for="' + LX.esc(cellId) + '" style="display:block;font-weight:600;font-size:13px;margin-bottom:4px">' + LX.esc(c.label) + '</label>' +
        ctrl +
      '</div>'
    );
  }

  function renderFormContent(item, canEdit) {
    var fields = LX.FORMS[item.def.form] || [];
    var data = item.data || {};
    var todayIso = LX.isoDay(LX.NOW);

    var topNotesHtml = '';
    if (item.def.hint || item.def.url) {
      topNotesHtml +=
        '<div class="callout info" style="margin-top:16px">' +
          (item.def.hint ? '<div class="wrap">' + LX.esc(item.def.hint) + '</div>' : '') +
          (item.def.url
            ? '<div style="margin-top:' + (item.def.hint ? '10px' : '0') + '">' +
                '<a class="btn small" href="' + LX.esc(item.def.url) + '" target="_blank" rel="noopener">' +
                  '<span>' + LX.esc(extUrlLabel(item.def.url)) + '</span>' + ICONS.ext +
                '</a>' +
              '</div>'
            : '') +
        '</div>';
    }
    if (item.def.after) {
      var prevItem = LX.item(item.planId + '-' + item.def.after);
      var prevDate = prevItem && prevItem.data && prevItem.data.testDate;
      if (prevDate) {
        topNotesHtml +=
          '<div class="callout warn wrap" style="margin-top:12px">' +
            '期初測驗日期：' + LX.esc(LX.fmtDate(prevDate)) + '。期末要重新施測，日期需晚於 ' + LX.esc(shortMD(prevDate)) + '。' +
          '</div>';
      }
    }

    var bodyParts = [];
    if (item.def.form === 'commonPre') {
      var qNum = 0;
      var selectCards = [];
      fields.forEach(function (f) {
        if (f.type === 'note') {
          bodyParts.push('<div class="field"><div class="callout info wrap">' + LX.esc(f.text) + '</div></div>');
        } else if (f.type === 'select') {
          qNum++;
          selectCards.push('<div class="rowgroup" style="margin:0">' + renderSelectField(f, data[f.key], canEdit, qNum) + '</div>');
        }
      });
      var preGrid = mqWide.matches
        ? 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px'
        : 'display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:16px';
      bodyParts.push('<div style="' + preGrid + '">' + selectCards.join('') + '</div>');
    } else {
      bodyParts = fields.map(function (f) {
        var val = data[f.key];
        var reqMark = f.required ? '<span class="req">*</span>' : '';
        var helpHtml = f.help ? '<p class="help wrap">' + LX.esc(f.help) + '</p>' : '';

        if (f.type === 'note') {
          return '<div class="field"><div class="callout info wrap">' + LX.esc(f.text) + '</div></div>';
        }
        if (f.type === 'text') {
          if (!canEdit) {
            return '<div class="field"><span class="label">' + LX.esc(f.label) + '</span><div class="readonly-value">' + LX.esc(val || '（未填寫）') + '</div></div>';
          }
          return (
            '<div class="field" data-field="' + LX.esc(f.key) + '">' +
              '<label class="label" for="f-' + LX.esc(f.key) + '">' + LX.esc(f.label) + reqMark + '</label>' +
              helpHtml +
              '<input class="input" id="f-' + LX.esc(f.key) + '" name="' + LX.esc(f.key) + '" type="text" value="' + LX.esc(val || '') + '">' +
              '<div class="lx-field-err" data-err-for="' + LX.esc(f.key) + '"></div>' +
            '</div>'
          );
        }
        if (f.type === 'date') {
          if (!canEdit) {
            return '<div class="field"><span class="label">' + LX.esc(f.label) + '</span><div class="readonly-value">' + LX.esc(val ? LX.fmtDate(val) : '（未填寫）') + '</div></div>';
          }
          return (
            '<div class="field" data-field="' + LX.esc(f.key) + '">' +
              '<label class="label" for="f-' + LX.esc(f.key) + '">' + LX.esc(f.label) + reqMark + '</label>' +
              helpHtml +
              '<input class="input" id="f-' + LX.esc(f.key) + '" name="' + LX.esc(f.key) + '" type="date" max="' + LX.esc(todayIso) + '" value="' + LX.esc(val || '') + '">' +
              '<div class="lx-field-err" data-err-for="' + LX.esc(f.key) + '"></div>' +
            '</div>'
          );
        }
        if (f.type === 'textarea') {
          if (!canEdit) {
            return '<div class="field"><span class="label">' + LX.esc(f.label) + '</span><div class="readonly-value">' + LX.esc(val || '（未填寫）') + '</div></div>';
          }
          var cnt = LX.countChars(val || '');
          var cCls = f.min ? (cnt < f.min ? ' short' : ' okc') : '';
          var cTxt = f.min ? (cnt + '／' + f.min + ' 字') : ('已寫 ' + cnt + ' 字');
          return (
            '<div class="field" data-field="' + LX.esc(f.key) + '">' +
              '<label class="label" for="f-' + LX.esc(f.key) + '">' + LX.esc(f.label) + reqMark + '</label>' +
              helpHtml +
              '<textarea class="textarea" id="f-' + LX.esc(f.key) + '" name="' + LX.esc(f.key) + '" data-min="' + (f.min || 0) + '">' + LX.esc(val || '') + '</textarea>' +
              '<div class="counter' + cCls + '" data-counter="' + LX.esc(f.key) + '">' + LX.esc(cTxt) + '</div>' +
              '<div class="lx-field-err" data-err-for="' + LX.esc(f.key) + '"></div>' +
            '</div>'
          );
        }
        if (f.type === 'select') {
          return renderSelectField(f, val, canEdit, 0);
        }
        if (f.type === 'multi') {
          var arr = Array.isArray(val) ? val : [];
          if (!canEdit) {
            return '<div class="field"><span class="label">' + LX.esc(f.label) + '</span><div class="readonly-value">' + LX.esc(arr.length ? arr.join('、') : '（未選擇）') + '</div></div>';
          }
          var chips = (f.options || []).map(function (o) {
            var on = arr.indexOf(o) >= 0;
            return '<button type="button" class="chipbtn" data-act="toggle-multi" data-key="' + LX.esc(f.key) + '" data-val="' + LX.esc(o) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + LX.esc(o) + '</button>';
          }).join('');
          return (
            '<div class="field" data-field="' + LX.esc(f.key) + '" data-multi="' + LX.esc(f.key) + '">' +
              '<span class="label">' + LX.esc(f.label) + reqMark + '</span>' +
              helpHtml +
              '<div class="chips">' + chips + '</div>' +
              '<div class="lx-field-err" data-err-for="' + LX.esc(f.key) + '"></div>' +
            '</div>'
          );
        }
        if (f.type === 'rows') {
          var rows = Array.isArray(val) ? val.slice() : [];
          var isActs = f.key === 'acts';
          var unitWord = isActs ? '堂' : '項';
          var filledCount = rows.filter(function (r) {
            return f.cols.every(function (c) { return String((r && r[c.key]) || '').trim(); });
          }).length;
          if (canEdit) {
            var minR = f.min || 1;
            while (rows.length < minR) rows.push({});
          }
          if (!canEdit) {
            if (!rows.length) {
              return '<div class="field"><span class="label">' + LX.esc(f.label) + '</span><div class="readonly-value">（未填寫）</div></div>';
            }
            if (isActs && mqDesk.matches) {
              return '<div class="field"><span class="label">' + LX.esc(f.label) + '</span><div class="table-wrap" style="margin-top:6px"><table class="table"><thead><tr><th scope="col">#</th>' +
                f.cols.map(function (c) { return '<th scope="col">' + LX.esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
                rows.map(function (r, idx) {
                  return '<tr><td class="num">' + (idx + 1) + '</td>' + f.cols.map(function (c) {
                    var v = (r && r[c.key]) || '';
                    return '<td class="' + (c.key === 'name' ? 'wrap' : 'nowrap') + '">' + LX.esc(v && c.key === 'date' ? LX.fmtDate(v) : (v || '（未填寫）')) + '</td>';
                  }).join('') + '</tr>';
                }).join('') + '</tbody></table></div></div>';
            }
            return (
              '<div class="field">' +
                '<span class="label">' + LX.esc(f.label) + '</span>' +
                rows.map(function (r, idx) {
                  return (
                    '<div class="rowgroup">' +
                      '<div class="rowhead"><span>第 ' + (idx + 1) + ' ' + unitWord + '</span></div>' +
                      f.cols.map(function (c) {
                        var rv = (r && r[c.key]) || '';
                        var disp = rv && c.key === 'date' ? LX.fmtDate(rv) : (rv || '（未填寫）');
                        return '<div class="field" style="margin-top:8px"><span class="faint">' + LX.esc(c.label) + '</span><div class="readonly-value" style="margin-top:4px">' + LX.esc(disp) + '</div></div>';
                      }).join('') +
                    '</div>'
                  );
                }).join('') +
              '</div>'
            );
          }
          var actSubGrid = mqNarrow.matches
            ? 'display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:8px'
            : 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,140px);gap:10px;margin-top:8px';
          return (
            '<div class="field" data-field="' + LX.esc(f.key) + '" data-rows="' + LX.esc(f.key) + '">' +
              '<div class="row" style="justify-content:space-between;margin-bottom:6px">' +
                '<span class="label" style="margin-bottom:0">' + LX.esc(f.label) + reqMark + '</span>' +
                (f.min ? '<span class="faint num" data-rows-count="' + LX.esc(f.key) + '">已完成 ' + filledCount + '／' + f.min + ' ' + unitWord + '</span>' : '') +
              '</div>' +
              helpHtml +
              '<div data-rows-list="' + LX.esc(f.key) + '">' +
                rows.map(function (r, idx) {
                  var colsHtml = '';
                  if (isActs && mqDesk.matches) {   // 電腦版一堂一列，像填試算表；欄名只在第一列顯示
                    return (
                      '<div class="rowgroup rowline" data-row-idx="' + idx + '">' +
                        '<span class="faint num rl-no">' + (idx + 1) + '</span>' +
                        f.cols.slice(0, 3).map(function (c) { return renderRowCellInput(f.key, idx, c, r && r[c.key], todayIso); }).join('') +
                        '<button type="button" class="iconbtn" data-act="del-row" data-key="' + LX.esc(f.key) + '" data-idx="' + idx + '" aria-label="刪除第 ' + (idx + 1) + ' ' + unitWord + '">' + ICONS.trash + '</button>' +
                      '</div>'
                    );
                  }
                  if (isActs) {
                    var cName = f.cols[0];
                    var cDate = f.cols[1];
                    var cLevel = f.cols[2];
                    colsHtml =
                      '<div style="margin-top:6px">' + renderRowCellInput(f.key, idx, cName, r && r[cName.key], todayIso) + '</div>' +
                      '<div style="' + actSubGrid + '">' +
                        renderRowCellInput(f.key, idx, cDate, r && r[cDate.key], todayIso) +
                        renderRowCellInput(f.key, idx, cLevel, r && r[cLevel.key], todayIso) +
                      '</div>';
                  } else {
                    colsHtml = f.cols.map(function (c) {
                      return '<div style="margin-top:8px">' + renderRowCellInput(f.key, idx, c, r && r[c.key], todayIso) + '</div>';
                    }).join('');
                  }
                  return (
                    '<div class="rowgroup" data-row-idx="' + idx + '">' +
                      '<div class="rowhead">' +
                        '<span>第 ' + (idx + 1) + ' ' + unitWord + '</span>' +
                        '<button type="button" class="iconbtn" data-act="del-row" data-key="' + LX.esc(f.key) + '" data-idx="' + idx + '" aria-label="刪除第 ' + (idx + 1) + ' ' + unitWord + '">' + ICONS.trash + '</button>' +
                      '</div>' +
                      colsHtml +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
              '<div class="lx-field-err" data-err-for="' + LX.esc(f.key) + '"></div>' +
              '<button type="button" class="btn small" style="margin-top:10px" data-act="add-row" data-key="' + LX.esc(f.key) + '">新增一' + unitWord + '</button>' +
            '</div>'
          );
        }
        if (f.type === 'files') {
          var isSis = !!f.sis;
          var sisName = (LX.SIS && LX.SIS.name) || '東海學生資訊網';
          var slotErrHtml = (uploadErrItemId === item.id && uploadErrMsg)
            ? '<div class="callout danger wrap" role="alert" style="margin-bottom:10px">' + LX.esc(uploadErrMsg) + '</div>'
            : '';
          var sisAllBtnHtml = (isSis && canEdit)
            ? '<div style="margin-bottom:10px">' +
                '<button type="button" class="btn small" data-act="sis-fetch-all" data-field-key="' + LX.esc(f.key) + '" style="border-color:var(--brand);color:var(--brand-ink);background:var(--brand-soft)">全部從學生資訊網帶入</button>' +
              '</div>'
            : '';
          var fileRows = (f.list || []).map(function (slotName, sIdx) {
            var match = (item.files || []).filter(function (x) { return x.slot === slotName; })[0];
            var fi = match ? fileIconInfo(match.name, match.type) : { text: 'PDF', cls: 'ficon' };
            var fromSis = !!(match && match.source === sisName);
            var sisBadgeHtml = fromSis
              ? '<span class="badge neutral" title="官方資料，承辦不需另外核對">學生資訊網</span>'
              : '';
            var sisNoteHtml = fromSis
              ? '<div class="faint wrap" style="margin-top:2px">官方資料，承辦不需另外核對</div>'
              : '';
            var rowStyle = isSis ? 'flex-wrap:wrap;row-gap:10px' : '';
            var actionsHtml = '';
            if (canEdit) {
              if (isSis) {
                actionsHtml =
                  '<div class="row" style="gap:6px;flex:0 1 auto;margin-left:auto">' +
                    '<button type="button" class="btn small" data-act="sis-fetch" data-slot-name="' + LX.esc(slotName) + '" data-slot-idx="' + sIdx + '">從學生資訊網帶入</button>' +
                    '<button type="button" class="btn small" data-act="pick-slot-file" data-slot-idx="' + sIdx + '">' + (match ? '更換檔案' : '自行上傳') + '</button>' +
                    (match ? '<button type="button" class="iconbtn" data-act="del-file" data-file="' + LX.esc(match.id) + '" aria-label="移除 ' + LX.esc(slotName) + '">' + ICONS.trash + '</button>' : '') +
                  '</div>' +
                  '<input type="file" class="sr-only" data-slot-input="' + sIdx + '" data-slot-name="' + LX.esc(slotName) + '" accept=".pdf,.jpg,.jpeg,.png,.heic,.docx,.pptx">';
              } else {
                actionsHtml =
                  '<div style="display:flex;align-items:center;gap:4px;flex:none">' +
                    '<button type="button" class="btn small" data-act="pick-slot-file" data-slot-idx="' + sIdx + '">' + (match ? '更換' : '選擇檔案') + '</button>' +
                    (match ? '<button type="button" class="iconbtn" data-act="del-file" data-file="' + LX.esc(match.id) + '" aria-label="移除 ' + LX.esc(slotName) + '">' + ICONS.trash + '</button>' : '') +
                  '</div>' +
                  '<input type="file" class="sr-only" data-slot-input="' + sIdx + '" data-slot-name="' + LX.esc(slotName) + '" accept=".pdf,.jpg,.jpeg,.png,.heic,.docx,.pptx">';
              }
            }
            return (
              '<div class="file" style="' + rowStyle + '" data-slot-row="' + sIdx + '" data-slot-name="' + LX.esc(slotName) + '">' +
                '<div class="' + fi.cls + '">' + fi.text + '</div>' +
                '<div class="grow" style="' + (isSis ? 'min-width:160px' : '') + '">' +
                  '<div class="row" style="gap:6px">' +
                    '<span class="fname">' + LX.esc(slotName) + '</span>' +
                    sisBadgeHtml +
                  '</div>' +
                  '<div class="faint wrap">' + (match ? (LX.esc(match.name) + '・' + LX.esc(fmtSize(match.size))) : '尚未上傳') + '</div>' +
                  sisNoteHtml +
                  '<div class="lx-field-err" data-err-slot="' + sIdx + '"></div>' +
                '</div>' +
                actionsHtml +
              '</div>'
            );
          }).join('');
          return (
            '<div class="field" data-field="' + LX.esc(f.key) + '">' +
              '<span class="label">' + LX.esc(f.label) + reqMark + '</span>' +
              helpHtml +
              sisAllBtnHtml +
              slotErrHtml +
              fileRows +
            '</div>'
          );
        }
        if (f.type === 'agree') {
          if (!canEdit) {
            return '<div class="field"><div class="readonly-value">' + (val ? '已勾選：' : '未勾選：') + LX.esc(f.label) + '</div></div>';
          }
          return (
            '<div class="field" data-field="' + LX.esc(f.key) + '">' +
              '<label class="check">' +
                '<input type="checkbox" name="' + LX.esc(f.key) + '"' + (val ? ' checked' : '') + '>' +
                '<span class="wrap">' + LX.esc(f.label) + '</span>' +
              '</label>' +
              '<div class="lx-field-err" data-err-for="' + LX.esc(f.key) + '"></div>' +
            '</div>'
          );
        }
        return '';
      });
    }

    return topNotesHtml + '<form class="card" id="lx-form" novalidate style="margin-top:16px">' + bodyParts.join('') + '</form>';
  }

  /* ---------- 學習紀錄清單與篩選 ---------- */
  function ensureLogViewState(itemId) {
    if (logViewState.itemId !== itemId) {
      logViewState = { itemId: itemId, query: '', onlyFlagged: false, month: '', desc: false };
    }
  }
  function getFilteredLogEntries(item, st) {
    var list = (item.log || []).slice().sort(function (a, b) {
      var cmp = (a.date + (a.start || '')).localeCompare(b.date + (b.start || ''));
      return logViewState.desc ? -cmp : cmp;
    });
    if (logViewState.onlyFlagged) {
      list = list.filter(function (e) { return (st.rows[e.id] || []).length > 0; });
    }
    if (logViewState.month) {
      list = list.filter(function (e) { return String(e.date || '').slice(0, 7) === logViewState.month; });
    }
    var q = String(logViewState.query || '').trim().toLowerCase();
    if (q) {
      list = list.filter(function (e) {
        var hay = (String(e.date || '') + ' ' + LX.fmtDate(e.date) + ' ' + String(e.text || '')).toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }
    return list;
  }
  function renderLogEntriesHtml(item, st, canEdit) {
    var R = LX.PLAN_TYPES[item.plan.type].log;
    var allCount = (item.log || []).length;
    if (!allCount) {
      return '<div class="card" style="margin-top:12px"><div class="empty">目前還沒有學習紀錄</div></div>';
    }
    var filtered = getFilteredLogEntries(item, st);
    if (!filtered.length) {
      return (
        '<div class="card" style="margin-top:12px">' +
          '<div class="empty">' +
            '<div>沒有符合篩選條件的紀錄</div>' +
            '<div style="margin-top:12px"><button type="button" class="btn small" data-act="log-clear-filter">顯示全部紀錄</button></div>' +
          '</div>' +
        '</div>'
      );
    }
    return (
      '<ul class="list" style="margin-top:12px">' +
        filtered.map(function (e) {
          var flags = st.rows[e.id] || [];
          var subWhen = R.mode === 'range'
            ? ((e.start || '') + '–' + (e.end || '') + '（' + LX.hoursOf(e) + 'h）')
            : (LX.hoursOf(e) + ' 小時');
          var actStyle = mqNarrow.matches
            ? 'display:flex;flex-direction:column;flex:none'
            : 'display:flex;flex-direction:row;flex:none';
          return (
            '<li class="entry' + (flags.length ? ' flagged' : '') + '" data-entry-row="' + LX.esc(e.id) + '">' +
              '<div class="when">' +
                '<b>' + LX.esc(LX.fmtDate(e.date)) + '</b>' +
                '<span style="white-space:nowrap">' + LX.esc(subWhen) + '</span>' +
              '</div>' +
              '<div class="text">' +
                '<div>' + LX.esc(e.text) + '</div>' +
                flags.map(function (fl) { return '<span class="flag">' + LX.esc(fl) + '</span>'; }).join('') +
              '</div>' +
              (canEdit
                ? '<div style="' + actStyle + '">' +
                    '<button type="button" class="iconbtn" data-act="edit-log" data-entry="' + LX.esc(e.id) + '" aria-label="編輯 ' + LX.esc(LX.fmtDate(e.date)) + ' 紀錄">' + ICONS.edit + '</button>' +
                    '<button type="button" class="iconbtn" data-act="del-log" data-entry="' + LX.esc(e.id) + '" aria-label="刪除 ' + LX.esc(LX.fmtDate(e.date)) + ' 紀錄">' + ICONS.trash + '</button>' +
                  '</div>'
                : '') +
            '</li>'
          );
        }).join('') +
      '</ul>'
    );
  }
  function updateLogListLive(item) {
    var wrap = document.getElementById('lx-log-list-wrap');
    if (!wrap) return;
    var st = LX.logStats(item.plan.type, item.log, item.def, item.plan.role);
    var canEdit = LX.editable(item);
    wrap.innerHTML = renderLogEntriesHtml(item, st, canEdit);
    var noteEl = document.getElementById('lx-log-count-note');
    if (noteEl) {
      var total = (item.log || []).length;
      var shown = getFilteredLogEntries(item, st).length;
      noteEl.textContent = shown === total ? (mqDesk.matches ? '' : '共 ' + total + ' 筆') : ('顯示 ' + shown + '／' + total + ' 筆');
      var allChip = pageEl.querySelector('[data-act="log-filter-all"]');
      if (allChip) allChip.setAttribute('aria-pressed', !logViewState.onlyFlagged && !logViewState.month && !logViewState.query ? 'true' : 'false');
    }
  }

  function renderLogContent(item, canEdit) {
    ensureLogViewState(item.id);
    var st = LX.logStats(item.plan.type, item.log, item.def, item.plan.role);
    var totalCount = (item.log || []).length;
    var flaggedIds = Object.keys(st.rows);
    var flaggedCount = flaggedIds.length;

    /* 若上次開著「只看需修正」，修正完已歸零則自動切回全部 */
    if (logViewState.onlyFlagged && flaggedCount === 0) {
      logViewState.onlyFlagged = false;
    }

    var monthsHtml = '';
    if (item.plan.type === 'peer') {
      var mKeys = Object.keys(st.months).sort();
      if (mKeys.length) {
        monthsHtml =
          '<div class="faint num" style="margin-top:10px">' +
            mKeys.map(function (m) {
              var info = st.months[m];
              return '<div>' + Number(m.slice(5)) + ' 月 已登錄 ' + info.logged + ' 小時・可認列 ' + info.counted + ' 小時</div>';
            }).join('') +
          '</div>';
      }
    }

    var issuesHtml = st.issues.length
      ? '<div class="callout warn" style="margin-top:12px"><ul style="margin:0;padding-left:18px">' +
          st.issues.map(function (s) { return '<li class="wrap">' + LX.esc(s) + '</li>'; }).join('') +
        '</ul></div>'
      : '';

    /* 收集月份清單供快速篩選 */
    var monthSet = {};
    (item.log || []).forEach(function (e) {
      if (e.date && e.date.length >= 7) monthSet[e.date.slice(0, 7)] = true;
    });
    var monthList = Object.keys(monthSet).sort();
    if (logViewState.month && !monthSet[logViewState.month]) {
      logViewState.month = '';
    }

    var showTools = totalCount >= 4 || flaggedCount > 0 || !!logViewState.query || !!logViewState.month;
    var toolbarHtml = '';
    if (showTools) {
      var shownCount = getFilteredLogEntries(item, st).length;
      var countText = shownCount === totalCount ? ('共 ' + totalCount + ' 筆') : ('顯示 ' + shownCount + '／' + totalCount + ' 筆');
      var monthChips = monthList.length > 1
        ? monthList.map(function (m) {
            var active = logViewState.month === m;
            return '<button type="button" class="chipbtn" data-act="log-filter-month" data-month="' + LX.esc(m) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + Number(m.slice(5)) + ' 月</button>';
          }).join('')
        : '';
      toolbarHtml =
        '<div style="margin-top:16px">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">' +
            '<span class="faint num" id="lx-log-count-note">' + LX.esc(countText) + '</span>' +
            '<button type="button" class="btn ghost small" data-act="log-sort">' + (logViewState.desc ? '由新到舊' : '由舊到新') + '</button>' +
          '</div>' +
          '<label class="sr-only" for="lx-log-search">搜尋學習紀錄</label>' +
          '<input class="input" id="lx-log-search" type="search" placeholder="搜尋日期或內容關鍵字" value="' + LX.esc(logViewState.query) + '">' +
          '<div class="chips" style="margin-top:8px">' +
            '<button type="button" class="chipbtn" data-act="log-filter-all" aria-pressed="' + (!logViewState.onlyFlagged && !logViewState.month && !logViewState.query ? 'true' : 'false') + '">全部（' + totalCount + '）</button>' +
            (flaggedCount > 0
              ? '<button type="button" class="chipbtn" data-act="log-filter-flag" aria-pressed="' + (logViewState.onlyFlagged ? 'true' : 'false') + '">需修正（' + flaggedCount + '）</button>'
              : '') +
            monthChips +
          '</div>' +
        '</div>';
    }

    var addLogTop = canEdit && mqDesk.matches ? '<button type="button" class="btn primary" data-act="add-log">＋ 新增紀錄</button>' : '';
    if (mqDesk.matches) {
      toolbarHtml =
        '<div class="log-tools">' +
          (showTools
            ? '<label class="sr-only" for="lx-log-search">搜尋學習紀錄</label><input class="input" id="lx-log-search" type="search" placeholder="搜尋日期或內容" value="' + LX.esc(logViewState.query) + '">' +
              '<div class="row" style="gap:6px">' +
                '<button type="button" class="chipbtn" data-act="log-filter-all" aria-pressed="' + (!logViewState.onlyFlagged && !logViewState.month && !logViewState.query ? 'true' : 'false') + '">全部（' + totalCount + '）</button>' +
                (flaggedCount > 0 ? '<button type="button" class="chipbtn" data-act="log-filter-flag" aria-pressed="' + (logViewState.onlyFlagged ? 'true' : 'false') + '">需修正（' + flaggedCount + '）</button>' : '') +
                monthChips +
              '</div>' +
              '<button type="button" class="btn ghost small" data-act="log-sort">' + (logViewState.desc ? '由新到舊' : '由舊到新') + '</button>' +
              '<span class="faint num" id="lx-log-count-note">' + (shownCount === totalCount ? '' : LX.esc(countText)) + '</span>'
            : '<h2 style="font-size:17px">學習紀錄</h2>') +
          '<span style="margin-left:auto">' + addLogTop + '</span>' +
        '</div>';
    }

    var appPendingHtml = item.def.appPending
      ? '<div class="callout warn wrap" style="margin-top:16px">申請尚未通過：申請通過後才能開始執行，通過前的時數不予認列。</div>'
      : '';
    var periodNote = '登錄期間：' + LX.fmtDate(item.def.from) + '–' + LX.fmtDate(item.def.to) +
      (item.def.approvedFrom ? '（申請通過日 ' + shortMD(item.def.approvedFrom) + ' 起才認列）' : '');

    return (
      appPendingHtml +
      '<div class="card" style="margin-top:16px">' +
        '<div class="stats">' +
          '<div><div class="faint">可認列</div><div class="stat">' + st.counted + '<small>小時</small></div></div>' +
          '<div><div class="faint">已登錄</div><div class="stat">' + st.logged + '<small>小時</small></div></div>' +
          '<div><div class="faint">紀錄筆數</div><div class="stat">' + totalCount + '<small>筆</small></div></div>' +
        '</div>' +
        '<div style="margin-top:14px">' + renderMeter(item.plan.type, st.counted, item.def) + '</div>' +
        '<div class="faint wrap" style="margin-top:10px">' + LX.esc(periodNote) + '</div>' +
        monthsHtml +
        issuesHtml +
      '</div>' +
      toolbarHtml +
      '<div id="lx-log-list-wrap">' + renderLogEntriesHtml(item, st, canEdit) + '</div>' +
      (canEdit && !mqDesk.matches ? '<button type="button" class="btn block" style="margin-top:12px" data-act="add-log">新增一筆學習紀錄</button>' : '')
    );
  }

  function renderUploadContent(item, canEdit) {
    var files = item.files || [];
    var errHtml = (uploadErrItemId === item.id && uploadErrMsg)
      ? '<div class="callout danger wrap" role="alert" style="margin-top:12px">' + LX.esc(uploadErrMsg) + '</div>'
      : '';
    var filesHtml = !files.length
      ? '<div class="card" style="margin-top:12px"><div class="empty">尚未上傳檔案</div></div>'
      : '<div style="margin-top:12px">' +
          files.map(function (f) {
            var fi = fileIconInfo(f.name, f.type);
            return (
              '<div class="file">' +
                '<div class="' + fi.cls + '">' + fi.text + '</div>' +
                '<div class="grow">' +
                  '<div class="fname">' + LX.esc(f.name) + '</div>' +
                  '<div class="faint">' + LX.esc(fmtSize(f.size)) + '</div>' +
                '</div>' +
                (canEdit
                  ? '<button type="button" class="iconbtn" data-act="del-file" data-file="' + LX.esc(f.id) + '" aria-label="刪除 ' + LX.esc(f.name) + '">' + ICONS.trash + '</button>'
                  : '') +
              '</div>'
            );
          }).join('') +
        '</div>';

    return (
      '<div class="callout info wrap" style="margin-top:16px">' + LX.esc(item.def.hint || '') + '</div>' +
      (canEdit
        ? '<div class="dropzone" id="lx-dropzone" style="margin-top:14px" data-act="open-upload" tabindex="0" role="button">' +
            '<div style="color:var(--ink-2)">' + ICONS.upload + '</div>' +
            '<div style="margin-top:6px;font-weight:600">點這裡選擇檔案，或把檔案拖進來</div>' +
            '<div class="faint" style="margin-top:2px">' + ALLOWED_EXT_LABEL + '，單檔上限 20 MB</div>' +
          '</div>' +
          '<input type="file" id="lx-upload-input" class="sr-only" multiple accept=".pdf,.jpg,.jpeg,.png,.heic,.docx,.pptx">'
        : '') +
      errHtml +
      filesHtml
    );
  }

  /* ---------- 指導老師簽名區塊與內容摘要 ---------- */
  function renderSignDisplay(sign, isStale) {
    if (!sign) return '';
    var opacityStyle = isStale ? 'opacity:.45;' : '';
    var metaLine = [sign.title, sign.method, sign.at ? LX.fmtDateTime(sign.at) : ''].filter(Boolean).join('・');
    return (
      '<div style="' + opacityStyle + '">' +
        (isStale ? '<div class="faint" style="margin-bottom:6px">舊簽名（內容修改後已失效）</div>' : '') +
        '<div style="background:#ffffff;border:1px solid var(--line);border-radius:var(--r-sm);padding:8px 12px;display:inline-flex;align-items:center;justify-content:center;max-width:100%">' +
          '<img src="' + LX.esc(sign.img) + '" alt="指導老師簽名" style="height:80px;max-width:100%;object-fit:contain;display:block">' +
        '</div>' +
        '<div style="margin-top:10px">' +
          '<div style="font-weight:600" class="wrap">' + LX.esc(sign.name) + ' 老師</div>' +
          (metaLine ? '<div class="faint wrap" style="margin-top:2px">' + LX.esc(metaLine) + '</div>' : '') +
        '</div>' +
        (sign.comment
          ? '<div style="margin-top:10px">' +
              '<div class="faint" style="margin-bottom:4px">指導老師評語</div>' +
              '<div class="readonly-value">' + LX.esc(sign.comment) + '</div>' +
            '</div>'
          : '') +
      '</div>'
    );
  }

  function renderSignSectionInner(item, canEdit) {
    if (!item || !item.def || !item.def.sup) return '';
    var ss = LX.signStatus(item);
    if (!canEdit) {
      if (!item.sign) return '';
      return (
        '<section class="section">' +
          '<div class="section-head"><h2>指導老師簽名</h2><span class="badge ok">已簽名</span></div>' +
          '<div class="card">' +
            renderSignDisplay(item.sign, false) +
          '</div>' +
        '</section>'
      );
    }

    var preTargets = getMissingDetail(item, null).filter(function (m) { return m.kind !== 'sign'; });
    var disabledAttr = preTargets.length ? ' disabled' : '';
    var preMissHtml = preTargets.length
      ? '<div class="callout warn" style="margin-top:12px">' +
          '<div style="font-weight:600">請先補齊以下內容，再請老師簽名：</div>' +
          '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">' +
            renderMissingButtons(preTargets) +
          '</div>' +
        '</div>'
      : '';

    var activeReqHtml = '';
    if (ss !== 'valid' && item.signReq && item.signReq.expires && new Date(item.signReq.expires) > new Date()) {
      activeReqHtml =
        '<div class="faint wrap" style="margin-top:10px">已產生簽名連結，等待老師簽名（簽完後此處會自動更新；若重新產生連結，舊連結會立即失效）。</div>';
    }

    var signBtnsHtml =
      '<div class="row" style="margin-top:14px">' +
        '<button type="button" class="btn primary" data-act="open-sign-inperson"' + disabledAttr + '>' +
          ICONS.pen + '<span>當面簽名</span>' +
        '</button>' +
        '<button type="button" class="btn" data-act="open-sign-link"' + disabledAttr + '>' +
          ICONS.link + '<span>傳簽名連結</span>' +
        '</button>' +
      '</div>';

    if (ss === 'valid') {
      return (
        '<section class="section">' +
          '<div class="section-head"><h2>指導老師簽名</h2><span class="badge ok">已簽名</span></div>' +
          '<div class="card">' +
            renderSignDisplay(item.sign, false) +
            '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">' +
              '<button type="button" class="btn danger small" data-act="ask-clear-sign">清除簽名</button>' +
            '</div>' +
          '</div>' +
        '</section>'
      );
    }

    if (ss === 'stale') {
      return (
        '<section class="section">' +
          '<div class="section-head"><h2>指導老師簽名</h2><span class="badge warn">需重新簽名</span></div>' +
          '<div class="card">' +
            '<div class="callout warn wrap">簽名後內容有修改，請老師重新簽名。</div>' +
            '<div style="margin-top:14px">' + renderSignDisplay(item.sign, true) + '</div>' +
            preMissHtml +
            signBtnsHtml +
            activeReqHtml +
          '</div>' +
        '</section>'
      );
    }

    return (
      '<section class="section">' +
        '<div class="section-head"><h2>指導老師簽名</h2><span class="badge neutral">尚未簽名</span></div>' +
        '<div class="card">' +
          '<p class="wrap">送出前請指導老師簽名，老師不需要帳號。' +
            (item.def.signComment ? '本項目須由老師填寫評估與意見（至少 10 字）。' : '') +
          '</p>' +
          preMissHtml +
          signBtnsHtml +
          activeReqHtml +
        '</div>' +
      '</section>'
    );
  }

  function signSectionSig(item, canEdit) {
    if (!item || !item.def || !item.def.sup) return '';
    var ss = LX.signStatus(item);
    var preMiss = canEdit ? LX.missingBeforeSign(item) : [];
    var hasReq = !!(item.signReq && item.signReq.expires && new Date(item.signReq.expires) > new Date());
    var signAt = item.sign ? (item.sign.at || '') : '';
    return [canEdit ? '1' : '0', ss, signAt, hasReq ? '1' : '0', preMiss.join(';')].join('|');
  }

  function updateSignSectionLive(item, dataOverride) {
    var wrap = document.getElementById('lx-sign-section');
    if (!wrap || !item || !item.def || !item.def.sup) return;
    var canEdit = LX.editable(item);
    var probe = buildProbeItem(item, dataOverride);
    var sig = signSectionSig(probe, canEdit);
    var prevSign = lastRenderedSignStatus;
    var nextSign = LX.signStatus(probe);
    lastRenderedSignStatus = nextSign;
    if (prevSign !== nextSign && (prevSign === 'stale' || nextSign === 'stale')) {
      var calloutWrap = document.getElementById('lx-status-callout');
      if (calloutWrap) calloutWrap.innerHTML = renderStatusCallout(probe);
      if (prevSign === 'valid' && nextSign === 'stale') {
        showToast('內容已修改，先前的老師簽名已失效，送出前需重新簽名', null, 4200);
      }
    }
    if (wrap.getAttribute('data-sign-sig') === sig) return;
    wrap.setAttribute('data-sign-sig', sig);
    wrap.innerHTML = renderSignSectionInner(probe, canEdit);
  }

  function renderSignContentSummary(item) {
    var pt = LX.PLAN_TYPES[item.plan.type];
    var stu = item.student;
    var parts = [];

    parts.push(
      '<div class="rowgroup" style="margin:0">' +
        '<div class="row">' +
          '<span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span>' +
          '<strong class="wrap">' + LX.esc(pt.name) + '・' + LX.esc(item.def.title) + '</strong>' +
        '</div>' +
        '<div class="muted wrap" style="margin-top:6px;font-size:14px">學生：' +
          LX.esc(stu.name + '（' + stu.no + '・' + stu.dept + ' ' + stu.year + ' 年級）') +
        '</div>' +
        (item.plan.topic ? '<div class="faint wrap" style="margin-top:4px">主題：' + LX.esc(item.plan.topic) + '</div>' : '') +
      '</div>'
    );

    if (item.def.kind === 'form') {
      var fields = LX.FORMS[item.def.form] || [];
      var data = item.data || {};
      var fieldBlocks = [];
      fields.forEach(function (f) {
        if (f.type === 'note' || f.type === 'agree') return;
        var val = data[f.key];
        if (f.type === 'rows') {
          var rows = Array.isArray(val) ? val : [];
          var filled = rows.filter(function (r) {
            return f.cols.every(function (c) { return String((r && r[c.key]) || '').trim(); });
          });
          var listHtml = filled.map(function (r, idx) {
            return (
              '<div style="padding:8px 10px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface);margin-top:6px">' +
                '<div class="faint" style="margin-bottom:4px">第 ' + (idx + 1) + ' 項</div>' +
                f.cols.map(function (c) {
                  return '<div class="wrap" style="font-size:14px;margin-top:2px"><span class="faint">' + LX.esc(c.label) + '：</span>' + LX.esc(r[c.key] || '') + '</div>';
                }).join('') +
              '</div>'
            );
          }).join('');
          fieldBlocks.push(
            '<div style="margin-top:10px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '（共 ' + filled.length + ' 項）</div>' +
              (listHtml || '<div class="faint">（尚未填寫）</div>') +
            '</div>'
          );
          return;
        }
        if (f.type === 'files') {
          var flist = item.files || [];
          fieldBlocks.push(
            '<div style="margin-top:10px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '</div>' +
              (flist.length
                ? '<ul style="margin:4px 0 0;padding-left:18px;font-size:14px">' +
                    flist.map(function (x) { return '<li class="wrap">' + LX.esc((x.slot ? x.slot + '：' : '') + x.name) + '</li>'; }).join('') +
                  '</ul>'
                : '<div class="faint">（無）</div>') +
            '</div>'
          );
          return;
        }
        if (f.type === 'multi') {
          var arr = Array.isArray(val) ? val : [];
          fieldBlocks.push(
            '<div style="margin-top:10px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '</div>' +
              '<div class="wrap" style="font-size:14px;margin-top:2px">' + LX.esc(arr.length ? arr.join('、') : '（未選擇）') + '</div>' +
            '</div>'
          );
          return;
        }
        var txt = String(val || '').trim();
        if (f.type === 'textarea' && txt.length > 160) {
          var preview = txt.slice(0, 160) + '…';
          fieldBlocks.push(
            '<div style="margin-top:10px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '（' + LX.countChars(txt) + ' 字）</div>' +
              '<details style="margin-top:4px">' +
                '<summary class="wrap" style="cursor:pointer;font-size:14px;min-height:36px">' + LX.esc(preview) + ' <span style="color:var(--brand-ink)">展開全文</span></summary>' +
                '<div class="readonly-value" style="margin-top:6px;font-size:14px">' + LX.esc(txt) + '</div>' +
              '</details>' +
            '</div>'
          );
          return;
        }
        fieldBlocks.push(
          '<div style="margin-top:10px">' +
            '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '</div>' +
            '<div class="wrap" style="font-size:14px;margin-top:2px;white-space:pre-wrap">' + LX.esc(txt || '（未填寫）') + '</div>' +
          '</div>'
        );
      });
      parts.push('<div style="margin-top:10px">' + fieldBlocks.join('') + '</div>');
    } else if (item.def.kind === 'log') {
      var entries = (item.log || []).slice().sort(function (a, b) {
        return (a.date + (a.start || '')).localeCompare(b.date + (b.start || ''));
      });
      var st = LX.logStats(item.plan.type, entries, item.def, item.plan.role);
      var rangeText = entries.length
        ? (LX.fmtDate(entries[0].date) + '～' + LX.fmtDate(entries[entries.length - 1].date))
        : '無紀錄';
      var detailRows = entries.map(function (e) {
        return (
          '<li style="padding:8px 0;border-top:1px solid var(--line)">' +
            '<div class="faint num"><strong>' + LX.esc(LX.fmtDate(e.date)) + '</strong>・' + LX.hoursOf(e) + ' 小時</div>' +
            '<div class="wrap" style="font-size:14px;margin-top:2px">' + LX.esc(e.text) + '</div>' +
          '</li>'
        );
      }).join('');
      parts.push(
        '<div style="margin-top:12px">' +
          '<div class="stats">' +
            '<div class="card" style="padding:10px 12px"><div class="faint">紀錄筆數</div><div class="stat" style="font-size:22px">' + entries.length + '<small>筆</small></div></div>' +
            '<div class="card" style="padding:10px 12px"><div class="faint">可認列／已登錄</div><div class="stat" style="font-size:22px">' + st.counted + '<small>／' + st.logged + 'h</small></div></div>' +
          '</div>' +
          '<div class="faint" style="margin-top:8px">紀錄期間：' + LX.esc(rangeText) + '</div>' +
          (entries.length
            ? '<details style="margin-top:8px">' +
                '<summary style="cursor:pointer;color:var(--brand-ink);font-weight:600;min-height:36px;display:flex;align-items:center">查看全部 ' + entries.length + ' 筆學習紀錄</summary>' +
                '<ul style="list-style:none;margin:6px 0 0;padding:0">' + detailRows + '</ul>' +
              '</details>'
            : '') +
        '</div>'
      );
    } else if (item.def.kind === 'upload') {
      var files = item.files || [];
      parts.push(
        '<div style="margin-top:12px">' +
          '<div class="faint" style="font-weight:600">已上傳檔案（' + files.length + ' 個）</div>' +
          (files.length
            ? '<ul style="margin:6px 0 0;padding-left:18px;font-size:14px">' +
                files.map(function (f) { return '<li class="wrap">' + LX.esc(f.name) + '（' + LX.esc(fmtSize(f.size)) + '）</li>'; }).join('') +
              '</ul>'
            : '<div class="faint">（尚未上傳檔案）</div>') +
        '</div>'
      );
    }

    if (item.def.kind !== 'upload' && item.def.kind !== 'form' && (item.files || []).length) {
      parts.push(
        '<div style="margin-top:10px">' +
          '<div class="faint" style="font-weight:600">附件檔案</div>' +
          '<ul style="margin:4px 0 0;padding-left:18px;font-size:14px">' +
            item.files.map(function (f) { return '<li class="wrap">' + LX.esc(f.name) + '</li>'; }).join('') +
          '</ul>' +
        '</div>'
      );
    }

    return parts.join('');
  }

  function renderTimeline(item) {
    var events = (item.thread || []).filter(function (t) { return !t.hidden; })
      .slice().sort(function (a, b) { return String(a.at || '').localeCompare(String(b.at || '')); });

    var listHtml = !events.length
      ? '<p class="muted">還沒有往來紀錄</p>'
      : '<ul class="timeline">' +
          events.map(function (ev) {
            var cls = '';
            if (ev.action === 'return') cls = 'danger';
            else if (ev.action === 'approve') cls = 'ok';
            else if (ev.action === 'sign') cls = 'info';

            var head = '';
            var bodyText = ev.text || '';
            if (ev.action === 'sign') {
              head = ev.text || '指導老師已簽名';
              bodyText = '';
            } else if (ev.by === 'student') {
              if (ev.action === 'submit') head = '你送出了';
              else if (ev.action === 'resubmit') head = '你修改後重新送出';
              else if (ev.action === 'withdraw') head = '你撤回修改';
              else head = '你留言';
            } else {
              if (ev.action === 'approve') head = '勵學基金辦公室審核通過';
              else if (ev.action === 'return') head = '勵學基金辦公室 退回修改';
              else if (ev.action === 'reopen') head = '勵學基金辦公室撤銷通過，重新審核';
              else head = '勵學基金辦公室 留言';
            }
            return (
              '<li class="' + cls + '">' +
                '<div class="tl-head">' + LX.esc(head) + (ev.at ? '・' + LX.esc(LX.fmtDateTime(ev.at)) : '') + '</div>' +
                (bodyText ? '<div class="tl-text">' + LX.esc(bodyText) + '</div>' : '') +
              '</li>'
            );
          }).join('') +
        '</ul>';

    return (
      '<section class="section">' +
        '<div class="section-head"><h2>往來紀錄</h2></div>' +
        '<div class="card">' +
          listHtml +
          '<div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--line)">' +
            '<label class="sr-only" for="lx-comment-input">留言內容</label>' +
            '<textarea class="textarea" id="lx-comment-input" rows="3" style="min-height:84px" placeholder="有問題或補充說明可以直接留言"></textarea>' +
            '<div style="display:flex;justify-content:flex-end;margin-top:8px">' +
              '<button type="button" class="btn small" data-act="send-comment">留言</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function missingHintText(miss) {
    if (!miss.length) return '可以送出了';
    return '還差：' + miss[0] + (miss.length > 1 ? ' 等 ' + miss.length + ' 項' : '');
  }

  function buildProbeItem(item, dataOverride) {
    if (!dataOverride) return item;
    return {
      id: item.id, planId: item.planId, key: item.key, state: item.state,
      def: item.def, plan: item.plan, student: item.student,
      data: dataOverride, files: item.files, log: item.log,
      sign: item.sign, signReq: item.signReq
    };
  }

  function getMissingDetail(item, dataOverride) {
    var probe = buildProbeItem(item, dataOverride);
    if (!LX.isOpen(probe)) return [];
    return LX.missingDetail(probe).filter(function (m) { return m.kind !== 'open' || m.key === 'app'; });
  }

  function renderMissingButtons(list) {
    return list.map(function (m) {
      var entry = m.badRows ? String(m.badRows[0]) : (m.entryIds && m.entryIds[0]);
      var entryAttr = entry != null && entry !== '' ? (' data-mentry="' + LX.esc(entry) + '"') : '';
      return (
        '<button type="button" class="list-row" data-act="jump-missing"' +
          ' data-mkind="' + LX.esc(m.kind) + '"' +
          ' data-mkey="' + LX.esc(m.key || '') + '"' +
          ' data-mslot="' + LX.esc(m.slot || '') + '"' +
          entryAttr +
          ' style="min-height:44px;padding:8px 10px;border-radius:var(--r-sm);background:var(--surface);border:1px solid var(--line);font-size:14px">' +
          '<span class="main wrap" style="font-weight:500">' + LX.esc(m.msg) + '</span>' +
          '<span class="chev">' + ICONS.chev + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function findSlotRow(formEl, slotName) {
    if (!formEl || !slotName) return null;
    var rows = formEl.querySelectorAll('[data-slot-row][data-slot-name]');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute('data-slot-name') === slotName) return rows[i];
    }
    return null;
  }

  function resolveMissingTarget(item, kind, key, slot, entryId) {
    var formEl = document.getElementById('lx-form');
    if (kind === 'field' && formEl && key) {
      return formEl.querySelector('[name="' + key + '"]') ||
        formEl.querySelector('[data-multi="' + key + '"] .chipbtn');
    }
    if (kind === 'rows' && formEl && key) {
      if (entryId) {
        var badRow = formEl.querySelectorAll('[data-rows-list="' + key + '"] .rowgroup')[Number(entryId)];
        if (badRow) return badRow.querySelector('[data-row-col="date"]');
      }
      var ctrls = formEl.querySelectorAll('[data-rows-list="' + key + '"] [data-row-col]');
      for (var i = 0; i < ctrls.length; i++) {
        if (!String(ctrls[i].value || '').trim()) return ctrls[i];
      }
      return ctrls.length ? ctrls[0] : null;
    }
    if (kind === 'file') {
      if (slot && formEl) {
        var row = findSlotRow(formEl, slot);
        if (row) {
          return row.querySelector('[data-act="sis-fetch"]') ||
            row.querySelector('[data-act="pick-slot-file"]') ||
            row;
        }
      }
      return document.getElementById('lx-dropzone');
    }
    if (kind === 'log') {
      if (entryId || (item.log && item.log.length)) {
        if (logViewState.query || logViewState.month) {
          logViewState.query = '';
          logViewState.month = '';
          var sInp = document.getElementById('lx-log-search');
          if (sInp) sInp.value = '';
          updateLogListLive(item);
        }
        return (entryId && pageEl.querySelector('[data-act="edit-log"][data-entry="' + entryId + '"]')) ||
          pageEl.querySelector('.entry.flagged [data-act="edit-log"]') ||
          pageEl.querySelector('.entry.flagged');
      }
      return pageEl.querySelector('[data-act="add-log"]');
    }
    if (kind === 'sign') {
      return pageEl.querySelector('#lx-sign-section [data-act="open-sign-inperson"]') ||
        document.getElementById('lx-sign-section');
    }
    return null;
  }

  function missingCardSig(item, canEdit) {
    if (!canEdit || !LX.isOpen(item)) return 'off';
    var list = getMissingDetail(item, null);
    if (!list.length) return 'ok';
    return list.map(function (m) { return m.kind + ':' + (m.key || '') + ':' + (m.slot || '') + ':' + m.msg; }).join('|');
  }

  function tierShortText(item) {   // 學習紀錄還沒到請領門檻：能送出，但要先講清楚
    if (!item || item.def.kind !== 'log') return '';
    return LX.logStats(item.plan.type, item.log, item.def, item.plan.role).issues.filter(function (s) { return /才可申領/.test(s); })[0] || '';
  }
  function renderMissingCardInner(item, canEdit) {
    if (!canEdit || !LX.isOpen(item)) return '';
    var list = getMissingDetail(item, null);
    if (!list.length) {
      var short = tierShortText(item);
      if (short) return '<div class="callout warn wrap" style="margin-top:14px;padding:10px 14px;font-size:14px">內容齊全，可以送出，但' + LX.esc(short) + '。還有時間的話可以先補時數。</div>';
      return '<div class="callout ok wrap" style="margin-top:14px;padding:10px 14px;font-size:14px">所有必填項目都已完成，可以按' + (mqDesk.matches ? '上面的' : '下方') + '「' + LX.esc(item.state === 'returned' ? '重新送出' : '送出') + '」。</div>';
    }
    return (
      '<div class="callout warn" style="margin-top:14px;padding:12px 14px">' +
        '<div style="font-weight:600;font-size:14px">送出前還缺 ' + list.length + ' 項（點項目跳到對應欄位）</div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">' +
          renderMissingButtons(list) +
        '</div>' +
      '</div>'
    );
  }

  function updateMissingCardLive(item, dataOverride) {
    var wrap = document.getElementById('lx-missing-card');
    if (!wrap || !item) return;
    var canEdit = LX.editable(item);
    var probe = buildProbeItem(item, dataOverride);
    var sig = missingCardSig(probe, canEdit);
    if (wrap.getAttribute('data-miss-sig') === sig) return;
    wrap.setAttribute('data-miss-sig', sig);
    wrap.innerHTML = renderMissingCardInner(probe, canEdit);
  }

  function jumpToMissingTarget(item, kind, key, slot, entryId) {
    if (kind === 'open' && key === 'app') { location.hash = '#/item/' + encodeURIComponent(item.planId + '-app'); return; }
    var target = resolveMissingTarget(item, kind, key, slot, entryId);
    if (target) scrollAndFocus(target);
  }

  function renderActionbar(item, autoSaveHtml) {   // autoSaveHtml：電腦版把自動儲存狀態放在按鈕下面，捲到哪都看得到
    var open = LX.isOpen(item);
    var miss = LX.missing(item);
    var ss = item.def.sup ? LX.signStatus(item) : 'na';
    var showSignBtn = !!(item.def.sup && ss !== 'valid');
    var signBtnLabel = ss === 'stale' ? '重新簽名' : '請老師簽名';
    var submitLabel = item.state === 'returned' ? '重新送出' : '送出';
    var hintText = !open ? (LX.fmtDateTime(item.def.opens) + ' 起開放繳交') : missingHintText(miss);
    var multiBtn = item.def.kind === 'form' || showSignBtn;
    var innerStyle = mqNarrow.matches && multiBtn
      ? 'flex-wrap:wrap;row-gap:8px'
      : '';
    var hintStyle = mqNarrow.matches && multiBtn
      ? 'flex-basis:100%'
      : '';
    var padStyle = mqNarrow.matches ? 'padding:0 12px;' : '';
    var signBtnHtml = item.def.sup
      ? '<button type="button" class="btn" id="lx-action-sign-btn" data-act="open-sign-inperson"' +
          (!open ? ' disabled' : '') +
          ' style="' + padStyle + (showSignBtn ? '' : 'display:none;') + '">' +
          LX.esc(signBtnLabel) +
        '</button>'
      : '';
    if (mqDesk.matches) {   // 電腦版放在右欄最上面，捲動時一直看得到
      return (
        '<div class="card side-actions">' +
          '<div class="hint wrap" id="lx-action-hint">' + LX.esc(hintText) + '</div>' +
          signBtnHtml.replace('class="btn"', 'class="btn block"') +
          '<button type="button" class="btn primary block" id="lx-submit-btn" data-act="open-submit"' + (!open ? ' disabled' : '') + ' title="' + LX.esc(!open ? hintText : miss.join('；')) + '">' + LX.esc(submitLabel) + '</button>' +
          (item.def.kind === 'form' ? '<button type="button" class="btn ghost block" data-act="save-draft" title="快捷鍵 Ctrl＋S">儲存草稿</button>' : '') +
          (autoSaveHtml || '') +
        '</div>'
      );
    }
    return (
      '<div class="actionbar">' +
        '<div class="inner" style="' + innerStyle + '">' +
          '<div class="hint wrap" id="lx-action-hint" style="' + hintStyle + '">' + LX.esc(hintText) + '</div>' +
          '<div style="display:flex;gap:8px;margin-left:auto;flex:0 1 auto;flex-wrap:wrap;justify-content:flex-end">' +
            (item.def.kind === 'form' ? '<button type="button" class="btn ghost" data-act="save-draft" style="' + padStyle + '">儲存草稿</button>' : '') +
            signBtnHtml +
            '<button type="button" class="btn primary" id="lx-submit-btn" data-act="open-submit"' +
              (!open ? ' disabled' : '') +
              ' style="' + padStyle + '"' +
              ' title="' + LX.esc(!open ? hintText : miss.join('；')) + '">' +
              LX.esc(submitLabel) +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderItem(stu, itemId) {
    var item = LX.item(itemId);
    if (!item || item.student.id !== stu.id) {
      lastRenderedState = null;
      lastRenderedSignStatus = null;
      return renderNotFound(stu);
    }
    lastRenderedState = item.state;
    lastRenderedSignStatus = LX.signStatus(item);
    var pt = LX.PLAN_TYPES[item.plan.type];
    var open = LX.isOpen(item);
    var ds = LX.displayState(item);
    var sm = LX.stateMeta(ds);
    var canEdit = LX.editable(item);
    var showUnopened = canEdit && !open;
    var pastRet = item.state === 'returned' && isPastDue(item);
    document.title = item.def.title + '｜勵學基金';

    var bodyHtml = '';
    if (item.def.kind === 'form') bodyHtml = renderFormContent(item, canEdit);
    else if (item.def.kind === 'log') bodyHtml = renderLogContent(item, canEdit);
    else if (item.def.kind === 'upload') bodyHtml = renderUploadContent(item, canEdit);

    var signHtml = item.def.sup
      ? '<div id="lx-sign-section" data-sign-sig="' + LX.esc(signSectionSig(item, canEdit)) + '">' + renderSignSectionInner(item, canEdit) + '</div>'
      : '';

    var dueSummary = showUnopened
      ? (LX.fmtDateTime(item.def.opens) + ' 起開放繳交・' + LX.fmtDate(item.def.due, true) + ' 截止')
      : (canEdit ? LX.dueText(item.def.due) : LX.fmtDate(item.def.due, true) + ' 截止');
    var extHtml = item.def.origDue
      ? '<span class="faint wrap">已延長，原 ' + LX.esc(LX.fmtDateTime(item.def.origDue)) + '</span>'
      : '';
    var autoSaveHtml = (canEdit && item.def.kind === 'form')
      ? '<div id="lx-autosave-wrap" style="margin-top:6px">' + renderAutoSaveStatusHtml(item, lastSaveFailed && lastSaveFailedItemId === item.id) + '</div>'
      : '';
    var desk = mqDesk.matches;
    var retInfo = itemReturnMap['#/item/' + item.id];
    if (mqDesk.matches) retInfo = null;   // 電腦版的側欄能直接回任何一頁，這裡固定指向所屬計畫
    var backHref = (retInfo && (retInfo.hash === '#/' || retInfo.hash === '#/all')) ? retInfo.hash : ('#/plan/' + item.planId);
    var backLabel = (retInfo && retInfo.hash === '#/')
      ? '返回首頁'
      : ((retInfo && retInfo.hash === '#/all') ? '返回全部項目' : ('返回 ' + pt.name));
    var missingCardHtml = canEdit
      ? '<div id="lx-missing-card" data-miss-sig="' + LX.esc(missingCardSig(item, canEdit)) + '">' + renderMissingCardInner(item, canEdit) + '</div>'
      : '';
    var liberalProgHtml = item.plan.type === 'liberal' ? renderLiberalProgressCard(stu, true) : '';

    return (
      '<main class="page"' + (canEdit && !mqDesk.matches ? ' style="padding-bottom:160px"' : '') + '>' +
        '<a class="crumb" href="' + LX.esc(backHref) + '" data-nav="back">' + ICONS.back + '<span>' + LX.esc(backLabel) + '</span></a>' +
        '<div style="margin-top:4px"><span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span></div>' +
        '<h1 class="wrap" style="margin-top:8px">' + LX.esc(item.def.title) + '</h1>' +
        '<div class="row" style="margin-top:8px">' +
          '<span id="lx-item-badge" class="badge ' + LX.esc(showUnopened ? 'neutral' : sm.tone) + '">' + LX.esc(showUnopened ? '尚未開放' : sm.label) + '</span>' +
          (pastRet ? '<span class="badge danger">已逾期</span>' : '') +
          (showLateBadge(item) ? '<span class="badge warn">逾期送出</span>' : '') +
          '<span class="faint wrap">' + LX.esc(dueSummary) + '</span>' +
          extHtml +
        '</div>' +
        (desk ? '' : autoSaveHtml) +
        '<div id="lx-status-callout">' + renderStatusCallout(item) + '</div>' +
        (mqDesk.matches
          ? '<div class="cols work"><div class="col-main">' + liberalProgHtml + bodyHtml + signHtml + (canEdit ? renderTimeline(item) : '') + '</div>' +
            '<aside class="col-side' + (canEdit ? ' sticky' : '') + '" aria-label="' + (canEdit ? '送出與缺漏' : '往來紀錄') + '">' + (canEdit ? renderActionbar(item, autoSaveHtml) + missingCardHtml : renderTimeline(item)) + '</aside></div>'
          : liberalProgHtml + missingCardHtml + bodyHtml + signHtml + renderTimeline(item)) +
      '</main>' +
      (canEdit && !mqDesk.matches ? renderActionbar(item) : '')
    );
  }

  /* ---------- 欄位錯誤顯示與聚焦 ---------- */
  function setFieldError(errBox, msg, inputEl) {
    if (errBox) {
      errBox.innerHTML = msg
        ? '<p class="faint wrap" role="alert" style="color:var(--danger);margin-top:6px">' + LX.esc(msg) + '</p>'
        : '';
    }
    if (inputEl) {
      if (msg) {
        inputEl.style.borderColor = 'var(--danger)';
        inputEl.setAttribute('aria-invalid', 'true');
      } else {
        inputEl.style.borderColor = '';
        inputEl.removeAttribute('aria-invalid');
      }
    }
  }
  function clearAllFieldErrors() {
    var boxes = pageEl.querySelectorAll('.lx-field-err');
    for (var i = 0; i < boxes.length; i++) boxes[i].innerHTML = '';
    var bads = pageEl.querySelectorAll('[aria-invalid="true"]');
    for (var j = 0; j < bads.length; j++) {
      bads[j].style.borderColor = '';
      bads[j].removeAttribute('aria-invalid');
    }
    var dz = document.getElementById('lx-dropzone');
    if (dz) dz.style.borderColor = '';
  }
  function scrollAndFocus(el) {
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { /* ignore */ }
    focusElSafely(el);
  }
  function validateAndFocusMissing(item) {
    clearAllFieldErrors();
    var details = LX.missingDetail(item);
    if (!details.length) return true;
    var formEl = document.getElementById('lx-form');
    var firstTarget = null;

    details.forEach(function (m) {
      var target = null;
      if (m.kind === 'field' && formEl && m.key) {
        var errBox = formEl.querySelector('[data-err-for="' + m.key + '"]');
        var inp = formEl.querySelector('[name="' + m.key + '"]');
        if (inp) {
          setFieldError(errBox, m.msg, inp);
          target = inp;
        } else {
          setFieldError(errBox, m.msg, null);
          target = formEl.querySelector('[data-multi="' + m.key + '"] .chipbtn');
        }
      } else if (m.kind === 'rows' && formEl && m.key) {
        setFieldError(formEl.querySelector('[data-err-for="' + m.key + '"]'), m.msg, null);
        var groups = formEl.querySelectorAll('[data-rows-list="' + m.key + '"] .rowgroup');
        var needRows = m.need || 1;
        for (var gi = 0; gi < groups.length; gi++) {
          var ctrls = groups[gi].querySelectorAll('[data-row-col]');
          var rowHasEmpty = false;
          for (var ti = 0; ti < ctrls.length; ti++) {
            if (!String(ctrls[ti].value || '').trim()) {
              rowHasEmpty = true;
              ctrls[ti].style.borderColor = 'var(--danger)';
              ctrls[ti].setAttribute('aria-invalid', 'true');
              if (!target) target = ctrls[ti];
            }
          }
          if (rowHasEmpty && gi >= needRows - 1 && target) break;
        }
      } else if (m.kind === 'file') {
        if (m.slot && formEl) {
          var sRow = findSlotRow(formEl, m.slot);
          if (sRow) {
            setFieldError(sRow.querySelector('.lx-field-err'), m.msg, null);
            target = sRow.querySelector('[data-act="sis-fetch"]') ||
              sRow.querySelector('[data-act="pick-slot-file"]') ||
              sRow;
          }
        } else {
          var dz = document.getElementById('lx-dropzone');
          if (dz) {
            dz.style.borderColor = 'var(--danger)';
            target = dz;
          }
        }
      } else if (m.kind === 'log') {
        var firstEntryId = m.entryIds && m.entryIds.length ? m.entryIds[0] : '';
        target = resolveMissingTarget(item, 'log', m.key, '', firstEntryId);
      } else if (m.kind === 'sign') {
        target = resolveMissingTarget(item, 'sign', m.key, '', '');
      }
      if (!firstTarget && target) firstTarget = target;
    });

    showToast(missingHintText(details.map(function (m) { return m.msg; })), null, 3800);
    if (firstTarget) scrollAndFocus(firstTarget);
    return false;
  }

  /* ---------- 表單資料收集與自動儲存 ---------- */
  function collectFormData(item) {
    var formEl = document.getElementById('lx-form');
    if (!formEl) return null;
    var fields = LX.FORMS[item.def.form] || [];
    var data = Object.assign({}, item.data || {});
    fields.forEach(function (f) {
      if (f.type === 'text' || f.type === 'textarea' || f.type === 'select' || f.type === 'date') {
        var el = formEl.querySelector('[name="' + f.key + '"]');
        if (el) data[f.key] = el.value;
      } else if (f.type === 'agree') {
        var cb = formEl.querySelector('input[type="checkbox"][name="' + f.key + '"]');
        if (cb) data[f.key] = !!cb.checked;
      } else if (f.type === 'multi') {
        var btns = formEl.querySelectorAll('[data-multi="' + f.key + '"] .chipbtn[aria-pressed="true"]');
        var arr = [];
        for (var i = 0; i < btns.length; i++) arr.push(btns[i].getAttribute('data-val'));
        data[f.key] = arr;
      } else if (f.type === 'rows') {
        var groups = formEl.querySelectorAll('[data-rows-list="' + f.key + '"] .rowgroup');
        var list = [];
        for (var j = 0; j < groups.length; j++) {
          var rowObj = {};
          f.cols.forEach(function (c) {
            var ta = groups[j].querySelector('[data-row-col="' + c.key + '"]');
            rowObj[c.key] = ta ? ta.value : '';
          });
          list.push(rowObj);
        }
        data[f.key] = list;
      }
    });
    return data;
  }

  function updateItemHeaderStatusInPlace(item) {
    var badgeEl = document.getElementById('lx-item-badge');
    if (badgeEl) {
      var showUnopened = LX.editable(item) && !LX.isOpen(item);
      var ds = LX.displayState(item);
      var sm = LX.stateMeta(ds);
      badgeEl.className = 'badge ' + (showUnopened ? 'neutral' : sm.tone);
      badgeEl.textContent = showUnopened ? '尚未開放' : sm.label;
    }
    var calloutWrap = document.getElementById('lx-status-callout');
    if (calloutWrap) {
      calloutWrap.innerHTML = renderStatusCallout(item);
    }
    updateSideNavLive();
    if (mqDesk.matches && !LX.editable(item)) {   // 別的分頁已經送出：右欄的送出與缺漏不再適用
      Array.prototype.forEach.call(pageEl.querySelectorAll('.side-actions, #lx-missing-card'), function (el) { el.style.display = 'none'; });
    }
    lastRenderedState = item.state;
  }

  function updateRowsCountersLive(item, data) {
    if (!item || item.def.kind !== 'form') return;
    var fields = LX.FORMS[item.def.form] || [];
    fields.forEach(function (f) {
      if (f.type !== 'rows' || !f.min) return;
      var cntEl = pageEl.querySelector('[data-rows-count="' + f.key + '"]');
      if (!cntEl) return;
      var arr = Array.isArray((data || {})[f.key]) ? data[f.key] : [];
      var ok = arr.filter(function (r) {
        return f.cols.every(function (c) { return String((r && r[c.key]) || '').trim(); });
      }).length;
      var unitWord = f.key === 'acts' ? '堂' : '項';
      cntEl.textContent = '已完成 ' + ok + '／' + f.min + ' ' + unitWord;
      if (f.key === 'acts') {
        var namedCount = ok;
        var need = f.min || 8;
        var lpText = document.getElementById('lx-liberal-progress-text');
        var lpBadge = document.getElementById('lx-liberal-progress-badge');
        var lpFill = document.getElementById('lx-liberal-progress-fill');
        if (lpText) lpText.textContent = '已填 ' + namedCount + '／' + need + ' 堂';
        if (lpBadge) {
          if (namedCount >= need) {
            lpBadge.className = 'badge ok';
            lpBadge.textContent = '已達 ' + need + ' 堂';
          } else {
            lpBadge.className = 'faint num';
            lpBadge.textContent = '還差 ' + (need - namedCount) + ' 堂';
          }
        }
        if (lpFill) lpFill.style.width = Math.min(100, Math.max(0, (namedCount / need) * 100)) + '%';
      }
    });
  }

  function updateActionbarLive(item, dataOverride, savedLabel) {
    var hintEl = document.getElementById('lx-action-hint');
    var btnEl = document.getElementById('lx-submit-btn');
    if (!hintEl || !btnEl) return;
    var probe = buildProbeItem(item, dataOverride);
    if (dataOverride) updateRowsCountersLive(item, dataOverride);
    if (item.def.sup) updateSignSectionLive(item, dataOverride);
    updateMissingCardLive(item, dataOverride);
    var signBtnEl = document.getElementById('lx-action-sign-btn');
    if (signBtnEl && item.def.sup) {
      var ssNow = LX.signStatus(probe);
      if (ssNow === 'valid') {
        signBtnEl.style.display = 'none';
      } else {
        signBtnEl.style.display = '';
        signBtnEl.textContent = ssNow === 'stale' ? '重新簽名' : '請老師簽名';
        signBtnEl.disabled = !LX.isOpen(item);
      }
    }
    if (!LX.isOpen(item)) {
      var openMsg = LX.fmtDateTime(item.def.opens) + ' 起開放繳交';
      btnEl.disabled = true;
      btnEl.title = openMsg;
      hintEl.textContent = savedLabel ? (savedLabel.split('・')[0] + '・' + openMsg) : openMsg;
      return;
    }
    btnEl.disabled = false;
    var miss = LX.missing(probe);
    btnEl.title = miss.join('；');
    if (savedLabel) {
      hintEl.textContent = savedLabel;
    } else {
      hintEl.textContent = missingHintText(miss);
    }
  }

  function renderAutoSaveStatusHtml(item, saveFailed) {
    if (saveFailed) {
      return '<div class="callout danger wrap" role="alert" style="margin-top:6px;padding:10px 12px;font-size:13.5px">自動儲存失敗：無法寫入瀏覽器儲存空間，現在送出也存不進去。請先複製內容，清出空間或改用一般視窗後再試。</div>';
    }
    if (item && item.updatedAt) {
      return '<div class="faint num wrap" id="lx-autosave-text" style="color:var(--ok)">已自動儲存 ' + LX.esc(LX.fmtDateTime(item.updatedAt)) + '</div>';
    }
    return '<div class="faint wrap" id="lx-autosave-text">填寫時會自動儲存草稿</div>';
  }

  function updateAutoSaveStatusLive(item, saveFailed) {
    var wrap = document.getElementById('lx-autosave-wrap');
    if (wrap) wrap.innerHTML = renderAutoSaveStatusHtml(item, saveFailed);
  }

  function markDirty(el) {
    var k = el && (el.name || el.getAttribute('data-row-key') || el.getAttribute('data-key'));
    if (k) dirty[k] = true;
  }
  function pickDirty(data) {
    var out = {};
    Object.keys(dirty).forEach(function (k) { if (data[k] !== undefined) out[k] = data[k]; });
    return out;
  }
  function flushDraftNow(showSavedLabel) {
    if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
    if (!currentItemId) return;
    var item = LX.item(currentItemId);
    if (!item || !LX.editable(item) || item.def.kind !== 'form') return;
    var data = collectFormData(item);
    if (!data || !Object.keys(dirty).length) return;
    var prevState = item.state;
    var persisted = runLocal(function () { return LX.saveDraft(item.id, pickDirty(data)); });
    if (persisted) dirty = {};
    var fresh = LX.item(item.id);
    lastSaveFailed = !persisted;
    lastSaveFailedItemId = persisted ? null : item.id;
    if (fresh && fresh.state !== prevState) {
      updateItemHeaderStatusInPlace(fresh);
    }
    updateAutoSaveStatusLive(fresh || item, !persisted);
    if (!persisted) {
      var failMsg = '自動儲存失敗：瀏覽器空間不足或無痕模式限制';
      updateActionbarLive(fresh || item, data, failMsg);
      if (showSavedLabel) showToast(failMsg, null, 4500);
      return;
    }
    var label = '已自動儲存 ' + (fresh && fresh.updatedAt ? LX.fmtDateTime(fresh.updatedAt) : fmtHHMM(null));
    if (showSavedLabel) {
      var miss = LX.missing(fresh || {
        id: item.id, planId: item.planId, key: item.key, state: item.state,
        def: item.def, plan: item.plan, student: item.student,
        data: data, files: item.files, log: item.log,
        sign: item.sign, signReq: item.signReq
      });
      updateActionbarLive(fresh || item, data, miss.length ? (label + '・' + missingHintText(miss)) : label);
    } else {
      updateActionbarLive(fresh || item, data, null);
    }
  }

  function scheduleDraftSave() {
    if (!currentItemId) return;
    var item = LX.item(currentItemId);
    if (!item || !LX.editable(item) || item.def.kind !== 'form') return;
    var data = collectFormData(item);
    updateActionbarLive(item, data, null);
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      draftTimer = null;
      flushDraftNow(true);
      if (pendingSyncRender && !sheetEl.open && !composing && !Object.keys(dirty).length) { pendingSyncRender = false; renderKeepFocus(); }
    }, 600);
  }

  /* ---------- 學習紀錄面板 ---------- */
  function lastLogEntry(item) {
    var list = (item && item.log) || [];
    return list.length ? list[list.length - 1] : null;
  }

  function buildLogSheetHtml(item, editing, savedCount) {
    var pt = LX.PLAN_TYPES[item.plan.type];
    var R = pt.log;
    var prevEntry = !editing ? lastLogEntry(item) : null;
    var minDay = item.def.approvedFrom || item.def.from;
    var today = LX.isoDay(LX.NOW);
    var maxDay = item.def.to < today ? item.def.to : today;
    var defDay = editing ? editing.date : (today > maxDay ? maxDay : (today < minDay ? minDay : today));
    if (!editing && maxDay < minDay) defDay = minDay;

    var timeFieldsHtml = '';
    if (R.mode === 'hours') {
      var curH = editing
        ? Number(editing.hours)
        : (prevEntry && Number(prevEntry.hours) > 0 ? Number(prevEntry.hours) : 2);
      var hList = [];
      for (var h = 0.5; h <= 8; h += 0.5) hList.push(h);
      if (!isNaN(curH) && curH > 0 && hList.indexOf(curH) < 0) hList.unshift(curH);
      var hOpts = hList.map(function (v) {
        return '<option value="' + v + '"' + (curH === v ? ' selected' : '') + '>' + v + ' 小時</option>';
      }).join('');
      timeFieldsHtml =
        '<div class="field">' +
          '<label class="label" for="sl-hours">學習時數<span class="req">*</span></label>' +
          '<select class="select" id="sl-hours" name="hours">' + hOpts + '</select>' +
        '</div>';
    } else {
      var stVal = editing && editing.start ? editing.start : (prevEntry && prevEntry.start ? prevEntry.start : '14:00');
      var enVal = editing && editing.end ? editing.end : (prevEntry && prevEntry.end ? prevEntry.end : '16:00');
      timeFieldsHtml =
        '<div class="field">' +
          '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px">' +
            '<div>' +
              '<label class="label" for="sl-start" style="display:block;font-weight:600;margin-bottom:6px">開始時間<span class="req">*</span></label>' +
              '<input class="input" id="sl-start" name="start" type="time" value="' + LX.esc(stVal) + '">' +
            '</div>' +
            '<div>' +
              '<label class="label" for="sl-end" style="display:block;font-weight:600;margin-bottom:6px">結束時間<span class="req">*</span></label>' +
              '<input class="input" id="sl-end" name="end" type="time" value="' + LX.esc(enVal) + '">' +
            '</div>' +
          '</div>' +
          '<div class="faint num" id="sl-duration" style="margin-top:6px"></div>' +
        '</div>';
    }

    var periodHint = '登錄期間：' + LX.fmtDate(minDay) + '–' + LX.fmtDate(item.def.to) +
      (item.def.approvedFrom ? '（申請通過日 ' + shortMD(item.def.approvedFrom) + ' 起才認列）' : '') +
      (today < item.def.to ? '（不可晚於今天 ' + LX.fmtDate(today) + '）' : '');
    var textVal = editing ? (editing.text || '') : '';
    var hasPrevText = !editing && !!(prevEntry && String(prevEntry.text || '').trim());
    var savedBannerHtml = savedCount > 0
      ? '<div class="callout ok wrap" id="sl-saved-banner" role="status" style="margin-bottom:14px;padding:10px 12px;font-size:13.5px">已儲存 ' + savedCount + ' 筆紀錄，可直接繼續輸入下一筆。</div>'
      : '';
    var narrowFootBtn = mqNarrow.matches ? 'padding:0 12px;' : '';
    var footHtml = editing
      ? '<button type="button" class="btn ghost" data-act="close-sheet">取消</button>' +
        '<button type="button" class="btn primary" id="sl-save" data-act="save-log">儲存</button>'
      : '<button type="button" class="btn ghost" data-act="close-sheet" style="' + narrowFootBtn + '">取消</button>' +
        '<button type="button" class="btn" id="sl-save-next" data-act="save-log-next" style="' + narrowFootBtn + '">再新增一筆</button>' +
        '<button type="button" class="btn primary" id="sl-save" data-act="save-log" style="' + narrowFootBtn + '">儲存</button>';

    return (
      '<div class="sheet-head">' +
        '<h2>' + (editing ? '編輯學習紀錄' : '新增學習紀錄') + '</h2>' +
        '<button type="button" class="iconbtn" data-act="close-sheet" aria-label="關閉">' + ICONS.close + '</button>' +
      '</div>' +
      '<div class="sheet-body">' +
        savedBannerHtml +
        '<div class="field">' +
          '<label class="label" for="sl-date">日期<span class="req">*</span></label>' +
          '<p class="help">' + LX.esc(periodHint) + '</p>' +
          '<input class="input" id="sl-date" name="date" type="date" min="' + LX.esc(minDay) + '" max="' + LX.esc(maxDay) + '" value="' + LX.esc(defDay) + '">' +
        '</div>' +
        timeFieldsHtml +
        '<div class="field">' +
          '<div class="row" style="justify-content:space-between;margin-bottom:6px">' +
            '<label class="label" for="sl-text" style="margin-bottom:0">學習進度說明<span class="req">*</span></label>' +
            (hasPrevText ? '<button type="button" class="btn small" id="sl-copy-prev" data-act="log-copy-prev">沿用上一筆內容</button>' : '') +
          '</div>' +
          '<textarea class="textarea" id="sl-text" name="text" rows="4" placeholder="說明當天實際學習或輔導內容' + (R.minText ? '（至少 ' + R.minText + ' 字）' : '') + '">' + LX.esc(textVal) + '</textarea>' +
          '<div class="counter" id="sl-counter"></div>' +
        '</div>' +
        '<div id="sl-err"></div>' +
        '<div id="sl-warn"></div>' +
      '</div>' +
      '<div id="sl-impact" class="faint num wrap" style="padding:10px 20px;border-top:1px solid var(--line);background:var(--raised);font-size:13px;color:var(--ink-2)"></div>' +
      '<div class="sheet-foot" style="flex-wrap:wrap;gap:8px">' +
        footHtml +
      '</div>'
    );
  }

  function openLogSheet(item, entryId, triggerEl) {
    var editing = entryId ? (item.log || []).filter(function (e) { return e.id === entryId; })[0] : null;
    var html = buildLogSheetHtml(item, editing, 0);
    openSheet(html, { kind: 'log', itemId: item.id, entryId: editing ? editing.id : null, triedSubmit: false, savedCount: 0 }, triggerEl, '#sl-date');
    unstashSheet();
    refreshLogSheetState(false);
  }

  function readLogSheetEntry() {
    if (!activeSheet || activeSheet.kind !== 'log') return null;
    var item = LX.item(activeSheet.itemId);
    if (!item) return null;
    var R = LX.PLAN_TYPES[item.plan.type].log;
    var dateEl = document.getElementById('sl-date');
    var textEl = document.getElementById('sl-text');
    var entry = {
      date: dateEl ? dateEl.value : '',
      text: textEl ? textEl.value : ''
    };
    if (activeSheet.entryId) entry.id = activeSheet.entryId;
    if (R.mode === 'hours') {
      var hEl = document.getElementById('sl-hours');
      entry.hours = hEl ? Number(hEl.value) : 0;
    } else {
      var sEl = document.getElementById('sl-start');
      var eEl = document.getElementById('sl-end');
      entry.start = sEl ? sEl.value : '';
      entry.end = eEl ? eEl.value : '';
    }
    return entry;
  }

  function validateLogEntry(item, entry) {
    var R = LX.PLAN_TYPES[item.plan.type].log;
    var errors = []; // { fieldId, msg }
    var today = LX.isoDay(LX.NOW);

    if (!entry.date) {
      errors.push({ fieldId: 'sl-date', msg: '請選擇日期' });
    } else {
      if (item.def.approvedFrom && entry.date < item.def.approvedFrom) {
        errors.push({ fieldId: 'sl-date', msg: '申請通過日（' + LX.fmtDate(item.def.approvedFrom) + '）前的學習不予認列' });
      } else if (entry.date < item.def.from || entry.date > item.def.to) {
        errors.push({ fieldId: 'sl-date', msg: '日期不在本項目登錄期間（' + LX.fmtDate(item.def.from) + '–' + LX.fmtDate(item.def.to) + '）' });
      } else if (entry.date > today) {
        errors.push({ fieldId: 'sl-date', msg: '不可登錄未來日期（目前為 ' + LX.fmtDate(today) + '）' });
      }
    }

    if (R.mode === 'hours') {
      var hrs = Number(entry.hours);
      if (!hrs || hrs <= 0) {
        errors.push({ fieldId: 'sl-hours', msg: '學習時數必須大於 0 小時' });
      }
    } else {
      if (!entry.start) {
        errors.push({ fieldId: 'sl-start', msg: '請填寫開始時間' });
      } else if (!entry.end) {
        errors.push({ fieldId: 'sl-end', msg: '請填寫結束時間' });
      } else if (entry.end <= entry.start) {
        errors.push({ fieldId: 'sl-end', msg: '結束時間必須晚於開始時間' });
      } else if (LX.hoursOf(entry) <= 0) {
        errors.push({ fieldId: 'sl-end', msg: '時間間隔過短（換算為 0 小時，至少需 15 分鐘以上）' });
      } else {
        var same = (item.log || []).filter(function (o) { return o.id !== entry.id && o.date === entry.date && entry.start < o.end && o.start < entry.end; })[0];
        if (same) errors.push({ fieldId: 'sl-start', msg: '這段時間已經登錄過（' + LX.fmtDate(same.date) + same.start + '–' + same.end + '），同一段時間只能登錄一次' });
      }
    }

    var trimmed = String(entry.text || '').trim();
    var cnt = LX.countChars(trimmed);
    if (!trimmed) {
      errors.push({ fieldId: 'sl-text', msg: '請填寫學習進度說明' });
    } else if (R.minText && cnt < R.minText) {
      errors.push({ fieldId: 'sl-text', msg: '學習進度說明至少需 ' + R.minText + ' 字（目前 ' + cnt + ' 字，還差 ' + (R.minText - cnt) + ' 字）' });
    }

    return errors;
  }

  function refreshLogSheetState(showAllErrors) {
    if (!activeSheet || activeSheet.kind !== 'log') return;
    var item = LX.item(activeSheet.itemId);
    if (!item) return;
    var R = LX.PLAN_TYPES[item.plan.type].log;
    var entry = readLogSheetEntry();
    if (!entry) return;

    var cnt = LX.countChars(entry.text);
    var counterEl = document.getElementById('sl-counter');
    if (counterEl) {
      if (R.minText > 0) {
        counterEl.textContent = cnt + '／' + R.minText + ' 字';
        counterEl.className = 'counter ' + (cnt < R.minText ? 'short' : 'okc');
      } else {
        counterEl.textContent = '已寫 ' + cnt + ' 字';
        counterEl.className = 'counter';
      }
    }

    var durEl = document.getElementById('sl-duration');
    if (durEl && R.mode === 'range') {
      if (entry.start && entry.end && entry.end > entry.start) {
        durEl.textContent = '本次換算時數：' + LX.hoursOf(entry) + ' 小時';
      } else {
        durEl.textContent = '';
      }
    }

    var errors = validateLogEntry(item, entry);
    var shouldShowErr = showAllErrors || activeSheet.triedSubmit;
    var errEl = document.getElementById('sl-err');

    /* 清掉先前的紅框 */
    ['sl-date', 'sl-hours', 'sl-start', 'sl-end', 'sl-text'].forEach(function (fid) {
      var fel = document.getElementById(fid);
      if (fel) {
        fel.style.borderColor = '';
        fel.removeAttribute('aria-invalid');
      }
    });

    /* 即時呈現顯而易見的輸入錯誤（日期超出範圍、結束時間早於開始、換算為 0 小時），即使還沒按儲存也先提醒 */
    var liveErrors = shouldShowErr ? errors : errors.filter(function (er) {
      if (er.fieldId === 'sl-date' && entry.date) return true;
      if ((er.fieldId === 'sl-start' || er.fieldId === 'sl-end' || er.fieldId === 'sl-hours') && entry.start && entry.end) return true;
      if (er.fieldId === 'sl-hours' && entry.hours <= 0) return true;
      return false;
    });

    if (shouldShowErr) {
      errors.forEach(function (er) {
        var fel = document.getElementById(er.fieldId);
        if (fel) {
          fel.style.borderColor = 'var(--danger)';
          fel.setAttribute('aria-invalid', 'true');
        }
      });
    }

    if (errEl) {
      errEl.innerHTML = liveErrors.length
        ? '<div class="callout danger" role="alert" style="margin-top:12px"><ul style="margin:0;padding-left:18px">' +
            liveErrors.map(function (er) { return '<li class="wrap">' + LX.esc(er.msg) + '</li>'; }).join('') +
          '</ul></div>'
        : '';
    }

    /* 超時等「提醒但不擋住」的規則警告 */
    var warns = [];
    var timeOk = R.mode === 'hours'
      ? Number(entry.hours) > 0
      : (entry.start && entry.end && entry.end > entry.start && LX.hoursOf(entry) > 0);
    if (entry.date && timeOk) {
      var probeId = entry.id || '__preview__';
      var probe = Object.assign({}, entry, { id: probeId });
      var base = (item.log || []).slice();
      var replaced = false;
      var combined = base.map(function (x) {
        if (entry.id && x.id === entry.id) { replaced = true; return probe; }
        return x;
      });
      if (!replaced) combined.push(probe);

      var stAfter = LX.logStats(item.plan.type, combined, item.def, item.plan.role);
      var stBefore = LX.logStats(item.plan.type, base, item.def, item.plan.role);
      var rowMsgs = stAfter.rows[probeId] || [];
      rowMsgs.forEach(function (m) {
        if (/字|說明|日期|重疊/.test(m)) return; // 硬性錯誤交由上方的紅字驗證區塊處理
        if (warns.indexOf(m) < 0) warns.push(m + '（超出部分不計入，仍可儲存）');
      });
      stAfter.issues.forEach(function (m) {
        if (stBefore.issues.indexOf(m) < 0 && !/才可申領/.test(m) && warns.indexOf(m) < 0) {
          warns.push(m);
        }
      });
    }

    var warnEl = document.getElementById('sl-warn');
    if (warnEl) {
      warnEl.innerHTML = warns.length
        ? '<div class="callout warn" style="margin-top:12px"><ul style="margin:0;padding-left:18px">' +
            warns.map(function (w) { return '<li class="wrap">' + LX.esc(w) + '</li>'; }).join('') +
          '</ul></div>'
        : '';
    }

    var impactEl = document.getElementById('sl-impact');
    if (impactEl) {
      var todayIso = LX.isoDay(LX.NOW);
      var baseOther = (item.log || []).filter(function (x) { return !entry.id || x.id !== entry.id; });
      var stBase = LX.logStats(item.plan.type, baseOther, item.def, item.plan.role);
      var dateInPeriod = !!(entry.date &&
        !(item.def.approvedFrom && entry.date < item.def.approvedFrom) &&
        !(entry.date < item.def.from || entry.date > item.def.to) &&
        entry.date <= todayIso);
      if (dateInPeriod && timeOk) {
        var impactProbe = Object.assign({}, entry, { id: entry.id || '__impact__' });
        var stWith = LX.logStats(item.plan.type, baseOther.concat([impactProbe]), item.def, item.plan.role);
        if (R.mode === 'hours') {
          var creditH = Math.max(0, Math.round((stWith.counted - stBase.counted) * 10) / 10);
          impactEl.textContent = '這筆可認列 ' + creditH + ' 小時・本學期累計 ' + stWith.counted + ' 小時' + (R.totalCap ? '（上限 ' + R.totalCap + ' 小時）' : '');
        } else {
          var ym = entry.date.slice(0, 7);
          var mm = Number(ym.slice(5));
          var bLog = (stBase.months[ym] && stBase.months[ym].logged) || 0;
          var aLog = (stWith.months[ym] && stWith.months[ym].logged) || 0;
          var creditP = Math.max(0, Math.round((Math.min(aLog, R.monthCap) - Math.min(bLog, R.monthCap)) * 10) / 10);
          impactEl.textContent = '這筆可認列 ' + creditP + ' 小時・' + mm + ' 月累計 ' + aLog + ' 小時（本學期可認列 ' + (stWith.counted + (item.def.semUsed || 0)) + ' 小時）';
        }
      } else {
        impactEl.textContent = '這筆可認列 0 小時・本學期累計 ' + (stBase.counted + (item.def.semUsed || 0)) + ' 小時';
      }
    }
    return errors;
  }

  /* ---------- 指導老師簽名面板（簽名板本體由 assets/signpad.js 提供） ---------- */
  function refreshSignSheetState() {
    if (!activeSheet || activeSheet.kind !== 'sign') return;
    var item = LX.item(activeSheet.itemId);
    if (!item) return;
    var commentEl = document.getElementById('sg-comment');
    var counterEl = document.getElementById('sg-comment-counter');
    var needComment = !!item.def.signComment;
    if (commentEl && counterEl) {
      var cnt = LX.countChars(commentEl.value);
      if (needComment) {
        counterEl.textContent = cnt + '／10 字';
        counterEl.className = 'counter ' + (cnt < 10 ? 'short' : 'okc');
      } else {
        counterEl.textContent = '已寫 ' + cnt + ' 字';
        counterEl.className = 'counter';
      }
    }
    var padHint = document.getElementById('sg-pad-hint');
    var hasInk = !!(signPadCtrl && signPadCtrl.hasStroke());
    if (padHint) {
      padHint.textContent = hasInk ? '已簽名，可按「清除重簽」重新繪製' : '請使用手指、觸控筆或滑鼠在白色框內簽名';
    }
    var submitBtn = document.getElementById('sg-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = !hasInk || signingNow;
    }
  }

  function openSignInPersonSheet(item, triggerEl) {
    var mt = LX.mentorOf(item.plan);
    var initName = (mt && mt.name) || (item.sign && item.sign.name) || '';
    var initTitle = (mt && mt.title) || (item.sign && item.sign.title) || '';
    var initComment = (item.sign && item.sign.comment) || '';
    var headTitle = initName ? ('請 ' + initName + ' 老師簽名') : '請指導老師簽名';
    var needComment = !!item.def.signComment;
    var layoutStyle = mqWide.matches
      ? 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start'
      : 'display:block';
    var padHeight = mqWide.matches ? '230px' : '200px';

    var html =
      '<div class="sheet-head">' +
        '<h2 class="wrap">' + LX.esc(headTitle) + '</h2>' +
        '<button type="button" class="iconbtn" data-act="close-sheet" aria-label="關閉">' + ICONS.close + '</button>' +
      '</div>' +
      '<div class="sheet-body" style="max-height:none;flex:1;overflow-y:auto">' +
        '<div id="sg-layout" style="' + layoutStyle + '">' +
          '<div style="min-width:0">' +
            '<div class="faint" style="font-weight:600;margin-bottom:8px">待簽名內容摘要（唯讀）</div>' +
            renderSignContentSummary(item) +
          '</div>' +
          '<div id="sg-right-col" style="min-width:0;margin-top:' + (mqWide.matches ? '0' : '20px') + '">' +
            '<div class="field">' +
              '<label class="label" for="sg-name">指導老師姓名<span class="req">*</span></label>' +
              '<input class="input" id="sg-name" type="text" value="' + LX.esc(initName) + '" placeholder="請輸入老師姓名">' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="sg-title">系所與職稱</label>' +
              '<input class="input" id="sg-title" type="text" value="' + LX.esc(initTitle) + '" placeholder="例如：化學系 副教授">' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="sg-comment">指導老師評語' + (needComment ? '<span class="req">*</span>' : '（選填）') + '</label>' +
              (needComment ? '<p class="help">期末成果評估表須填寫評估與意見（至少 10 字）。</p>' : '') +
              '<textarea class="textarea" id="sg-comment" rows="3" style="min-height:92px" placeholder="' + (needComment ? '請填寫對學生本學期學習成果的評估與意見（至少 10 字）' : '若有補充意見可寫在這裡（選填）') + '">' + LX.esc(initComment) + '</textarea>' +
              '<div class="counter" id="sg-comment-counter"></div>' +
            '</div>' +
            '<div class="field">' +
              '<div class="row" style="justify-content:space-between;margin-bottom:6px">' +
                '<span class="label" style="margin-bottom:0">老師手寫簽名<span class="req">*</span></span>' +
                '<button type="button" class="btn small" data-act="sign-clear-pad">清除重簽</button>' +
              '</div>' +
              '<div style="background:#ffffff;border:1.5px solid var(--line-strong);border-radius:var(--r-sm);overflow:hidden">' +
                '<canvas class="sign-pad" id="sg-canvas" style="display:block;width:100%;height:' + padHeight + ';touch-action:none;cursor:crosshair;background:#ffffff;user-select:none;-webkit-user-select:none"></canvas>' +
              '</div>' +
              '<div class="faint" id="sg-pad-hint" style="margin-top:6px">請使用手指、觸控筆或滑鼠在白色框內簽名</div>' +
            '</div>' +
            '<div id="sg-err"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="sheet-foot">' +
        '<button type="button" class="btn ghost" data-act="close-sheet">取消</button>' +
        '<button type="button" class="btn primary" id="sg-submit-btn" data-act="sign-submit" disabled>完成簽名</button>' +
      '</div>';

    openSheet(html, { kind: 'sign', itemId: item.id, fullscreen: true, seen: LX.contentHash(item) }, triggerEl, null);
    unstashSheet();
    var canvas = document.getElementById('sg-canvas');
    signPadCtrl = window.LXSignPad ? LXSignPad.mount(canvas, { onChange: refreshSignSheetState }) : null;
    refreshSignSheetState();
  }

  function openSignLinkSheet(item, triggerEl) {
    var hadActiveLink = !!(item.signReq && item.signReq.expires && new Date(item.signReq.expires) > new Date());
    var token = runLocal(function () { return LX.createSignLink(item.id); });
    if (!token) {
      showToast('目前無法產生簽名連結');
      return;
    }
    var url = new URL('sign.html#t=' + token, location.href).href;
    var canShare = typeof navigator.share === 'function';
    var pt = LX.PLAN_TYPES[item.plan.type];

    var html =
      '<div class="sheet-head">' +
        '<h2>傳簽名連結給老師</h2>' +
        '<button type="button" class="iconbtn" data-act="close-sheet" aria-label="關閉">' + ICONS.close + '</button>' +
      '</div>' +
      '<div class="sheet-body">' +
        '<p class="wrap">把下面的連結傳給' + LX.esc(mentorLabel(item.plan)) + '，老師用自己的手機打開就能簽名，不需要帳號。</p>' +
        '<div class="callout warn wrap" style="margin-top:12px"><b>示範站請按「用這台裝置開啟」試簽。</b>示範資料只存在這個瀏覽器，連結傳到別台裝置會顯示已失效；正式版才能在老師的手機上開。</div>' +
        (hadActiveLink ? '<div class="callout warn wrap" style="margin-top:12px">已重新產生新的簽名連結，先前產生的舊連結已立即失效。</div>' : '') +
        '<div class="field" style="margin-top:14px">' +
          '<label class="label" for="sg-link-url">簽名連結</label>' +
          '<input class="input" id="sg-link-url" type="text" readonly value="' + LX.esc(url) + '">' +
          '<div class="faint wrap" id="sg-copy-hint" style="margin-top:6px"></div>' +
        '</div>' +
        '<div class="row" style="margin-top:14px">' +
          '<button type="button" class="btn primary" data-act="copy-sign-link">' + ICONS.copy + '<span>複製連結</span></button>' +
          (canShare ? '<button type="button" class="btn" data-act="share-sign-link">' + ICONS.share + '<span>分享</span></button>' : '') +
          '<a class="btn" href="' + LX.esc(url) + '" target="_blank" rel="noopener">' + ICONS.ext + '<span>用這台裝置開啟（示範）</span></a>' +
        '</div>' +
        '<div class="callout warn wrap" style="margin-top:14px">連結顯示在這裡也是示範版才有；正式版由系統寄到老師的校內信箱，老師要先輸入信箱收到的驗證碼才能簽名，學生拿不到連結。</div>' +
        '<div class="callout info wrap" style="margin-top:10px">連結 72 小時內有效，且為一次性使用；若重新產生連結，先前產生的舊連結會立即失效。老師簽完後這裡會自動更新。</div>' +
      '</div>' +
      '<div class="sheet-foot">' +
        '<button type="button" class="btn" data-act="close-sheet">完成</button>' +
      '</div>';

    openSheet(html, { kind: 'sign-link', itemId: item.id, url: url, title: pt.name + '・' + item.def.title + ' 簽名連結' }, triggerEl, '#sg-link-url');
    updateSignSectionLive(LX.item(item.id), null);
  }

  function openClearSignSheet(item, triggerEl) {
    var html =
      '<div class="sheet-head">' +
        '<h2>確認清除簽名</h2>' +
        '<button type="button" class="iconbtn" data-act="close-sheet" aria-label="關閉">' + ICONS.close + '</button>' +
      '</div>' +
      '<div class="sheet-body">' +
        '<p class="wrap">清除後，送出前需要再請指導老師重新簽名。確定要清除目前的簽名嗎？</p>' +
      '</div>' +
      '<div class="sheet-foot">' +
        '<button type="button" class="btn ghost" data-act="close-sheet">取消</button>' +
        '<button type="button" class="btn danger" id="lx-confirm-clear-sign" data-act="confirm-clear-sign">清除簽名</button>' +
      '</div>';
    openSheet(html, { kind: 'clear-sign', itemId: item.id }, triggerEl, '#lx-confirm-clear-sign');
  }

  /* ---------- 送出確認面板 ---------- */
  function renderSubmitSummary(item) {
    var pt = LX.PLAN_TYPES[item.plan.type];
    var rows = [];
    rows.push(['繳交項目', pt.short + '・' + item.def.title]);

    if (item.def.kind === 'form') {
      var fields = LX.FORMS[item.def.form] || [];
      var data = item.data || {};
      var totalF = 0;
      var filledF = 0;
      var extraNotes = [];
      fields.forEach(function (f) {
        if (f.type === 'note' || f.type === 'files' || f.type === 'agree') return;
        totalF++;
        var v = data[f.key];
        if (f.type === 'rows') {
          var okR = (Array.isArray(v) ? v : []).filter(function (r) {
            return f.cols.every(function (c) { return String((r && r[c.key]) || '').trim(); });
          }).length;
          if (okR > 0) filledF++;
          extraNotes.push(f.label + ' ' + okR + (f.key === 'acts' ? ' 堂' : ' 項'));
        } else if (f.type === 'multi') {
          if (Array.isArray(v) && v.length) filledF++;
        } else {
          if (String(v || '').trim()) filledF++;
          if (f.type === 'textarea' && f.min >= 300 && String(v || '').trim()) {
            extraNotes.push(f.label + ' ' + LX.countChars(v) + ' 字');
          }
        }
      });
      var fieldText = '已填 ' + filledF + '／' + totalF + ' 欄' + (extraNotes.length ? '（' + extraNotes.join('、') + '）' : '');
      rows.push(['表單欄位', fieldText]);
    } else if (item.def.kind === 'log') {
      var entries = item.log || [];
      var st = LX.logStats(item.plan.type, entries, item.def, item.plan.role);
      rows.push(['學習紀錄', entries.length + ' 筆・可認列 ' + st.counted + ' 小時（已登錄 ' + st.logged + ' 小時）']);
    }

    var files = item.files || [];
    var sisName = (LX.SIS && LX.SIS.name) || '東海學生資訊網';
    var sisCount = files.filter(function (f) { return f.source === sisName; }).length;
    var fileText = files.length + ' 個' + (sisCount ? '（含學生資訊網帶入 ' + sisCount + ' 份）' : '');
    rows.push(['附件檔案', fileText]);

    var signText = '本項目免簽名';
    if (item.def.sup) {
      var ss = LX.signStatus(item);
      if (ss === 'valid' && item.sign) {
        signText = '已簽名（' + item.sign.name + ' 老師・' + item.sign.method + '）';
      } else if (ss === 'stale') {
        signText = '簽名已失效（需重簽）';
      } else {
        signText = '尚未簽名';
      }
    }
    rows.push(['指導老師簽名', signText]);

    var short = tierShortText(item);
    return (
      (short ? '<div class="callout warn wrap" style="margin-top:12px">' + LX.esc(short) + '。</div>' : '') +
      '<div class="rowgroup" style="margin-top:12px">' +
        '<div class="faint" style="font-weight:600;margin-bottom:6px">本次送出摘要</div>' +
        rows.map(function (r, idx) {
          return (
            '<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;' + (idx > 0 ? 'border-top:1px solid var(--line);' : '') + 'font-size:14px">' +
              '<span class="faint" style="flex:none">' + LX.esc(r[0]) + '</span>' +
              '<span class="wrap num" style="text-align:right;font-weight:500;min-width:0">' + LX.esc(r[1]) + '</span>' +
            '</div>'
          );
        }).join('') +
      '</div>'
    );
  }

  function openSubmitSheet(item, triggerEl) {
    var desc = '送出後由勵學基金辦公室審核。';
    var lateWarn = isPastDue(item)
      ? '<div class="callout warn" style="margin-top:12px">已超過截止時間，送出後將標記為「逾期送出」，由承辦老師決定是否採計。</div>'
      : '';
    var titleText = item.state === 'returned' ? '確認重新送出' : '確認送出';
    var html =
      '<div class="sheet-head">' +
        '<h2>' + LX.esc(titleText) + '</h2>' +
        '<button type="button" class="iconbtn" data-act="close-sheet" aria-label="關閉">' + ICONS.close + '</button>' +
      '</div>' +
      '<div class="sheet-body">' +
        '<p class="wrap">' + LX.esc(desc) + '</p>' +
        renderSubmitSummary(item) +
        lateWarn +
        '<div class="field" style="margin-top:14px">' +
          '<label class="label" for="submit-note">給承辦老師的話（選填）</label>' +
          '<textarea class="textarea" id="submit-note" rows="3" style="min-height:88px" placeholder="若有需要說明事項可寫在這裡"></textarea>' +
        '</div>' +
        '<div id="submit-err"></div>' +
      '</div>' +
      '<div class="sheet-foot">' +
        '<button type="button" class="btn ghost" data-act="close-sheet">取消</button>' +
        '<button type="button" class="btn primary" id="lx-confirm-submit-btn" data-act="confirm-submit">' + LX.esc(titleText) + '</button>' +
      '</div>';
    openSheet(html, { kind: 'submit', itemId: item.id }, triggerEl, '#submit-note');
  }

  /* ---------- 主渲染 ---------- */
  function render() {
    var stu = currentStudent();
    var oldNav = document.getElementById('lx-nav'), navTop = oldNav ? oldNav.scrollTop : 0;
    dirty = {};
    pendingSyncRender = false;   // 整頁重畫就是最新內容，先前延後的重畫不必再做
    if (!stu) {
      currentItemId = null;
      lastRenderedState = null;
      lastRenderedSignStatus = null;
      pageEl.innerHTML = renderLogin();
      return;
    }
    var r = parseRoute(), html = '';
    var prevItem = currentItemId;
    currentItemId = r.name === 'item' ? r.id : null;
    if (currentItemId !== prevItem) {
      uploadErrMsg = '';
      uploadErrItemId = null;
      lastSaveFailed = false;
      lastSaveFailedItemId = null;
    }
    if (r.name === 'home') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderHome(stu); }
    else if (r.name === 'plan') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderPlan(stu, r.id); }
    else if (r.name === 'apply') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderApply(stu); }
    else if (r.name === 'all') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderAll(stu); }
    else if (r.name === 'activities') {
      lastRenderedState = null; lastRenderedSignStatus = null;
      if (r.filter) activityFilter = r.filter;
      html = renderActivities(stu);
    }
    else if (r.name === 'activity') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderActivityDetail(stu, r.id); }
    else if (r.name === 'money') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderMoney(stu); }
    else if (r.name === 'notices') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderNotices(stu); }
    else if (r.name === 'notice') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderNoticeDetail(stu, r.id); }
    else if (r.name === 'help') { lastRenderedState = null; lastRenderedSignStatus = null; html = renderHelp(stu); }
    else if (r.name === 'item') html = renderItem(stu, r.id);
    else { lastRenderedState = null; lastRenderedSignStatus = null; html = renderNotFound(stu); }
    /* 內容先產生，頂列與側欄後產生：打開公告會標為已讀，未讀數要用更新後的 */
    var top = renderTopbar(stu);
    pageEl.innerHTML = mqDesk.matches
      ? top + '<div class="shell stu"><nav class="sidenav" id="lx-nav" aria-label="主選單">' + renderSideNav(stu) + '</nav><div class="shell-main">' + html + '</div></div>'
      : top + html;
    placeSideNav(navTop);
  }

  /* 重畫後焦點放回同一個控制項；在表單欄位裡的話，連游標位置一起還原 */
  function renderKeepFocus() {
    var a = document.activeElement, info = captureFocusTarget(a), s = null, e = null, field = null;
    if (a && a.closest && a.closest('#lx-form')) {
      var list = a.closest('[data-rows-list]');
      if (a.name) field = '#lx-form [name="' + a.name + '"]';
      else if (list && a.getAttribute('data-row-col')) {
        var groups = Array.prototype.slice.call(list.querySelectorAll('.rowgroup'));
        field = { list: list.getAttribute('data-rows-list'), i: groups.indexOf(a.closest('.rowgroup')), col: a.getAttribute('data-row-col') };
      }
      try { s = a.selectionStart; e = a.selectionEnd; } catch (err) { /* date、select 沒有游標 */ }
    }
    var typingEl = isTyping();
    renderPreservingComment();
    if (field) {
      var el = null;
      if (typeof field === 'string') el = pageEl.querySelector(field);
      else {
        var g = pageEl.querySelectorAll('[data-rows-list="' + field.list + '"] .rowgroup')[field.i];
        el = g && g.querySelector('[data-row-col="' + field.col + '"]');
      }
      if (el && focusElSafely(el)) { try { if (s != null) el.setSelectionRange(s, e); } catch (err2) { /* ignore */ } }
    } else if (info) restoreFocusTarget(info);
    if (typingEl && isTyping()) keepInView(document.activeElement);   // 版面換位置時，正在打字的欄位要留在畫面裡
  }

  function keepInView(el) {   // 已經看得到就不動，免得畫面亂跳
    if (!el || !el.getBoundingClientRect) return;
    var b = el.getBoundingClientRect();
    if (b.top < 70 || b.bottom > window.innerHeight - 20) el.scrollIntoView({ block: 'center' });
  }
  function renderPreservingComment() {
    if (draftTimer) flushDraftNow(false);   // 重畫前先把剛打的字存好
    var commentEl = document.getElementById('lx-comment-input');
    var savedComment = commentEl ? commentEl.value : '';
    render();
    if (savedComment) {
      var nextComment = document.getElementById('lx-comment-input');
      if (nextComment) nextComment.value = savedComment;
    }
  }

  function applyDeferredSyncRender() {
    pendingSyncRender = false;
    /* 若目前在表單頁有待存草稿，但項目仍可編輯，先把使用者輸入存回 */
    if (draftTimer && currentItemId) {
      var cur = LX.item(currentItemId);
      if (cur && LX.editable(cur) && cur.def.kind === 'form') {
        flushDraftNow(false);
      } else {
        clearTimeout(draftTimer);
        draftTimer = null;
      }
    }
    renderPreservingComment();
  }

  /* ---------- 上傳處理 ---------- */
  function handleUploadFiles(itemId, fileList) {
    if (!fileList || !fileList.length) return;
    var item = LX.item(itemId);
    if (!item || !LX.editable(item)) return;
    var rejected = [];
    var added = 0;
    runLocal(function () {
      for (var i = 0; i < fileList.length; i++) {
        var f = fileList[i];
        var reason = validateFile(f);
        if (reason) {
          rejected.push(f.name + '（' + reason + '）');
        } else {
          LX.addFile(itemId, f);
          added++;
        }
      }
    });
    if (rejected.length) {
      uploadErrItemId = itemId;
      uploadErrMsg = '以下檔案無法上傳：' + rejected.join('；');
      showToast('部分檔案未上傳：' + rejected[0], null, 4500);
    } else if (added > 0) {
      uploadErrMsg = '';
      uploadErrItemId = null;
      showToast('已上傳 ' + added + ' 個檔案');
    }
    renderPreservingComment();
  }

  /* ---------- 事件委派 ---------- */
  appEl.addEventListener('click', function (e) {
    var hashLink = e.target.closest('a[href^="#"]');
    if (hashLink) {
      var navMode = hashLink.getAttribute('data-nav');
      navIntent = navMode === 'back' ? 'back' : 'forward';
    }
    var el = e.target.closest('[data-act]');
    if (!el) {   // 電腦版表格整列可點；正在選取文字時不跳頁
      var row = e.target.closest('tr[data-href]');
      if (row && !hashLink && !String(window.getSelection ? window.getSelection() : '').trim()) { navIntent = 'forward'; location.hash = row.getAttribute('data-href'); }
      return;
    }
    var act = el.getAttribute('data-act');
    if (Date.now() - sheetClosedAt < 350 && e.detail > 1) return;   // 在面板按鈕上連點兩下，第二下不能落到底下的按鈕

    if (act === 'skip-main') {
      var mainEl = pageEl.querySelector('main.page');
      if (mainEl) {
        if (!mainEl.hasAttribute('tabindex')) mainEl.setAttribute('tabindex', '-1');
        focusElSafely(mainEl);
        try { mainEl.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (errSkip) { /* ignore */ }
      }
      return;
    }

    if (act === 'tour-next') {
      tourStep = Math.min(TOUR_STEPS.length - 1, tourStep + 1);
      render();
      return;
    }
    if (act === 'tour-prev') {
      tourStep = Math.max(0, tourStep - 1);
      render();
      return;
    }
    if (act === 'tour-skip' || act === 'tour-done') {
      var tourStu = currentStudent();
      if (tourStu) markTourSeen(tourStu.id);
      tourStep = 0;
      render();
      return;
    }
    if (act === 'replay-tour') {
      var rStu = currentStudent();
      if (rStu) resetTourSeen(rStu.id);
      tourStep = 0;
      navIntent = 'forward';
      if (normHash(location.hash) !== '#/') {
        location.hash = '#/';
      } else {
        render();
        window.scrollTo(0, 0);
      }
      return;
    }

    if (act === 'login-sso' || act === 'login-student' || act === 'login') {
      setStudentId(act === 'login-student' && el.getAttribute('data-id') ? el.getAttribute('data-id') : DEMO_STUDENT_ID);
      if (location.hash !== '#/') location.hash = '#/';
      else render();
      if (act === 'login-sso') {
        showToast('示範站以陳映潔的身分登入；正式版會導向學校單一登入', null, 4200);
      }
      return;
    }
    if (act === 'login-office') {
      try { sessionStorage.setItem('lx-teacher', 'office'); } catch (err) { /* ignore */ }
      location.href = 'teacher/';
      return;
    }
    if (act === 'logout') {
      flushDraftNow(false);
      if (sheetEl.open) closeSheet(false, true);
      hideToast();
      setStudentId('');
      render();
      return;
    }
    if (act === 'close-sheet') {
      closeSheet(false, false);
      return;
    }
    if (act === 'toast-undo') {
      var fn = toastUndoFn;
      hideToast();
      if (fn) fn();
      return;
    }
    if (act === 'notice-filter') {
      noticeFilter = el.getAttribute('data-filter') || '全部';
      renderKeepFocus();
      return;
    }
    if (act === 'activity-filter') {
      activityFilter = el.getAttribute('data-filter') || '全部';
      renderKeepFocus();
      return;
    }
    if (act === 'toggle-save-activity') {
      var savStu = currentStudent();
      var savId = el.getAttribute('data-activity-id');
      if (!savStu || !savId) return;
      var nowSaved = runLocal(function () { return LX.toggleSaved(savStu.id, savId); });
      renderKeepFocus();
      showToast(nowSaved ? '已收藏活動' : '已取消收藏');
      return;
    }
    if (act === 'download-ics') {
      var icsId = el.getAttribute('data-activity-id');
      var icsAct = icsId ? LX.activity(icsId) : null;
      if (icsAct) downloadActivityIcs(icsAct);
      return;
    }
    if (act === 'share-activity') {
      var shId = el.getAttribute('data-activity-id');
      var shAct = shId ? LX.activity(shId) : null;
      var shUrl = location.href;
      if (typeof navigator.share === 'function') {
        try {
          navigator.share({
            title: shAct ? shAct.title : document.title,
            text: shAct ? (shAct.title + '（' + activityTimeRange(shAct, true) + '）') : '',
            url: shUrl
          }).catch(function (err) {
            if (err && err.name !== 'AbortError') {
              copyTextWithFallback(shUrl, '已複製活動連結');
            }
          });
        } catch (err2) {
          copyTextWithFallback(shUrl, '已複製活動連結');
        }
      } else {
        copyTextWithFallback(shUrl, '已複製活動連結');
      }
      return;
    }
    if (act === 'apply-plan') {
      var apStu = currentStudent(), apType = el.getAttribute('data-type');
      var np = apStu && runLocal(function () { return LX.createPlan(apStu.id, apType); });
      if (!np) { render(); showToast('這個面向目前不能申請，畫面已更新'); return; }
      navIntent = 'forward';
      location.hash = '#/item/' + np.id + '-' + LX.ITEM_DEFS[apType][0].key;
      showToast('已建立「' + LX.PLAN_TYPES[apType].name + '」，請填寫申請表');
      return;
    }
    if (act === 'cancel-plan') {
      var cpId = el.getAttribute('data-plan'), cp = LX.plan(cpId), cpStu = currentStudent();
      if (!cp || !cpStu || cp.studentId !== cpStu.id) return;
      if (!window.confirm('確定要取消「' + LX.PLAN_TYPES[cp.type].name + '」的申請嗎？已填的內容會一起刪除，無法復原。')) return;
      var okCp = runLocal(function () { return LX.cancelPlan(cpId); });
      if (okCp) { navIntent = 'back'; location.hash = '#/'; } else render();
      showToast(okCp ? '已取消申請' : '申請表已經送出過，不能取消');
      return;
    }
    if (act === 'mark-all-read') {
      var curStu = currentStudent();
      if (!curStu) return;
      runLocal(function () { LX.markAllRead(curStu.id); });
      render();
      showToast('已將全部公告標為已讀');
      return;
    }

    var item = currentItemId ? LX.item(currentItemId) : null;
    if (!item) return;

    if (act === 'jump-missing') {
      jumpToMissingTarget(
        item,
        el.getAttribute('data-mkind') || '',
        el.getAttribute('data-mkey') || '',
        el.getAttribute('data-mslot') || '',
        el.getAttribute('data-mentry') || ''
      );
      return;
    }

    if (act === 'withdraw') {
      var okW = runLocal(function () { return LX.withdraw(item.id); });
      renderPreservingComment();
      if (okW) {
        showToast('已撤回為草稿，修改後請記得重新送出');
      } else {
        showToast('狀態已更新，目前無法撤回');
      }
      return;
    }
    if (act === 'toggle-multi') {
      var pressed = el.getAttribute('aria-pressed') === 'true';
      el.setAttribute('aria-pressed', pressed ? 'false' : 'true');
      var mKey = el.getAttribute('data-key');
      var mErr = pageEl.querySelector('[data-err-for="' + mKey + '"]');
      if (mErr) mErr.innerHTML = '';
      dirty[mKey] = true;
      scheduleDraftSave();
      return;
    }
    if (act === 'add-row') {
      var addKey = el.getAttribute('data-key');
      var dataA = collectFormData(item);
      if (!dataA) return;
      var arrA = Array.isArray(dataA[addKey]) ? dataA[addKey].slice() : [];
      arrA.push({});
      dataA[addKey] = arrA;
      dirty[addKey] = true;
      if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
      runLocal(function () { LX.saveDraft(item.id, pickDirty(dataA)); });
      renderPreservingComment();
      var newList = pageEl.querySelectorAll('[data-rows-list="' + addKey + '"] .rowgroup');
      if (newList.length) {
        var firstCtrl = newList[newList.length - 1].querySelector('[data-row-col]');
        if (firstCtrl) focusElSafely(firstCtrl);
      }
      return;
    }
    if (act === 'del-row') {
      var delKey = el.getAttribute('data-key');
      var delIdx = Number(el.getAttribute('data-idx'));
      var dataD = collectFormData(item);
      if (!dataD) return;
      var prevArr = Array.isArray(dataD[delKey]) ? dataD[delKey].map(function (r) { return Object.assign({}, r); }) : [];
      var removedRow = prevArr[delIdx];
      var arrD = prevArr.slice();
      arrD.splice(delIdx, 1);
      dataD[delKey] = arrD;
      dirty[delKey] = true;
      if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
      runLocal(function () { LX.saveDraft(item.id, pickDirty(dataD)); });
      renderPreservingComment();
      var hasContent = removedRow && Object.keys(removedRow).some(function (k) { return String(removedRow[k] || '').trim(); });
      if (hasContent) {
        showToast('已刪除第 ' + (delIdx + 1) + ' 項', function () {
          var latest = LX.item(item.id);
          if (!latest || !LX.editable(latest)) return;
          var restoreData = {};
          restoreData[delKey] = prevArr;
          runLocal(function () { LX.saveDraft(item.id, restoreData); });
          renderPreservingComment();
        }, 5000);
      }
      focusAfterDelete('del-row', delIdx, e.detail === 0 && hasContent);
      return;
    }
    if (act === 'sis-fetch') {
      var sisSlot = el.getAttribute('data-slot-name');
      if (!sisSlot || !LX.editable(item)) return;
      flushDraftNow(false);
      var fetched = runLocal(function () { return LX.fetchFromSIS(item.id, sisSlot); });
      if (fetched) {
        uploadErrMsg = '';
        uploadErrItemId = null;
        renderPreservingComment();
        showToast('已從學生資訊網帶入「' + sisSlot + '」');
      } else {
        showToast('目前無法從學生資訊網帶入「' + sisSlot + '」');
      }
      return;
    }
    if (act === 'sis-fetch-all') {
      if (!LX.editable(item) || item.def.kind !== 'form') return;
      var fKeyAll = el.getAttribute('data-field-key');
      var formFields = LX.FORMS[item.def.form] || [];
      var targetField = formFields.filter(function (ff) { return ff.type === 'files' && ff.sis && (!fKeyAll || ff.key === fKeyAll); })[0];
      if (!targetField || !targetField.list || !targetField.list.length) return;
      flushDraftNow(false);
      var countFetched = 0;
      runLocal(function () {
        targetField.list.forEach(function (slotName) {
          if (LX.fetchFromSIS(item.id, slotName)) countFetched++;
        });
      });
      if (countFetched > 0) {
        uploadErrMsg = '';
        uploadErrItemId = null;
        renderPreservingComment();
        showToast('已從學生資訊網帶入全部 ' + countFetched + ' 份資料');
      } else {
        showToast('目前無法從學生資訊網帶入資料');
      }
      return;
    }
    if (act === 'pick-slot-file') {
      var sIdx = el.getAttribute('data-slot-idx');
      var input = pageEl.querySelector('input[data-slot-input="' + sIdx + '"]');
      if (input) input.click();
      return;
    }
    if (act === 'open-upload') {
      var upInput = document.getElementById('lx-upload-input');
      if (upInput) upInput.click();
      return;
    }
    if (act === 'del-file') {
      var fId = el.getAttribute('data-file'), posF = sameActs(el).indexOf(el);
      var atF = (item.files || []).map(function (o) { return o.id; }).indexOf(fId);
      var removedF = runLocal(function () { return LX.removeFile(item.id, fId); });
      renderPreservingComment();
      if (removedF) {
        showToast('已移除檔案', function () {
          runLocal(function () { LX.restoreFile(item.id, removedF, atF); });
          renderPreservingComment();
        }, 5000);
        focusAfterDelete('del-file', posF, e.detail === 0);
      }
      return;
    }
    if (act === 'log-sort') {
      ensureLogViewState(item.id);
      logViewState.desc = !logViewState.desc;
      el.textContent = logViewState.desc ? '由新到舊' : '由舊到新';
      updateLogListLive(item);
      return;
    }
    if (act === 'log-filter-all') {
      ensureLogViewState(item.id);
      logViewState.query = '';
      logViewState.onlyFlagged = false;
      logViewState.month = '';
      renderKeepFocus();
      return;
    }
    if (act === 'log-filter-flag') {
      ensureLogViewState(item.id);
      logViewState.onlyFlagged = !logViewState.onlyFlagged;
      renderKeepFocus();
      return;
    }
    if (act === 'log-filter-month') {
      ensureLogViewState(item.id);
      var mVal = el.getAttribute('data-month') || '';
      logViewState.month = logViewState.month === mVal ? '' : mVal;
      renderKeepFocus();
      return;
    }
    if (act === 'log-clear-filter') {
      ensureLogViewState(item.id);
      logViewState.query = '';
      logViewState.onlyFlagged = false;
      logViewState.month = '';
      renderPreservingComment();
      return;
    }
    if (act === 'add-log') {
      openLogSheet(item, null, el);
      return;
    }
    if (act === 'edit-log') {
      openLogSheet(item, el.getAttribute('data-entry'), el);
      return;
    }
    if (act === 'del-log') {
      var eId = el.getAttribute('data-entry'), posE = sameActs(el).indexOf(el);
      var wasValidDel = item.def.sup && LX.signStatus(item) === 'valid';
      var atE = (item.log || []).map(function (o) { return o.id; }).indexOf(eId);
      var removedE = runLocal(function () { return LX.removeLog(item.id, eId); });
      var freshDel = LX.item(item.id);
      var becameStaleDel = wasValidDel && freshDel && LX.signStatus(freshDel) === 'stale';
      renderPreservingComment();
      if (removedE) {
        showToast(becameStaleDel ? '已刪除紀錄（內容已變動，需請老師重新簽名）' : '已刪除一筆紀錄', function () {
          runLocal(function () { LX.restoreLog(item.id, removedE, atE); });
          renderPreservingComment();
        }, 5000);
        focusAfterDelete('del-log', posE, e.detail === 0);
      }
      return;
    }
    if (act === 'log-copy-prev') {
      if (!activeSheet || activeSheet.kind !== 'log') return;
      var prevE = lastLogEntry(item);
      var txtEl = document.getElementById('sl-text');
      if (prevE && prevE.text && txtEl) {
        txtEl.value = prevE.text;
        refreshLogSheetState(false);
        focusElSafely(txtEl);
        try { txtEl.setSelectionRange(txtEl.value.length, txtEl.value.length); } catch (err) { /* ignore */ }
        showToast('已帶入上一筆內容，可直接修改');
      }
      return;
    }
    if (act === 'save-log' || act === 'save-log-next') {
      if (savingLog || !activeSheet || activeSheet.kind !== 'log') return;
      var keepOpen = act === 'save-log-next';
      var entry = readLogSheetEntry();
      if (!entry) return;
      activeSheet.triedSubmit = true;
      var errs = refreshLogSheetState(true);
      if (errs && errs.length) {
        var firstErrEl = document.getElementById(errs[0].fieldId);
        if (firstErrEl) scrollAndFocus(firstErrEl);
        return;
      }
      savingLog = true;
      var saveBtn = document.getElementById('sl-save');
      var saveNextBtn = document.getElementById('sl-save-next');
      if (saveBtn) saveBtn.disabled = true;
      if (saveNextBtn) saveNextBtn.disabled = true;
      entry.text = String(entry.text || '').trim();
      var isEdit = !!entry.id;
      var wasValidLog = item.def.sup && LX.signStatus(item) === 'valid';
      try {
        var savedEntry = runLocal(function () { return LX.upsertLog(item.id, entry); });
        var freshLog = LX.item(item.id);
        if (!savedEntry) {   // 別的分頁已經送出，或刪掉了正在改的這一筆：不關面板，打好的內容留著
          var gone = freshLog && LX.editable(freshLog);
          if (gone) activeSheet.entryId = null;
          var slErr = document.getElementById('sl-err');
          if (slErr) slErr.innerHTML = '<div class="callout danger wrap" role="alert" style="margin-top:12px">' + (gone
            ? '這筆紀錄已在別的分頁刪除。再按一次「儲存」會存成新的一筆。' : '這個項目已經送出，不能再改學習紀錄；要修改請先到項目頁按「撤回修改」。內容還沒存，請先複製。') + '</div>';
          if (saveBtn) saveBtn.disabled = false;
          if (saveNextBtn) saveNextBtn.disabled = false;
          return;
        }
        activeSheet.saved = true;
        delete sheetStash[stashKey(activeSheet)];
        var becameStaleLog = wasValidLog && freshLog && LX.signStatus(freshLog) === 'stale';
        if (keepOpen && !isEdit && freshLog) {
          var nextCount = (activeSheet.savedCount || 0) + 1;
          activeSheet.entryId = null;
          activeSheet.saved = false;
          activeSheet.triedSubmit = false;
          activeSheet.savedCount = nextCount;
          renderPreservingComment();
          sheetEl.innerHTML = buildLogSheetHtml(freshLog, null, nextCount);
          refreshLogSheetState(false);
          var nextTextEl = document.getElementById('sl-text');
          if (nextTextEl) focusElSafely(nextTextEl);
          var nextMsg = '已儲存第 ' + nextCount + ' 筆，可繼續新增下一筆';
          if (becameStaleLog) nextMsg += '（需請老師重新簽名）';
          showToast(nextMsg, null, becameStaleLog ? 4200 : 2800);
        } else {
          var targetAfter = closeSheet(false, true);
          renderPreservingComment();
          var logMsg = isEdit ? '已更新學習紀錄' : '已新增學習紀錄';
          if (becameStaleLog) logMsg += '（內容已修改，需請老師重新簽名）';
          showToast(logMsg, null, becameStaleLog ? 4200 : 2800);
          restoreFocusTarget(targetAfter);
          var savedRow = mqDesk.matches && pageEl.querySelector('[data-entry-row="' + savedEntry.id + '"]');
          if (savedRow) { savedRow.classList.add('just-saved'); keepInView(savedRow); }
        }
      } finally {
        savingLog = false;
      }
      return;
    }
    if (act === 'open-sign-inperson' || act === 'open-sign-link') {
      flushDraftNow(false);
      var freshForSign = LX.item(item.id);
      if (!freshForSign || !LX.editable(freshForSign)) {
        renderPreservingComment();
        showToast('狀態已更新，目前無法簽名');
        return;
      }
      var preMiss = LX.missingBeforeSign(freshForSign);
      if (preMiss.length) {
        validateAndFocusMissing(freshForSign);
        return;
      }
      if (act === 'open-sign-inperson') openSignInPersonSheet(freshForSign, el);
      else openSignLinkSheet(freshForSign, el);
      return;
    }
    if (act === 'sign-clear-pad') {
      if (signPadCtrl) signPadCtrl.clear();
      var sgErrClr = document.getElementById('sg-err');
      if (sgErrClr) sgErrClr.innerHTML = '';
      return;
    }
    if (act === 'sign-submit') {
      if (signingNow || !activeSheet || activeSheet.kind !== 'sign') return;
      var curSignItem = LX.item(activeSheet.itemId);
      if (!curSignItem || !LX.editable(curSignItem)) {
        closeSheet(false, true);
        renderPreservingComment();
        showToast('狀態已更新，目前無法簽名');
        return;
      }
      var sgNameEl = document.getElementById('sg-name');
      var sgTitleEl = document.getElementById('sg-title');
      var sgCommentEl = document.getElementById('sg-comment');
      var sgErrEl = document.getElementById('sg-err');
      var sgName = sgNameEl ? sgNameEl.value.trim() : '';
      var sgTitle = sgTitleEl ? sgTitleEl.value.trim() : '';
      var sgComment = sgCommentEl ? sgCommentEl.value.trim() : '';
      var hasInk = !!(signPadCtrl && signPadCtrl.hasStroke());

      var sgErrs = [];
      var focusFirst = null;
      if (sgNameEl) { sgNameEl.style.borderColor = ''; sgNameEl.removeAttribute('aria-invalid'); }
      if (sgCommentEl) { sgCommentEl.style.borderColor = ''; sgCommentEl.removeAttribute('aria-invalid'); }
      if (!sgName) {
        sgErrs.push('請填寫老師姓名');
        if (sgNameEl) { sgNameEl.style.borderColor = 'var(--danger)'; sgNameEl.setAttribute('aria-invalid', 'true'); }
        if (!focusFirst) focusFirst = sgNameEl;
      }
      if (curSignItem.def.signComment && LX.countChars(sgComment) < 10) {
        sgErrs.push('期末成果評估表需要老師的評估與意見（至少 10 字，目前 ' + LX.countChars(sgComment) + ' 字）');
        if (sgCommentEl) { sgCommentEl.style.borderColor = 'var(--danger)'; sgCommentEl.setAttribute('aria-invalid', 'true'); }
        if (!focusFirst) focusFirst = sgCommentEl;
      }
      if (!hasInk) {
        sgErrs.push('請老師在白色簽名框內手寫簽名');
      }
      if (sgErrs.length) {
        if (sgErrEl) {
          sgErrEl.innerHTML =
            '<div class="callout danger" role="alert" style="margin-top:12px"><ul style="margin:0;padding-left:18px">' +
              sgErrs.map(function (m) { return '<li class="wrap">' + LX.esc(m) + '</li>'; }).join('') +
            '</ul></div>';
        }
        if (focusFirst) scrollAndFocus(focusFirst);
        return;
      }

      signingNow = true;
      var sgBtn = document.getElementById('sg-submit-btn');
      if (sgBtn) sgBtn.disabled = true;
      try {
        var imgData = signPadCtrl.toDataURL();
        var sRes = runLocal(function () {
          return LX.signItem(curSignItem.id, {
            name: sgName,
            title: sgTitle,
            comment: sgComment,
            img: imgData,
            seen: activeSheet.seen,
            method: '當面簽名',
            device: window.LXSignPad ? LXSignPad.deviceDesc() : ''
          });
        });
        if (sRes.changed) {   // 開著面板時別的分頁改了內容：重開面板給老師看最新版，姓名與評語帶回來
          stashSheet();
          var kept = sheetStash[stashKey(activeSheet)];
          signingNow = false;
          openSignInPersonSheet(LX.item(curSignItem.id), null);
          if (kept) delete sheetStash[stashKey(activeSheet)];
          var chErr = document.getElementById('sg-err');
          if (chErr) chErr.innerHTML = '<div class="callout danger wrap" role="alert" style="margin-top:12px">' + LX.esc(sRes.msg) + '</div>';
          sheetEl.querySelector('.sheet-body').scrollTop = 0;
          showToast(sRes.msg, null, 5000);
          return;
        }
        if (sRes.ok) {
          activeSheet.saved = true;
          var targetAfterSign = closeSheet(false, true);
          renderPreservingComment();
          showToast('已取得老師簽名');
          restoreFocusTarget(targetAfterSign);
        } else {
          if (sgBtn) sgBtn.disabled = false;
          if (sgErrEl) {
            sgErrEl.innerHTML = '<div class="callout danger wrap" role="alert" style="margin-top:12px">' + LX.esc(sRes.msg || '簽名失敗，請稍後再試') + '</div>';
          }
        }
      } finally {
        signingNow = false;
      }
      return;
    }
    if (act === 'copy-sign-link') {
      var urlInput = document.getElementById('sg-link-url');
      var copyHint = document.getElementById('sg-copy-hint');
      var linkUrl = (activeSheet && activeSheet.url) || (urlInput ? urlInput.value : '');
      if (!linkUrl) return;
      var fallbackCopy = function () {
        if (urlInput) {
          focusElSafely(urlInput);
          try { urlInput.select(); urlInput.setSelectionRange(0, linkUrl.length); } catch (err) { /* ignore */ }
        }
        var okExec = false;
        try { okExec = document.execCommand && document.execCommand('copy'); } catch (err2) { okExec = false; }
        if (copyHint) {
          copyHint.textContent = okExec ? '已複製簽名連結。' : '無法自動複製，已全選上方網址，請長按或按 Ctrl+C 手動複製。';
        }
        showToast(okExec ? '已複製簽名連結' : '已全選連結，請手動複製');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          navigator.clipboard.writeText(linkUrl).then(function () {
            if (copyHint) copyHint.textContent = '已複製簽名連結。';
            showToast('已複製簽名連結');
          }, fallbackCopy);
        } catch (errClip) {
          fallbackCopy();
        }
      } else {
        fallbackCopy();
      }
      return;
    }
    if (act === 'share-sign-link') {
      if (typeof navigator.share !== 'function' || !activeSheet || !activeSheet.url) return;
      try {
        navigator.share({
          title: activeSheet.title || '勵學基金指導老師簽名',
          text: '請老師協助為勵學基金項目簽名（72 小時內有效）：',
          url: activeSheet.url
        }).catch(function () { /* 使用者取消分享不報錯 */ });
      } catch (err) { /* ignore */ }
      return;
    }
    if (act === 'ask-clear-sign') {
      openClearSignSheet(item, el);
      return;
    }
    if (act === 'confirm-clear-sign') {
      if (!activeSheet || activeSheet.kind !== 'clear-sign') return;
      var okClr = runLocal(function () { return LX.clearSign(activeSheet.itemId); });
      var targetAfterClr = closeSheet(false, true);
      renderPreservingComment();
      showToast(okClr ? '已清除簽名' : '目前無法清除簽名');
      restoreFocusTarget(targetAfterClr);
      return;
    }
    if (act === 'save-draft') {
      flushDraftNow(true);
      if (!lastSaveFailed) showToast('已儲存草稿');
      return;
    }
    if (act === 'open-submit') {
      flushDraftNow(false);
      var fresh = LX.item(item.id);
      if (!fresh || !LX.editable(fresh)) {
        renderPreservingComment();
        showToast('狀態已更新，目前無法送出');
        return;
      }
      if (!LX.isOpen(fresh)) {
        showToast(LX.fmtDateTime(fresh.def.opens) + ' 起才開放繳交');
        return;
      }
      if (!validateAndFocusMissing(fresh)) {
        updateActionbarLive(fresh, null, null);
        return;
      }
      openSubmitSheet(fresh, el);
      return;
    }
    if (act === 'confirm-submit') {
      if (submitting || !activeSheet || activeSheet.kind !== 'submit') return;
      var curItem = LX.item(item.id);
      if (!curItem || !LX.editable(curItem)) {
        closeSheet(false, true);
        renderPreservingComment();
        showToast('狀態已更新，目前無法送出');
        return;
      }
      submitting = true;
      var cBtn = document.getElementById('lx-confirm-submit-btn');
      if (cBtn) cBtn.disabled = true;
      try {
        var noteEl = document.getElementById('submit-note');
        var note = noteEl ? noteEl.value.trim() : '';
        var res = runLocal(function () { return LX.submit(item.id, note); });
        if (res.ok) {
          var targetAfterSub = closeSheet(false, true);
          renderPreservingComment();
          showToast('已送出，審核中');
          restoreFocusTarget(targetAfterSub);
        } else {
          if (cBtn) cBtn.disabled = false;
          var errEl = document.getElementById('submit-err');
          if (errEl) {
            errEl.innerHTML =
              '<div class="callout danger" role="alert" style="margin-top:12px">' +
                '<div>尚有以下項目未完成：</div>' +
                '<ul style="margin:6px 0 0;padding-left:18px">' +
                  (res.missing || []).map(function (m) { return '<li class="wrap">' + LX.esc(m) + '</li>'; }).join('') +
                '</ul>' +
              '</div>';
          }
        }
      } finally {
        submitting = false;
      }
      return;
    }
    if (act === 'send-comment') {
      var ta = document.getElementById('lx-comment-input');
      if (!ta) return;
      var txt = ta.value.trim();
      if (!txt) { focusElSafely(ta); return; }
      ta.value = '';
      runLocal(function () { LX.comment(item.id, 'student', txt); });
      render();
      showToast('已送出留言');
      return;
    }
  });

  appEl.addEventListener('input', function (e) {
    if (sheetEl.open && sheetEl.contains(e.target)) {
      if (activeSheet && activeSheet.kind === 'log') refreshLogSheetState(false);
      else if (activeSheet && activeSheet.kind === 'sign') {
        if (e.target && e.target.getAttribute && e.target.getAttribute('aria-invalid') === 'true') {
          e.target.style.borderColor = '';
          e.target.removeAttribute('aria-invalid');
        }
        var sgErr = document.getElementById('sg-err');
        if (sgErr) sgErr.innerHTML = '';
        refreshSignSheetState();
      }
      return;
    }
    if (e.target && e.target.id === 'lx-log-search' && currentItemId) {
      var logItem = LX.item(currentItemId);
      if (logItem) {
        ensureLogViewState(logItem.id);
        logViewState.query = e.target.value;
        updateLogListLive(logItem);
      }
      return;
    }
    var formEl = e.target.closest('#lx-form');
    if (formEl) {
      if (e.target.getAttribute('aria-invalid') === 'true') {
        e.target.style.borderColor = '';
        e.target.removeAttribute('aria-invalid');
      }
      var fKey = e.target.name || e.target.getAttribute('data-row-key');
      if (fKey) {
        var fErr = formEl.querySelector('[data-err-for="' + fKey + '"]');
        if (fErr) fErr.innerHTML = '';
      }
      if (e.target.tagName === 'TEXTAREA' && e.target.name) {
        var min = Number(e.target.getAttribute('data-min')) || 0;
        var cnt = LX.countChars(e.target.value);
        var counterEl = formEl.querySelector('[data-counter="' + e.target.name + '"]');
        if (counterEl) {
          if (min) {
            counterEl.textContent = cnt + '／' + min + ' 字';
            counterEl.className = 'counter ' + (cnt < min ? 'short' : 'okc');
          } else {
            counterEl.textContent = '已寫 ' + cnt + ' 字';
            counterEl.className = 'counter';
          }
        }
      }
      markDirty(e.target);
      scheduleDraftSave();
    }
  });

  appEl.addEventListener('change', function (e) {
    if (sheetEl.open && sheetEl.contains(e.target)) {
      if (activeSheet && activeSheet.kind === 'log') refreshLogSheetState(false);
      return;
    }
    var target = e.target;
    if (!currentItemId) return;
    var item = LX.item(currentItemId);
    if (!item || !LX.editable(item)) return;

    if (target.id === 'lx-upload-input') {
      handleUploadFiles(item.id, target.files);
      target.value = '';
      return;
    }
    if (target.hasAttribute('data-slot-input')) {
      var slotName = target.getAttribute('data-slot-name');
      var file = target.files && target.files[0];
      target.value = '';
      if (!file) return;
      var badReason = validateFile(file);
      if (badReason) {
        uploadErrItemId = item.id;
        uploadErrMsg = '「' + slotName + '」上傳失敗：' + file.name + '（' + badReason + '）';
        showToast('無法上傳：' + badReason, null, 4500);
        renderPreservingComment();
        return;
      }
      uploadErrMsg = '';
      uploadErrItemId = null;
      flushDraftNow(false);
      runLocal(function () { LX.addFile(item.id, file, slotName); });
      renderPreservingComment();
      showToast('已上傳「' + slotName + '」');
      return;
    }
    if (target.closest('#lx-form')) {
      if (target.getAttribute('aria-invalid') === 'true') {
        target.style.borderColor = '';
        target.removeAttribute('aria-invalid');
      }
      var cKey = target.name || target.getAttribute('data-row-key');
      if (cKey) {
        var fErr = pageEl.querySelector('[data-err-for="' + cKey + '"]');
        if (fErr) fErr.innerHTML = '';
      }
      markDirty(target);
      scheduleDraftSave();
    }
  });

  appEl.addEventListener('submit', function (e) {
    e.preventDefault();
  });

  appEl.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && e.target.getAttribute('data-act') === 'open-upload') {
      e.preventDefault();
      var upInput = document.getElementById('lx-upload-input');
      if (upInput) upInput.click();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && sheetEl.open && activeSheet && activeSheet.kind === 'log') {
      var saveBtn = document.getElementById('sl-save');
      if (saveBtn) {
        e.preventDefault();
        saveBtn.click();
      }
    }
  });

  document.addEventListener('keydown', function (e) {   // Ctrl＋S：表單頁存草稿，不要跳出瀏覽器的另存新檔
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 's' || sheetEl.open || composing) return;
    var sv = pageEl.querySelector('[data-act="save-draft"]');
    if (sv) { e.preventDefault(); sv.click(); }
  });
  appEl.addEventListener('compositionstart', function () { composing = true; });
  appEl.addEventListener('compositionend', function () {
    composing = false;
    if (pendingSyncRender && draftTimer === null) setTimeout(function () {   // 選字時延後的重畫，選完就補上；表單欄位由自動存檔那邊接手
      if (pendingSyncRender && !composing && !sheetEl.open && draftTimer === null && !Object.keys(dirty).length) renderKeepFocus();
    }, 0);
  });
  appEl.addEventListener('focusout', function () {
    if (!pendingSyncRender) return;
    setTimeout(function () {
      if (pendingSyncRender && !isTyping() && !sheetEl.open) {
        applyDeferredSyncRender();
      }
    }, 0);
  });

  appEl.addEventListener('dragover', function (e) {
    var dz = e.target.closest('.dropzone');
    if (!dz) return;
    e.preventDefault();
    dz.classList.add('drag');
  });
  appEl.addEventListener('dragleave', function (e) {
    var dz = e.target.closest('.dropzone');
    if (!dz) return;
    if (!dz.contains(e.relatedTarget)) dz.classList.remove('drag');
  });
  appEl.addEventListener('drop', function (e) {
    var dz = e.target.closest('.dropzone');
    if (!dz) return;
    e.preventDefault();
    dz.classList.remove('drag');
    if (currentItemId && e.dataTransfer && e.dataTransfer.files) {
      handleUploadFiles(currentItemId, e.dataTransfer.files);
    }
  });

  /* 面板關閉：Esc 與點背景 */
  sheetEl.addEventListener('cancel', function (e) {
    e.preventDefault();
    closeSheet(false, false);
  });
  var sheetDownOut = false;   // 按下時就在面板外才算點背景；拖曳選字放開時滑到面板外不算
  sheetEl.addEventListener('pointerdown', function (e) { sheetDownOut = e.target === sheetEl; });
  sheetEl.addEventListener('click', function (e) {
    if (e.target === sheetEl && sheetDownOut) {
      var rect = sheetEl.getBoundingClientRect();
      var inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (!inside) closeSheet(false, false);
    }
  });

  /* 返回手勢先關面板，不離開頁面 */
  window.addEventListener('popstate', function () {
    if (pendingBackCount > 0) {
      pendingBackCount--;
      return;
    }
    if (sheetEl.open) {
      closeSheet(true, false);
    }
  });

  window.addEventListener('scroll', function () {
    if (!sheetEl.open && currentRouteHash) {
      routeScroll[currentRouteHash] = window.scrollY || window.pageYOffset || 0;
    }
  }, { passive: true });

  window.addEventListener('hashchange', function () {
    syncActivityFilterFromHash();
    var prevHash = currentRouteHash;
    var nextHash = normHash(location.hash);
    if (prevHash && !sheetEl.open) {
      routeScroll[prevHash] = window.scrollY || window.pageYOffset || 0;
    }
    flushDraftNow(false);
    if (sheetEl.open) {
      stashSheet();
      destroySignPad();
      activeSheet = null;
      lastSheetTrigger = null;
      sheetEl.style.cssText = '';
      sheetEl.close();
      sheetEl.innerHTML = '';
    }
    pendingSyncRender = false;

    var isBack = false;
    var intent = navIntent;
    navIntent = null;
    if (intent === 'back') {
      isBack = true;
      var bIdx = navStack.lastIndexOf(nextHash);
      if (bIdx >= 0) navStack = navStack.slice(0, bIdx + 1);
      else navStack = [nextHash];
    } else if (intent === 'forward') {
      isBack = false;
    } else if (navStack.length >= 2 && navStack[navStack.length - 2] === nextHash) {
      navStack.pop();
      isBack = true;
    }
    if (!isBack) {
      if (navStack[navStack.length - 1] !== nextHash) navStack.push(nextHash);
      if (/^#\/item\//.test(nextHash) && (prevHash === '#/' || prevHash === '#/all' || /^#\/plan\//.test(prevHash))) {
        itemReturnMap[nextHash] = {
          hash: prevHash,
          label: prevHash === '#/' ? '首頁' : (prevHash === '#/all' ? '全部項目' : '')
        };
      }
      if (/^#\/activity\//.test(nextHash) && (prevHash === '#/' || prevHash === '#/activities')) {
        activityReturnMap[nextHash] = {
          hash: prevHash,
          label: prevHash === '#/' ? '返回首頁' : '返回活動列表'
        };
      }
    }
    var targetY = (isBack && routeScroll[nextHash] != null) ? routeScroll[nextHash] : 0;
    if (mqDesk.matches && /^#\/notices?(\/|$)/.test(prevHash || '') && /^#\/notices?(\/|$)/.test(nextHash)) targetY = window.scrollY;   // 左邊列表留在原位，只換右邊內文
    currentRouteHash = nextHash;

    render();
    var h1 = pageEl.querySelector('h1');   // 換頁後焦點移到新頁標題，鍵盤與報讀軟體才知道已經換頁
    if (h1) { h1.setAttribute('tabindex', '-1'); focusElSafely(h1); }
    window.scrollTo(0, targetY);
    if (targetY > 0 && window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        if (currentRouteHash === nextHash) window.scrollTo(0, targetY);
      });
    }
  });

  /* 離開或重整前立即儲存未落盤草稿 */
  window.addEventListener('pagehide', function () {
    flushDraftNow(false);
  });
  window.addEventListener('beforeunload', function () {
    flushDraftNow(false);
  });

  function onMqChange() {
    if (sheetEl.open && activeSheet && activeSheet.fullscreen) {
      applyFullscreenSheetStyle();
      var sgLay = document.getElementById('sg-layout');
      var sgRight = document.getElementById('sg-right-col');
      var sgCanvas = document.getElementById('sg-canvas');
      if (sgLay) {
        sgLay.style.cssText = mqWide.matches
          ? 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start'
          : 'display:block';
      }
      if (sgRight) sgRight.style.marginTop = mqWide.matches ? '0' : '20px';
      if (sgCanvas) sgCanvas.style.height = mqWide.matches ? '230px' : '200px';
      if (signPadCtrl) signPadCtrl.resize();
      return;
    }
    if (!isTyping() && !sheetEl.open) renderKeepFocus();
  }
  function onDeskChange() {   // 版面整個不同，正在打字也要重畫；游標位置會還原
    if (sheetEl.open || composing) pendingSyncRender = true; else renderKeepFocus();
  }
  if (mqWide.addEventListener) {
    mqWide.addEventListener('change', onMqChange);
    mqNarrow.addEventListener('change', onMqChange);
    mqDesk.addEventListener('change', onDeskChange);
  }

  /* 跨分頁即時同步，且不打斷輸入中文字 */
  LX.onChange(function () {
    if (localMutation) return;
    var fresh = currentItemId ? LX.item(currentItemId) : null;
    var stateChanged = !!(fresh && lastRenderedState && fresh.state !== lastRenderedState);
    var signNow = fresh ? LX.signStatus(fresh) : null;
    var signJustValid = !!(fresh && signNow === 'valid' && lastRenderedSignStatus !== 'valid');

    /* 老師在另一分頁透過簽名連結完成簽名時，自動關閉連結面板並更新 */
    if (sheetEl.open && activeSheet && activeSheet.kind === 'sign-link' && signJustValid) {
      var targetAfterLink = closeSheet(false, true);
      pendingSyncRender = false;
      renderPreservingComment();
      showToast('已收到 ' + (fresh.sign ? fresh.sign.name + ' 老師' : '指導老師') + '的簽名', null, 4200);
      restoreFocusTarget(targetAfterLink);
      return;
    }

    if (isTyping() && !sheetEl.open && draftTimer === null && !composing && !Object.keys(dirty).length) {   // 游標停在欄位裡但沒有未存的修改：直接換成最新內容
      renderKeepFocus();
      if (stateChanged && fresh) showToast('狀態已更新：' + LX.stateMeta(LX.displayState(fresh)).label, null, 3800);
      else if (signJustValid && fresh) showToast('已收到 ' + (fresh.sign ? fresh.sign.name + ' 老師' : '指導老師') + '的簽名', null, 4200);
      return;
    }
    if (isTyping() || sheetEl.open || draftTimer !== null) {
      pendingSyncRender = true;
      if (stateChanged && fresh) {
        updateItemHeaderStatusInPlace(fresh);
        var sm = LX.stateMeta(LX.displayState(fresh));
        showToast('狀態已更新：' + sm.label, null, 3800);
        if (sheetEl.open && activeSheet && activeSheet.kind === 'submit' && !LX.editable(fresh)) {
          closeSheet(false, false);
        }
      } else if (signJustValid && fresh) {
        updateSignSectionLive(fresh, null);
        updateActionbarLive(fresh, null, null);
        showToast('已收到 ' + (fresh.sign ? fresh.sign.name + ' 老師' : '指導老師') + '的簽名', null, 4200);
      }
      return;
    }

    renderKeepFocus();
    if (stateChanged && fresh) {
      var smNow = LX.stateMeta(LX.displayState(fresh));
      showToast('狀態已更新：' + smNow.label, null, 3800);
    } else if (signJustValid && fresh) {
      showToast('已收到 ' + (fresh.sign ? fresh.sign.name + ' 老師' : '指導老師') + '的簽名', null, 4200);
    }
  });

  render();
})();
