/* 勵學基金繳交與審核平台｜指導老師獨立簽名頁
   不需要登入；透過一次性簽名連結（sign.html#t=...）完成簽名。 */
(function () {
  'use strict';

  var appEl = document.getElementById('app');
  if (!appEl || !window.LX) return;

  var mqWide = window.matchMedia('(min-width: 720px)');
  var padCtrl = null;
  var submitting = false;
  var currentToken = '';
  var seenHash = '';        // 老師畫面上這一版內容的雜湊；簽名只能綁定看過的內容
  var completedInfo = null; // { studentName, planName, itemTitle, signerName, at, img }

  var CHECK_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

  function safeDecode(s) {
    try { return decodeURIComponent(s); } catch (e) { return ''; }
  }
  function parseToken() {
    var h = String(location.hash || '').replace(/^#/, '');
    if (!h) return '';
    if (h.charAt(0) === '?') h = h.slice(1);
    var parts = h.split('&');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      if (kv[0] === 't') return safeDecode(kv.slice(1).join('=')).trim();
    }
    return '';
  }
  function fmtSize(bytes) {
    bytes = Number(bytes) || 0;
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function destroyPad() {
    if (padCtrl && typeof padCtrl.destroy === 'function') padCtrl.destroy();
    padCtrl = null;
  }

  function renderHeader() {
    return (
      '<header class="topbar">' +
        '<div class="brandmark">' +
          '<span class="seal">' + LX.MARK_SVG + '</span>' +
          '<span>' +
            '<span class="name">勵學基金・指導老師簽名</span>' +
            '<span class="sub">' + LX.esc(LX.TERM) + '</span>' +
          '</span>' +
        '</div>' +
        '<div class="spacer"></div>' +
        (window.LXTheme ? LXTheme.buttonHtml() : '') +
      '</header>'
    );
  }

  function renderSummary(item) {
    var pt = LX.PLAN_TYPES[item.plan.type];
    var stu = item.student;
    var parts = [];

    parts.push(
      '<div class="row">' +
        '<span class="tag ' + LX.esc(pt.tone) + '">' + LX.esc(pt.short) + '</span>' +
        '<strong class="wrap">' + LX.esc(pt.name) + '・' + LX.esc(item.def.title) + '</strong>' +
      '</div>' +
      '<div class="muted wrap" style="margin-top:6px;font-size:14px">學生：' +
        LX.esc(stu.name + '（' + stu.no + '・' + stu.dept + ' ' + stu.year + ' 年級）') +
      '</div>' +
      (item.plan.topic ? '<div class="faint wrap" style="margin-top:4px">主題：' + LX.esc(item.plan.topic) + '</div>' : '')
    );

    if (item.def.kind === 'form') {
      var fields = LX.FORMS[item.def.form] || [];
      var data = item.data || {};
      var blocks = [];
      fields.forEach(function (f) {
        if (f.type === 'note' || f.type === 'agree') return;
        var val = data[f.key];
        if (f.type === 'rows') {
          var rows = Array.isArray(val) ? val : [];
          var filled = rows.filter(function (r) {
            return f.cols.every(function (c) { return String((r && r[c.key]) || '').trim(); });
          });
          blocks.push(
            '<div style="margin-top:14px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '（共 ' + filled.length + ' 項）</div>' +
              (filled.length
                ? filled.map(function (r, idx) {
                    return (
                      '<div class="rowgroup" style="margin-top:8px">' +
                        '<div class="faint" style="margin-bottom:4px">第 ' + (idx + 1) + ' 項</div>' +
                        f.cols.map(function (c) {
                          return '<div class="wrap" style="font-size:14px;margin-top:2px"><span class="faint">' + LX.esc(c.label) + '：</span>' + LX.esc(r[c.key] || '') + '</div>';
                        }).join('') +
                      '</div>'
                    );
                  }).join('')
                : '<div class="faint" style="margin-top:4px">（尚未填寫）</div>') +
            '</div>'
          );
          return;
        }
        if (f.type === 'files') {
          var flist = item.files || [];
          blocks.push(
            '<div style="margin-top:14px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '</div>' +
              (flist.length
                ? '<ul style="margin:6px 0 0;padding-left:18px;font-size:14px">' +
                    flist.map(function (x) { return '<li class="wrap">' + LX.esc((x.slot ? x.slot + '：' : '') + x.name) + '</li>'; }).join('') +
                  '</ul>'
                : '<div class="faint" style="margin-top:4px">（無）</div>') +
            '</div>'
          );
          return;
        }
        if (f.type === 'multi') {
          var arr = Array.isArray(val) ? val : [];
          blocks.push(
            '<div style="margin-top:14px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '</div>' +
              '<div class="wrap" style="margin-top:4px">' + LX.esc(arr.length ? arr.join('、') : '（未選擇）') + '</div>' +
            '</div>'
          );
          return;
        }
        var txt = String(val || '').trim();
        if (f.type === 'textarea' && txt.length > 180) {
          var preview = txt.slice(0, 180) + '…';
          blocks.push(
            '<div style="margin-top:14px">' +
              '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '（' + LX.countChars(txt) + ' 字）</div>' +
              '<details style="margin-top:6px">' +
                '<summary class="wrap" style="cursor:pointer;min-height:36px">' + LX.esc(preview) + ' <span style="color:var(--brand-ink)">展開全文</span></summary>' +
                '<div class="readonly-value" style="margin-top:8px">' + LX.esc(txt) + '</div>' +
              '</details>' +
            '</div>'
          );
          return;
        }
        blocks.push(
          '<div style="margin-top:14px">' +
            '<div class="faint" style="font-weight:600">' + LX.esc(f.label) + '</div>' +
            '<div class="wrap" style="margin-top:4px;white-space:pre-wrap">' + LX.esc(txt || '（未填寫）') + '</div>' +
          '</div>'
        );
      });
      parts.push('<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">' + blocks.join('') + '</div>');
    } else if (item.def.kind === 'log') {
      var entries = (item.log || []).slice().sort(function (a, b) {
        return (a.date + (a.start || '')).localeCompare(b.date + (b.start || ''));
      });
      var st = LX.logStats(item.plan.type, entries, item.def, item.plan.role);
      var rangeText = entries.length
        ? (LX.fmtDate(entries[0].date) + '～' + LX.fmtDate(entries[entries.length - 1].date))
        : '無紀錄';
      var rowsHtml = entries.map(function (e) {
        return (
          '<li style="padding:10px 0;border-top:1px solid var(--line)">' +
            '<div class="faint num"><strong>' + LX.esc(LX.fmtDate(e.date)) + '</strong>・' + LX.hoursOf(e) + ' 小時</div>' +
            '<div class="wrap" style="margin-top:4px;font-size:14px">' + LX.esc(e.text) + '</div>' +
          '</li>'
        );
      }).join('');
      parts.push(
        '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line)">' +
          '<div class="stats">' +
            '<div class="card" style="padding:12px"><div class="faint">紀錄筆數</div><div class="stat" style="font-size:24px">' + entries.length + '<small>筆</small></div></div>' +
            '<div class="card" style="padding:12px"><div class="faint">可認列／已登錄</div><div class="stat" style="font-size:24px">' + st.counted + '<small>／' + st.logged + ' 小時</small></div></div>' +
          '</div>' +
          '<div class="faint" style="margin-top:10px">紀錄期間：' + LX.esc(rangeText) + '</div>' +
          (entries.length
            ? '<details style="margin-top:10px">' +
                '<summary style="cursor:pointer;color:var(--brand-ink);font-weight:600;min-height:40px;display:flex;align-items:center">查看全部 ' + entries.length + ' 筆學習紀錄</summary>' +
                '<ul style="list-style:none;margin:6px 0 0;padding:0">' + rowsHtml + '</ul>' +
              '</details>'
            : '') +
        '</div>'
      );
    } else if (item.def.kind === 'upload') {
      var files = item.files || [];
      parts.push(
        '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line)">' +
          '<div class="faint" style="font-weight:600">已上傳檔案（' + files.length + ' 個）</div>' +
          (files.length
            ? '<ul style="margin:6px 0 0;padding-left:18px">' +
                files.map(function (f) { return '<li class="wrap">' + LX.esc(f.name) + '（' + LX.esc(fmtSize(f.size)) + '）</li>'; }).join('') +
              '</ul>'
            : '<div class="faint" style="margin-top:4px">（尚未上傳檔案）</div>') +
        '</div>'
      );
    }

    if (item.def.kind !== 'upload' && item.def.kind !== 'form' && (item.files || []).length) {
      parts.push(
        '<div style="margin-top:12px">' +
          '<div class="faint" style="font-weight:600">附件檔案</div>' +
          '<ul style="margin:4px 0 0;padding-left:18px">' +
            item.files.map(function (f) { return '<li class="wrap">' + LX.esc(f.name) + '</li>'; }).join('') +
          '</ul>' +
        '</div>'
      );
    }

    return '<div class="card">' + parts.join('') + '</div>';
  }

  function renderInvalid() {
    document.title = '連結已失效｜勵學基金';
    appEl.innerHTML =
      renderHeader() +
      '<main class="page">' +
        '<div class="card" style="text-align:center;padding:32px 20px;margin-top:12px">' +
          '<h1>這個簽名連結已失效</h1>' +
          '<p class="muted wrap" style="margin-top:10px">這個簽名連結已失效或已使用，請同學重新產生連結。</p>' +
          '<p class="faint wrap" style="margin-top:10px">示範站的資料只存在產生連結的那個瀏覽器，換一台裝置或另一個瀏覽器開啟，都會看到這個畫面；正式版沒有這個限制。</p>' +
        '</div>' +
      '</main>';
  }

  function renderDone(info) {
    document.title = '已完成簽名｜勵學基金';
    appEl.innerHTML =
      renderHeader() +
      '<main class="page">' +
        '<div class="card" style="text-align:center;padding:32px 20px;margin-top:12px">' +
          '<div style="width:48px;height:48px;margin:0 auto 14px;border-radius:50%;background:var(--ok-soft);color:var(--ok);display:grid;place-items:center">' +
            CHECK_ICON +
          '</div>' +
          '<h1>已完成簽名，謝謝老師。</h1>' +
          '<p class="muted wrap" style="margin-top:8px">可以關閉這個頁面。</p>' +
          '<div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line);text-align:left">' +
            '<div class="faint wrap">項目：' + LX.esc(info.planName + '・' + info.itemTitle) + '</div>' +
            '<div class="faint wrap" style="margin-top:4px">學生：' + LX.esc(info.studentName) + '</div>' +
            '<div class="faint wrap" style="margin-top:4px">簽名人：' + LX.esc(info.signerName) + ' 老師・' + LX.esc(LX.fmtDateTime(info.at)) + '</div>' +
            (info.img
              ? '<div style="margin-top:12px;background:#ffffff;border:1px solid var(--line);border-radius:var(--r-sm);padding:8px 12px;display:inline-flex;max-width:100%">' +
                  '<img src="' + LX.esc(info.img) + '" alt="已完成簽名" style="max-height:72px;max-width:100%;display:block">' +
                '</div>'
              : '') +
          '</div>' +
        '</div>' +
      '</main>';
  }

  function updateFormState(item) {
    var commentEl = document.getElementById('sg-comment');
    var counterEl = document.getElementById('sg-comment-counter');
    var needComment = !!(item && item.def && item.def.signComment);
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
    var hasInk = !!(padCtrl && padCtrl.hasStroke());
    var padHint = document.getElementById('sg-pad-hint');
    if (padHint) {
      padHint.textContent = hasInk ? '已簽名，可按「清除重簽」重新繪製' : '請使用手指、觸控筆或滑鼠在白色框內簽名';
    }
    var btn = document.getElementById('sg-submit-btn');
    if (btn) {
      var preMiss = item ? LX.missingBeforeSign(item) : [];
      btn.disabled = submitting || !hasInk || preMiss.length > 0;
    }
  }

  function render() {
    destroyPad();
    if (completedInfo) {
      renderDone(completedInfo);
      return;
    }
    currentToken = parseToken();
    var item = currentToken ? LX.signRequest(currentToken) : null;
    if (!item) {
      renderInvalid();
      return;
    }
    document.title = item.student.name + '・' + item.def.title + '｜指導老師簽名';
    seenHash = LX.contentHash(item);

    var mt = LX.mentorOf(item.plan);
    var initName = (mt && mt.name) || (item.sign && item.sign.name) || '';
    var initTitle = (mt && mt.title) || (item.sign && item.sign.title) || '';
    var initComment = (item.sign && item.sign.comment) || '';
    var needComment = !!item.def.signComment;
    var preMiss = LX.missingBeforeSign(item);
    var gridStyle = mqWide.matches
      ? 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start;margin-top:20px'
      : 'display:block;margin-top:20px';

    var preMissHtml = preMiss.length
      ? '<div class="callout warn" style="margin-bottom:16px">' +
          '<div style="font-weight:600">學生尚有內容未完成，暫時無法簽名：</div>' +
          '<ul style="margin:6px 0 0;padding-left:18px">' +
            preMiss.map(function (m) { return '<li class="wrap">' + LX.esc(m) + '</li>'; }).join('') +
          '</ul>' +
        '</div>'
      : '';

    var padHeight = mqWide.matches ? '230px' : '200px';
    appEl.innerHTML =
      renderHeader() +
      '<main class="page" id="sg-page-main" style="' + (mqWide.matches ? 'max-width:1040px' : '') + '">' +
        '<div>' +
          '<h1 class="wrap">' + LX.esc(item.student.name) + ' 同學請您為以下內容簽名</h1>' +
          '<p class="muted wrap" style="margin-top:6px">確認內容無誤後，填寫姓名並於簽名框內手寫簽名即可，不需要登入帳號。</p>' +
        '</div>' +
        '<div id="sg-grid" style="' + gridStyle + '">' +
          '<section style="min-width:0">' +
            '<div class="section-head"><h2>內容摘要</h2></div>' +
            renderSummary(item) +
          '</section>' +
          '<section id="sg-right-sec" style="min-width:0;margin-top:' + (mqWide.matches ? '0' : '24px') + '">' +
            '<div class="section-head"><h2>指導老師簽名</h2></div>' +
            '<form class="card" id="sg-form" novalidate>' +
              preMissHtml +
              '<div class="field">' +
                '<label class="label" for="sg-name">指導老師姓名<span class="req">*</span></label>' +
                '<input class="input" id="sg-name" type="text" value="' + LX.esc(initName) + '" placeholder="請輸入您的姓名">' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="sg-title">系所與職稱</label>' +
                '<input class="input" id="sg-title" type="text" value="' + LX.esc(initTitle) + '" placeholder="例如：化學系 副教授">' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="sg-comment">指導老師評語' + (needComment ? '<span class="req">*</span>' : '（選填）') + '</label>' +
                (needComment ? '<p class="help">期末成果評估表須填寫評估與意見（至少 10 字）。</p>' : '') +
                '<textarea class="textarea" id="sg-comment" rows="3" style="min-height:96px" placeholder="' + (needComment ? '請填寫對學生本學期學習成果的評估與意見（至少 10 字）' : '若有補充意見可寫在這裡（選填）') + '">' + LX.esc(initComment) + '</textarea>' +
                '<div class="counter" id="sg-comment-counter"></div>' +
              '</div>' +
              '<div class="field">' +
                '<div class="row" style="justify-content:space-between;margin-bottom:6px">' +
                  '<span class="label" style="margin-bottom:0">手寫簽名<span class="req">*</span></span>' +
                  '<button type="button" class="btn small" data-act="sign-clear-pad">清除重簽</button>' +
                '</div>' +
                '<div style="background:#ffffff;border:1.5px solid var(--line-strong);border-radius:var(--r-sm);overflow:hidden">' +
                  '<canvas class="sign-pad" id="sg-canvas" style="display:block;width:100%;height:' + padHeight + ';touch-action:none;cursor:crosshair;background:#ffffff;user-select:none;-webkit-user-select:none"></canvas>' +
                '</div>' +
                '<div class="faint" id="sg-pad-hint" style="margin-top:6px">請使用手指、觸控筆或滑鼠在白色框內簽名</div>' +
              '</div>' +
              '<div id="sg-err"></div>' +
              '<div style="margin-top:18px">' +
                '<button type="button" class="btn primary block" id="sg-submit-btn" data-act="sign-submit" disabled>完成簽名</button>' +
              '</div>' +
            '</form>' +
          '</section>' +
        '</div>' +
        '<p class="footer-note">學務處 勵學基金辦公室・簽名完成後將自動回傳至學生端</p>' +
      '</main>';

    var canvas = document.getElementById('sg-canvas');
    padCtrl = window.LXSignPad ? LXSignPad.mount(canvas, { onChange: function () { updateFormState(item); } }) : null;
    updateFormState(item);
  }

  /* 老師開著頁面時學生改了內容：換成最新內容並要求重簽，已填的姓名與評語留著 */
  function refreshContent(msg) {
    var keep = {};
    ['sg-name', 'sg-title', 'sg-comment'].forEach(function (id) { var el = document.getElementById(id); if (el) keep[id] = el.value; });
    render();
    Object.keys(keep).forEach(function (id) { var el = document.getElementById(id); if (el) el.value = keep[id]; });
    var it = currentToken ? LX.signRequest(currentToken) : null, grid = document.getElementById('sg-grid');
    if (!it || !grid) return;
    updateFormState(it);
    grid.insertAdjacentHTML('beforebegin', '<div class="callout warn wrap" id="sg-changed" role="alert" style="margin-top:14px">' + LX.esc(msg) + '</div>');
    window.scrollTo(0, 0);
  }
  LX.onChange(function () {
    if (submitting || completedInfo || !currentToken) return;
    var it = LX.signRequest(currentToken);
    if (!it) render();
    else if (LX.contentHash(it) !== seenHash) refreshContent('學生剛才修改了內容，下面已換成最新版本，請重新看過再簽名。');
  });

  appEl.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');

    if (act === 'sign-clear-pad') {
      if (padCtrl) padCtrl.clear();
      var errEl = document.getElementById('sg-err');
      if (errEl) errEl.innerHTML = '';
      return;
    }

    if (act === 'sign-submit') {
      if (submitting) return;
      var item = currentToken ? LX.signRequest(currentToken) : null;
      if (!item) {
        renderInvalid();
        return;
      }
      var nameEl = document.getElementById('sg-name');
      var titleEl = document.getElementById('sg-title');
      var commentEl = document.getElementById('sg-comment');
      var errBox = document.getElementById('sg-err');
      var name = nameEl ? nameEl.value.trim() : '';
      var title = titleEl ? titleEl.value.trim() : '';
      var comment = commentEl ? commentEl.value.trim() : '';
      var hasInk = !!(padCtrl && padCtrl.hasStroke());

      var errs = [];
      var focusEl = null;
      if (nameEl) { nameEl.style.borderColor = ''; nameEl.removeAttribute('aria-invalid'); }
      if (commentEl) { commentEl.style.borderColor = ''; commentEl.removeAttribute('aria-invalid'); }
      if (!name) {
        errs.push('請填寫指導老師姓名');
        if (nameEl) { nameEl.style.borderColor = 'var(--danger)'; nameEl.setAttribute('aria-invalid', 'true'); }
        if (!focusEl) focusEl = nameEl;
      }
      if (item.def.signComment && LX.countChars(comment) < 10) {
        errs.push('期末成果評估表需要老師的評估與意見（至少 10 字，目前 ' + LX.countChars(comment) + ' 字）');
        if (commentEl) { commentEl.style.borderColor = 'var(--danger)'; commentEl.setAttribute('aria-invalid', 'true'); }
        if (!focusEl) focusEl = commentEl;
      }
      if (!hasInk) {
        errs.push('請在白色簽名框內手寫簽名');
      }
      if (errs.length) {
        if (errBox) {
          errBox.innerHTML =
            '<div class="callout danger" role="alert" style="margin-top:12px"><ul style="margin:0;padding-left:18px">' +
              errs.map(function (m) { return '<li class="wrap">' + LX.esc(m) + '</li>'; }).join('') +
            '</ul></div>';
        }
        if (focusEl) {
          try { focusEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (errS) { /* ignore */ }
          if (typeof focusEl.focus === 'function') focusEl.focus();
        }
        return;
      }

      submitting = true;
      var btn = document.getElementById('sg-submit-btn');
      if (btn) btn.disabled = true;
      try {
        var imgData = padCtrl.toDataURL();
        var pt = LX.PLAN_TYPES[item.plan.type];
        var res = LX.signByToken(currentToken, {
          name: name,
          title: title,
          comment: comment,
          img: imgData,
          seen: seenHash,
          device: window.LXSignPad ? LXSignPad.deviceDesc() : ''
        });
        if (res.changed) { refreshContent(res.msg); return; }
        if (res.ok && LX.saveFailed()) { res = { ok: false, msg: '簽名沒有存下來：這個瀏覽器的儲存空間已滿或被封鎖。請清出空間或改用一般視窗，重新開啟連結再簽。' }; }
        if (res.ok) {
          var savedItem = LX.item(item.id);
          completedInfo = {
            studentName: item.student.name + '（' + item.student.no + '）',
            planName: pt.name,
            itemTitle: item.def.title,
            signerName: name,
            at: (savedItem && savedItem.sign && savedItem.sign.at) || LX.NOW.toISOString(),
            img: imgData
          };
          render();
          window.scrollTo(0, 0);
        } else {
          if (btn) btn.disabled = false;
          if (errBox) {
            errBox.innerHTML = '<div class="callout danger wrap" role="alert" style="margin-top:12px">' + LX.esc(res.msg || '簽名失敗，請稍後再試') + '</div>';
          }
        }
      } finally {
        submitting = false;
      }
    }
  });

  appEl.addEventListener('input', function (e) {
    if (e.target && e.target.getAttribute && e.target.getAttribute('aria-invalid') === 'true') {
      e.target.style.borderColor = '';
      e.target.removeAttribute('aria-invalid');
    }
    var errBox = document.getElementById('sg-err');
    if (errBox) errBox.innerHTML = '';
    var item = currentToken ? LX.signRequest(currentToken) : null;
    if (item) updateFormState(item);
  });

  appEl.addEventListener('submit', function (e) {
    e.preventDefault();
  });

  if (mqWide.addEventListener) {
    mqWide.addEventListener('change', function () {
      var mainEl = document.getElementById('sg-page-main');
      var gridEl = document.getElementById('sg-grid');
      var rightEl = document.getElementById('sg-right-sec');
      var canvasEl = document.getElementById('sg-canvas');
      if (mainEl) mainEl.style.maxWidth = mqWide.matches ? '1040px' : '';
      if (gridEl) {
        gridEl.style.cssText = mqWide.matches
          ? 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start;margin-top:20px'
          : 'display:block;margin-top:20px';
      }
      if (rightEl) rightEl.style.marginTop = mqWide.matches ? '0' : '24px';
      if (canvasEl) canvasEl.style.height = mqWide.matches ? '230px' : '200px';
      if (padCtrl) padCtrl.resize();
    });
  }

  window.addEventListener('hashchange', function () {
    completedInfo = null;
    render();
  });

  render();
})();
