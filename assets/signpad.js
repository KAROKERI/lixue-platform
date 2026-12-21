/* 勵學基金繳交與審核平台｜共用指導老師手寫簽名板
   供學生端（當面簽名）與獨立簽名頁（sign.html）共用。 */
(function () {
  'use strict';

  function mount(canvas, options) {
    if (!canvas) return null;
    var opts = typeof options === 'function' ? { onChange: options } : (options || {});
    var onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
    var bgColor = opts.bgColor || '#ffffff';
    var inkColor = opts.inkColor || '#1b2b5e';
    var lineWidth = opts.lineWidth || 2.5;

    canvas.style.touchAction = 'none';
    var ctx = canvas.getContext('2d');
    var strokes = []; // [[{x, y}, ...]]，以畫布寬高比例 0..1 儲存，切分頁與旋轉螢幕可無損重繪
    var activePointerId = null;
    var pendingStart = null;
    var currentStroke = null;
    var cssW = 320;
    var cssH = 200;

    function paintAll() {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      var dpr = Math.max(1, window.devicePixelRatio || 1);
      ctx.scale(dpr, dpr);
      ctx.strokeStyle = inkColor;
      ctx.fillStyle = inkColor;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var i = 0; i < strokes.length; i++) {
        var pts = strokes[i];
        if (!pts.length) continue;
        if (pts.length === 1) {
          ctx.beginPath();
          ctx.arc(pts[0].x * cssW, pts[0].y * cssH, 1.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(pts[0].x * cssW, pts[0].y * cssH);
          for (var j = 1; j < pts.length; j++) {
            ctx.lineTo(pts[j].x * cssW, pts[j].y * cssH);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function resize() {
      if (document.hidden) return;
      var rect = canvas.getBoundingClientRect();
      var w = rect.width > 20 ? rect.width : (canvas.parentElement ? canvas.parentElement.clientWidth : 320);
      var h = rect.height > 20 ? rect.height : 200;
      cssW = Math.max(200, w);
      cssH = Math.max(160, h);
      var dpr = Math.max(1, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      paintAll();
    }

    function ptFromEvent(e) {
      var rect = canvas.getBoundingClientRect();
      var w = rect.width || cssW || 1;
      var h = rect.height || cssH || 1;
      return {
        x: Math.max(0, Math.min(1, (e.clientX - rect.left) / w)),
        y: Math.max(0, Math.min(1, (e.clientY - rect.top) / h))
      };
    }

    function onDown(e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      pendingStart = ptFromEvent(e);
      currentStroke = null;
    }

    function onMove(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      e.preventDefault();
      var pt = ptFromEvent(e);
      if (!currentStroke) {
        if (!pendingStart) return;
        var sx = (pt.x - pendingStart.x) * cssW;
        var sy = (pt.y - pendingStart.y) * cssH;
        if (sx * sx + sy * sy < 4) return;
        currentStroke = [pendingStart, pt];
        strokes.push(currentStroke);
        pendingStart = null;
        paintAll();
        if (onChange) onChange();
        return;
      }
      var last = currentStroke[currentStroke.length - 1];
      var dx = (pt.x - last.x) * cssW;
      var dy = (pt.y - last.y) * cssH;
      if (dx * dx + dy * dy < 1.5) return;
      currentStroke.push(pt);
      paintAll();
    }

    function onUp(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      e.preventDefault();
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      activePointerId = null;
      pendingStart = null;
      currentStroke = null;
      if (onChange) onChange();
    }

    function onCancel(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (currentStroke && currentStroke.length <= 2) {
        var idx = strokes.indexOf(currentStroke);
        if (idx >= 0) strokes.splice(idx, 1);
        paintAll();
      }
      activePointerId = null;
      pendingStart = null;
      currentStroke = null;
      if (onChange) onChange();
    }

    function onVisibility() {
      if (!document.hidden) resize();
    }

    function preventTouch(e) { e.preventDefault(); }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('touchstart', preventTouch, { passive: false });
    canvas.addEventListener('touchmove', preventTouch, { passive: false });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    resize();
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(resize);
    }

    return {
      resize: resize,
      clear: function () {
        strokes = [];
        activePointerId = null;
        pendingStart = null;
        currentStroke = null;
        paintAll();
        if (onChange) onChange();
      },
      hasStroke: function () {
        return strokes.length > 0;
      },
      toDataURL: function () {
        return canvas.toDataURL('image/png');
      },
      destroy: function () {
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onCancel);
        canvas.removeEventListener('touchstart', preventTouch);
        canvas.removeEventListener('touchmove', preventTouch);
        window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }

  function deviceDesc() {
    var ua = String(navigator.userAgent || '');
    var os = /iPad/i.test(ua) ? 'iPad'
      : /iPhone/i.test(ua) ? 'iPhone'
      : /Android/i.test(ua) ? 'Android'
      : /Macintosh|Mac OS/i.test(ua) ? 'macOS'
      : /Windows/i.test(ua) ? 'Windows'
      : '裝置';
    var br = /Edg\//i.test(ua) ? 'Edge'
      : /Chrome\//i.test(ua) ? 'Chrome'
      : /Safari\//i.test(ua) ? 'Safari'
      : /Firefox\//i.test(ua) ? 'Firefox'
      : '瀏覽器';
    return os + ' / ' + br;
  }

  window.LXSignPad = {
    mount: mount,
    deviceDesc: deviceDesc
  };
})();
