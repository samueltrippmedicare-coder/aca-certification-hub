/* =========================================================
   ACA Certification Hub — state search / filter
   Vanilla JS, no dependencies. Progressive enhancement:
   all cards exist in HTML; this only filters the view.
   ========================================================= */
(function () {
  'use strict';

  // Footer year
  var yearEl = document.getElementById('year');
  if (yearEl) { yearEl.textContent = new Date().getFullYear(); }

  var input = document.getElementById('state-search');
  var grid = document.getElementById('state-grid');
  if (!input || !grid) { return; }

  var cards = Array.prototype.slice.call(grid.querySelectorAll('.state-card'));
  var countEl = document.getElementById('search-count');
  var noResults = document.getElementById('no-results');
  var noResultsTerm = document.getElementById('no-results-term');
  var clearBtn = document.getElementById('search-clear');
  var total = cards.length;

  // Build a lowercase search index for each card
  cards.forEach(function (card) {
    var name = (card.getAttribute('data-name') || '').toLowerCase();
    var abbr = (card.getAttribute('data-abbr') || '').toLowerCase();
    var alt = (card.getAttribute('data-alt') || '').toLowerCase();
    var market = (card.querySelector('.state-market') || {}).textContent || '';
    card._searchName = name;
    card._searchAbbr = abbr;
    card._searchText = (name + ' ' + abbr + ' ' + alt + ' ' + market.toLowerCase()).trim();
  });

  function setCount(shown, term) {
    if (!countEl) { return; }
    if (!term) {
      countEl.textContent = 'Showing all ' + total + ' state-based jurisdictions.';
    } else if (shown === 0) {
      countEl.textContent = 'No matches for "' + term + '".';
    } else {
      countEl.textContent = 'Showing ' + shown + ' of ' + total + ' jurisdictions.';
    }
  }

  function filter() {
    var raw = input.value.trim();
    var q = raw.toLowerCase();
    var shown = 0;

    cards.forEach(function (card) {
      var match;
      if (!q) {
        match = true;
      } else if (q.length <= 2) {
        // short query: match abbreviation exactly/prefix, or name start
        match = card._searchAbbr === q ||
                card._searchAbbr.indexOf(q) === 0 ||
                card._searchName.indexOf(q) === 0;
      } else {
        match = card._searchText.indexOf(q) !== -1;
      }
      card.classList.toggle('is-hidden', !match);
      if (match) { shown++; }
    });

    if (noResults) {
      var none = q && shown === 0;
      noResults.hidden = !none;
      if (none && noResultsTerm) { noResultsTerm.textContent = raw; }
    }
    if (clearBtn) { clearBtn.hidden = !raw; }
    setCount(shown, raw);
  }

  var t;
  input.addEventListener('input', function () {
    clearTimeout(t);
    t = setTimeout(filter, 80);
  });

  // Enter with a single visible match: focus its first link for fast keyboard flow
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      var visible = cards.filter(function (c) { return !c.classList.contains('is-hidden'); });
      if (visible.length === 1) {
        var link = visible[0].querySelector('.state-links a');
        if (link) { e.preventDefault(); link.focus(); }
      }
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      input.value = '';
      filter();
      input.focus();
    });
  }

  // Initialize
  setCount(total, '');
})();

/* =========================================================
   Interactive state map
   Colors each state by who certifies agents there and opens
   a popup with the state's summary and official links.
   Everything is read from this page, so the map stays in step
   with the state cards and the federal resource list:
   - State-based states: each .state-card (data-summary, links, badge)
   - Federal states: the .ffm-states list + the federal General Resources
   ========================================================= */
(function () {
  'use strict';

  var svg = document.getElementById('us-map');
  var dialog = document.getElementById('state-dialog');
  if (!svg || !dialog) { return; }

  var TYPE_LABEL = {
    federal: 'Federal Marketplace (HealthCare.gov)',
    sbm: 'State-Based Marketplace',
    fedplus: 'Federal platform + state license'
  };

  var paths = Array.prototype.slice.call(svg.querySelectorAll('.map-state'));
  var byAbbr = {};
  var abbrByName = {};
  paths.forEach(function (p) {
    var abbr = p.getAttribute('data-abbr');
    var name = p.getAttribute('data-name');
    byAbbr[abbr] = { abbr: abbr, name: name, path: p, type: null };
    abbrByName[name.toLowerCase()] = abbr;
  });

  function linkText(a) {
    var clone = a.cloneNode(true);
    var ext = clone.querySelector('.ext');
    if (ext) { ext.parentNode.removeChild(ext); }
    return clone.textContent.replace(/\s+/g, ' ').trim();
  }
  function collectLinks(anchors) {
    return Array.prototype.map.call(anchors, function (a) {
      return { href: a.getAttribute('href'), text: linkText(a) };
    });
  }

  // State-based (and Arkansas) from the cards
  Array.prototype.forEach.call(document.querySelectorAll('.state-card[data-abbr]'), function (card) {
    var s = byAbbr[card.getAttribute('data-abbr')];
    if (!s) { return; }
    var badge = card.querySelector('.badge');
    var market = card.querySelector('.state-market');
    s.type = card.getAttribute('data-type') || 'sbm';
    s.market = market ? market.textContent.trim() : '';
    s.summary = card.getAttribute('data-summary') || '';
    s.badge = badge ? { text: badge.textContent.trim(), cls: badge.className } : null;
    s.links = collectLinks(card.querySelectorAll('.state-links a'));
    s.more = { href: '#' + card.id, text: 'Read the full ' + s.name + ' requirements on this page' };
  });

  // Federal states from the CMS-covered list
  var federalLinks = collectLinks(document.querySelectorAll('#federal .resource-list .rc-link'));
  Array.prototype.forEach.call(document.querySelectorAll('.ffm-states li'), function (li) {
    var s = byAbbr[abbrByName[li.textContent.trim().toLowerCase()]];
    if (!s || s.type) { return; }
    s.type = 'federal';
    s.links = federalLinks;
    s.more = { href: '#federal', text: 'Read the federal certification steps on this page' };
    if (s.abbr === 'OK') {
      s.market = 'HealthCare.gov (State-Based Marketplace on the Federal Platform)';
      s.summary = 'Oklahoma enrolls through HealthCare.gov and uses CMS certification. Complete CMS Marketplace registration and training through the CMS Enterprise Portal; there is no separate state Marketplace certification.';
    } else {
      s.market = 'HealthCare.gov (Federally-facilitated Marketplace)';
      s.summary = s.name + ' uses the Federal Marketplace. Complete CMS Marketplace registration and training once through the CMS Enterprise Portal; there is no separate state Marketplace certification.';
    }
    s.summary += ' You still need a license with a health line of authority.';
  });

  // Paint the map, labels, callouts and legend counts
  var counts = { federal: 0, sbm: 0, fedplus: 0 };
  Object.keys(byAbbr).forEach(function (abbr) {
    var s = byAbbr[abbr];
    if (!s.type) { return; }
    counts[s.type]++;
    s.path.classList.add('is-' + s.type);
    s.path.setAttribute('aria-label', s.name + ': ' + TYPE_LABEL[s.type] + '. Show certification links.');
    var callout = svg.querySelector('.map-callout[data-abbr="' + abbr + '"]');
    if (callout) { callout.classList.add('is-' + s.type); s.callout = callout; }
    var label = svg.querySelector('.map-labels text[data-abbr="' + abbr + '"]');
    if (label && s.type === 'fedplus') { label.classList.add('on-light'); }
  });
  Array.prototype.forEach.call(document.querySelectorAll('.map-count'), function (el) {
    var n = counts[el.getAttribute('data-count')];
    el.textContent = '(' + n + ')';
  });

  // ---- Popup ----
  var elType = document.getElementById('sd-type');
  var elTitle = document.getElementById('sd-title');
  var elMarket = document.getElementById('sd-market');
  var elBadge = document.getElementById('sd-badge');
  var elSummary = document.getElementById('sd-summary');
  var elLinks = document.getElementById('sd-links');
  var elMore = document.getElementById('sd-more');
  var active = null;
  var returnFocus = null;

  function setActive(s) {
    if (active) {
      active.path.classList.remove('is-active');
      if (active.callout) { active.callout.classList.remove('is-active'); }
    }
    active = s;
    if (s) {
      s.path.classList.add('is-active');
      if (s.callout) { s.callout.classList.add('is-active'); }
    }
  }

  function openState(abbr, focusBack) {
    var s = byAbbr[abbr];
    if (!s || !s.type) { return; }
    hideTip();
    setActive(s);
    elType.className = 'sd-type is-' + s.type;
    elType.textContent = TYPE_LABEL[s.type];
    elTitle.textContent = s.name;
    elMarket.textContent = s.market;
    elSummary.textContent = s.summary;
    if (s.badge) {
      elBadge.innerHTML = '';
      var b = document.createElement('span');
      b.className = s.badge.cls;
      b.textContent = s.badge.text;
      elBadge.appendChild(b);
      elBadge.hidden = false;
    } else {
      elBadge.hidden = true;
    }
    elLinks.innerHTML = '';
    s.links.forEach(function (l) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = l.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = l.text;
      var ext = document.createElement('span');
      ext.className = 'ext';
      ext.setAttribute('aria-hidden', 'true');
      ext.textContent = '↗';
      a.appendChild(ext);
      li.appendChild(a);
      elLinks.appendChild(li);
    });
    elMore.href = s.more.href;
    elMore.textContent = s.more.text;

    returnFocus = focusBack || document.activeElement;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) { dialog.showModal(); }
    } else {
      dialog.setAttribute('open', '');
    }
    dialog.scrollTop = 0;
  }

  function closeDialog() {
    if (typeof dialog.close === 'function') { dialog.close(); } else { dialog.removeAttribute('open'); onClosed(); }
  }
  function onClosed() {
    setActive(null);
    if (returnFocus && typeof returnFocus.focus === 'function') { returnFocus.focus(); }
    returnFocus = null;
  }
  dialog.addEventListener('close', onClosed);
  dialog.querySelector('.sd-close').addEventListener('click', closeDialog);
  // Click on the dimmed backdrop closes the popup
  dialog.addEventListener('click', function (e) {
    if (e.target !== dialog) { return; }
    var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { closeDialog(); }
  });
  // "Read the full requirements" jumps down the page
  elMore.addEventListener('click', function () {
    returnFocus = null;
    closeDialog();
  });

  // ---- Map interaction ----
  function abbrFromEvent(e) {
    var el = e.target.closest ? e.target.closest('[data-abbr]') : null;
    return el && svg.contains(el) ? el.getAttribute('data-abbr') : null;
  }
  svg.addEventListener('click', function (e) {
    var abbr = abbrFromEvent(e);
    if (abbr) { openState(abbr, byAbbr[abbr].path); }
  });
  svg.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') { return; }
    var abbr = abbrFromEvent(e);
    if (abbr) { e.preventDefault(); openState(abbr, byAbbr[abbr].path); }
  });

  // ---- Hover tooltip ----
  var stage = svg.parentNode;
  var tip = document.getElementById('map-tooltip');
  var hovered = null;
  function setHover(s) {
    if (hovered === s) { return; }
    if (hovered) {
      hovered.path.classList.remove('is-hover');
      if (hovered.callout) { hovered.callout.classList.remove('is-hover'); }
    }
    hovered = s;
    if (s) {
      s.path.classList.add('is-hover');
      if (s.callout) { s.callout.classList.add('is-hover'); }
    }
  }
  function hideTip() {
    setHover(null);
    if (tip) { tip.hidden = true; }
  }
  svg.addEventListener('mousemove', function (e) {
    var abbr = abbrFromEvent(e);
    var s = abbr && byAbbr[abbr];
    if (!s || !s.type) { hideTip(); return; }
    setHover(s);
    if (!tip) { return; }
    if (tip.getAttribute('data-abbr') !== abbr) {
      tip.setAttribute('data-abbr', abbr);
      tip.innerHTML = '';
      var strong = document.createElement('strong');
      strong.textContent = s.name;
      var span = document.createElement('span');
      span.textContent = TYPE_LABEL[s.type] + ' · Click for links';
      tip.appendChild(strong);
      tip.appendChild(span);
    }
    var r = stage.getBoundingClientRect();
    var x = e.clientX - r.left;
    var half = tip.offsetWidth / 2 || 110;
    x = Math.max(half, Math.min(r.width - half, x));
    tip.style.left = x + 'px';
    tip.style.top = (e.clientY - r.top) + 'px';
    tip.hidden = false;
  });
  svg.addEventListener('mouseleave', hideTip);

  // ---- List picker (keyboard, screen reader and small-screen friendly) ----
  var picker = document.querySelector('.map-picker');
  var select = document.getElementById('map-select');
  if (picker && select) {
    paths.forEach(function (p) {
      var s = byAbbr[p.getAttribute('data-abbr')];
      if (!s.type) { return; }
      var opt = document.createElement('option');
      opt.value = s.abbr;
      opt.textContent = s.name;
      select.appendChild(opt);
    });
    select.addEventListener('change', function () {
      if (select.value) { openState(select.value, select); select.value = ''; }
    });
    picker.hidden = false;
  }
})();
