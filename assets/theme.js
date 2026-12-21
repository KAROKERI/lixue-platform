/* 勵學基金繳交與審核平台｜共用日夜主題模組
   必須在 <head> 最前面同步載入，避免首次繪製閃爍錯色。 */
(function () {
  'use strict';

  var STORAGE_KEY = 'lx-theme';
  var COLOR_LIGHT = '#f5f7fb';
  var COLOR_DARK = '#0f1522';
  var SUN_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  var MOON_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  var mqDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');

  function current() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark' || t === 'light') return t;
    return (mqDark && mqDark.matches) ? 'dark' : 'light';
  }

  function syncMeta(theme) {
    var meta = document.getElementById('lx-theme-color') || document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? COLOR_DARK : COLOR_LIGHT);
  }

  function syncButtons(theme) {
    var dark = theme === 'dark';
    var label = dark ? '切換為白天模式' : '切換為夜間模式';
    var icon = dark ? SUN_SVG : MOON_SVG;
    var btns = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].innerHTML = icon;
      btns[i].setAttribute('aria-label', label);
      btns[i].setAttribute('title', label);
    }
  }

  function sync() {
    var theme = current();
    syncMeta(theme);
    syncButtons(theme);
  }

  function buttonHtml() {
    var dark = current() === 'dark';
    var label = dark ? '切換為白天模式' : '切換為夜間模式';
    return '<button type="button" class="theme-btn" data-theme-toggle aria-label="' + label + '" title="' + label + '">' + (dark ? SUN_SVG : MOON_SVG) + '</button>';
  }

  function toggle() {
    var next = current() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* 隱私模式降級 */ }
    sync();
    return next;
  }

  /* 載入當下立刻套用已儲存主題與 theme-color，避免畫面先閃錯色 */
  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch (e) { /* ignore */ }
  syncMeta(current());

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-theme-toggle]') : null;
    if (btn) toggle();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sync);
  } else {
    sync();
  }

  if (mqDark) {
    if (mqDark.addEventListener) mqDark.addEventListener('change', sync);
    else if (mqDark.addListener) mqDark.addListener(sync);
  }

  window.addEventListener('storage', function (e) {
    if (e.key !== STORAGE_KEY) return;
    if (e.newValue === 'light' || e.newValue === 'dark') {
      document.documentElement.setAttribute('data-theme', e.newValue);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    sync();
  });

  window.LXTheme = {
    current: current,
    toggle: toggle,
    buttonHtml: buttonHtml
  };
})();
