// Small progressive enhancements. The site works without JavaScript.
(function () {
  // Publication filter
  var buttons = document.querySelectorAll('.filter');
  var count = document.querySelector('.count');
  function apply(tag) {
    var shown = 0;
    document.querySelectorAll('ol.pubs li').forEach(function (li) {
      var ok = tag === 'all' || (' ' + li.dataset.tags + ' ').indexOf(' ' + tag + ' ') >= 0;
      li.hidden = !ok; if (ok) shown++;
    });
    document.querySelectorAll('section.year').forEach(function (s) {
      s.hidden = !s.querySelector('li:not([hidden])');
    });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tag === tag ? 'true' : 'false'); });
    if (count) count.textContent = tag === 'all' ? '' : shown + (shown === 1 ? ' paper shown' : ' papers shown');
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { apply(b.dataset.tag); }); });
  function fromHash() {
    var m = location.hash.match(/^#f-([\w-]+)$/);
    if (m && buttons.length) {
      apply(m[1]);
      var sec = document.getElementById('publications');
      if (sec) sec.scrollIntoView({ block: 'start' });
    }
  }
  if (buttons.length) { window.addEventListener('hashchange', fromHash); fromHash(); }

  // FAQ: open all, and open the answer a link points to
  var ex = document.querySelector('[data-expand]');
  if (ex) ex.addEventListener('click', function () {
    var all = document.querySelectorAll('details.qa');
    var open = ex.dataset.state !== 'open';
    all.forEach(function (d) { d.open = open; });
    ex.dataset.state = open ? 'open' : 'closed';
    ex.textContent = open ? 'Close all answers' : 'Open all answers';
  });
  function openHash() {
    var id = location.hash.slice(1); if (!id) return;
    var el = document.getElementById(id);
    if (el && el.tagName === 'DETAILS') el.open = true;
  }
  window.addEventListener('hashchange', openHash); openHash();
})();

// Home: map of the field. Without JS all introductions are listed; with JS one is shown.
(function () {
  var tiles = document.querySelectorAll('.sf-tile');
  if (!tiles.length) return;
  document.documentElement.classList.add('js');
  var intros = document.querySelectorAll('.sf-intro');
  var panel = document.querySelector('.fm-panel');
  function show(id, scroll) {
    intros.forEach(function (a) { a.hidden = a.id !== 'sf-' + id; });
    tiles.forEach(function (t) { t.setAttribute('aria-current', t.dataset.sf === id ? 'true' : 'false'); });
    if (scroll && window.matchMedia('(max-width: 860px)').matches) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  tiles.forEach(function (t) {
    t.addEventListener('click', function (e) { e.preventDefault(); show(t.dataset.sf, true); });
  });
  var h = location.hash.replace('#sf-', '');
  var grp = location.hash.match(/^#grp-([\w-]+)$/);
  if (grp) { var t0 = document.querySelector('#grp-' + grp[1] + ' .sf-tile'); if (t0) h = t0.dataset.sf; }
  show(document.getElementById('sf-' + h) ? h : tiles[0].dataset.sf, false);
  // Links such as #sf-beer (e.g. the "New to this?" line): open that topic and scroll to it
  function jump() {
    var m = location.hash.match(/^#sf-([\w-]+)$/), el = m && document.getElementById('sf-' + m[1]);
    if (!el) return;
    show(m[1], false);
    var t = document.querySelector('.sf-tile[data-sf="' + m[1] + '"]');
    var target = window.matchMedia('(max-width: 860px)').matches ? el : (document.getElementById('map-h') || el);
    target.style.scrollMarginTop = target === el ? '175px' : '160px';
    target.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', jump); jump();
  window.addEventListener('load', function () { setTimeout(jump, 0); });  // after the browser's own jump to the anchor
})();
