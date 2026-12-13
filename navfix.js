/* ============================================================================
   851 站点导航修复 · navfix.js（2026-12-12）
   ----------------------------------------------------------------------------
   病根：页内 #锚点（目录、真题锚点、考点跳转）每点一次都会往浏览历史里压一条
        记录，于是「← 上一页」(history.back) 只退到上一个锚点：地址栏 hash 变了，
        页面看着不动 —— 表现就是「返回键时灵时不灵」。

   做法：
     1) 页内锚点跳转改走 history.replaceState + scrollIntoView，不再新增历史记录；
        同时补发一次 hashchange，让各页自己的高亮 / 落地逻辑照旧生效。
     2) 所有返回控件（顶部「← 上一页」、浮动「←」、知识库顶部 #prevBtn）统一走
        同一个 back()：能退就退，退不动就回总目录，绝不出现「点了没反应」。
     3) 原来「没有历史就把按钮 display:none」的逻辑一并解除 —— 按钮消失比失灵更糟。

   依赖：无。放在 </body> 前，defer 加载即可。改这个文件请同时改引入处的 ?v=。
   ========================================================================== */
(function () {
  'use strict';
  if (window.__g851NavFix) return;
  window.__g851NavFix = '20261212b';

  var HOME = 'index.html';
  var LEAVING = false;

  /* 本站会话痕迹：没有 referrer 时（直接打开 / 隐私策略 / file://）用它判断
     「这一趟是站内跳过来的」，避免把返回键送去看不见的空白历史。
     注意必须先读后写：新标签第一次落地时 sessionStorage 是空的，那就是「没有历史」，
     这时按返回应该回总目录，而不是退到 about:blank 变白屏。 */
  var FIRST_LOAD = true;
  try { FIRST_LOAD = !sessionStorage.getItem('g851-nav'); } catch (e) {}
  try { sessionStorage.setItem('g851-nav', String(Date.now())); } catch (e) {}

  window.addEventListener('pagehide', function () { LEAVING = true; });
  window.addEventListener('beforeunload', function () { LEAVING = true; });

  function sameOriginReferrer() {
    if (!document.referrer) return false;
    try { return new URL(document.referrer).origin === location.origin; } catch (e) { return false; }
  }

  function canBack() {
    if (window.history.length <= 1) return false;
    if (document.referrer) return sameOriginReferrer();
    /* 没有 referrer：只有「这一趟之前已经在本站里待过」才认为有站内历史 */
    return !FIRST_LOAD;
  }

  /* ── 唯一的返回动作 ───────────────────────────────────────────── */
  function back(e) {
    if (e) {
      e.preventDefault();
      /* 掐断页面里原有的那些 history.back() 监听，避免一次点击退两页 */
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      else e.stopPropagation();
    }

    if (!canBack()) { location.href = HOME; return; }

    var before = location.href;
    LEAVING = false;
    try {
      window.history.back();
    } catch (err) {
      location.href = HOME;
      return;
    }

    /* 兜底：1 秒内既没离开页面、地址也没变，说明历史里只剩页内锚点，
       真退不出去 —— 直接给总目录，不让按钮变成死键。 */
    setTimeout(function () {
      if (LEAVING) return;
      if (document.visibilityState === 'hidden') return;
      if (location.href === before) location.replace(HOME);
    }, 1000);
  }
  window.g851GoBack = back;

  /* ── 返回控件的识别 ───────────────────────────────────────────── */
  function isBackControl(el) {
    var id = el.id || '';
    if (id === 'g851-back' || id === 'flback' || id === 'backlink' ||
        id === 'prevBtn' || id === 'g851-backbtn') return true;
    if (el.hasAttribute && el.hasAttribute('data-back')) return true;
    var txt = (el.textContent || '').replace(/\s+/g, '');
    return txt === '←上一页' || txt === '上一页' || txt === '←' || txt === '‹';
  }

  function anchorOf(node) {
    while (node && node.nodeType !== 1) node = node.parentNode;
    if (!node) return null;
    return node.closest ? node.closest('a,button') : null;
  }

  /* ── 页内锚点：不再压历史记录 ─────────────────────────────────── */
  function hashTarget(hash) {
    var id = hash.slice(1);
    try { id = decodeURIComponent(id); } catch (e) {}
    return document.getElementById(id) || document.getElementsByName(id)[0] || null;
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var el = anchorOf(e.target);
    if (!el) return;

    if (isBackControl(el)) { back(e); return; }

    var href = el.getAttribute && el.getAttribute('href');
    if (!href || href.charAt(0) !== '#' || href.length < 2) return;

    var target = hashTarget(href);
    if (!target) return;              /* 目标不存在：交回浏览器默认行为 */

    e.preventDefault();
    var oldHash = location.hash;
    try {
      target.scrollIntoView({ block: 'start', behavior: 'auto' });
    } catch (err) {
      try { target.scrollIntoView(); } catch (e2) {}
    }
    try {
      window.history.replaceState(window.history.state, '', href);
    } catch (err) {
      /* 极老内核（file:// 某些情况）退回改 hash —— 至少能定位 */
      location.hash = href;
      return;
    }
    if (oldHash !== href) {
      try {
        window.dispatchEvent(new HashChangeEvent('hashchange', {
          oldURL: location.href.slice(0, location.href.length - href.length) + oldHash,
          newURL: location.href
        }));
      } catch (err) {
        try { window.dispatchEvent(new Event('hashchange')); } catch (e2) {}
      }
    }
  }, true);

  /* ── 按钮不再因为「没有历史」而消失 ───────────────────────────── */
  function unhide() {
    ['backlink', 'flback', 'g851-back', 'prevBtn', 'g851-backbtn'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.style && el.style.display === 'none') el.style.display = '';
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(unhide, 0); });
  } else {
    setTimeout(unhide, 0);
  }
  /* 浮动返回键是脚本后插的，晚一拍再补一次 */
  window.addEventListener('load', function () { setTimeout(unhide, 60); });
})();
