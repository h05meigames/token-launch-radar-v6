// Token Launch Radar v6 — the dashboard. Static: it reads window.RADAR
// from data.js, renders the board, and never touches the network.
(function () {
  'use strict';
  var D = window.RADAR;
  var rows = D.rows;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(v) {
    if (v == null) return '—';
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v >= 1e8 ? Math.round(v / 1e6) : (v / 1e6).toFixed(1)) + 'M';
    if (v >= 1e3) return '$' + Math.round(v / 1e3) + 'K';
    return '$' + Math.round(v);
  }
  function pct(v) {
    if (v == null) return '—';
    var cls = v > 0 ? 'up' : v < 0 ? 'down' : '';
    return '<span class="' + cls + '">' + (v > 0 ? '+' : '') + v.toFixed(2) + '%</span>';
  }
  function age(v) { return v == null ? '—' : v + 'd'; }

  // Header stats.
  var top = rows[0];
  document.getElementById('stats').innerHTML =
    '<div><dt>Board</dt><dd>' + D.board_size + ' rows</dd></div>' +
    '<div><dt>Watchlist</dt><dd>' + D.watchlist_size + ' / ' + D.watchlist_size + '</dd></div>' +
    '<div><dt>Top implied value</dt><dd>' + money(top.implied_value_usd) + '</dd></div>' +
    '<div><dt>Global multiple</dt><dd>' + D.global_multiple.toFixed(3) + '×</dd></div>' +
    '<div><dt>Snapshot</dt><dd>' + esc(D.as_of) + '</dd></div>';
  document.getElementById('src').textContent =
    'Source: ' + D.source + '. Snapshot as of ' + D.as_of +
    '. ' + D.dead_tokens_excluded + ' dead tokens (market cap zero or less) excluded from the comparables. Model ' +
    D.model_version + ': implied = TVL × shrunk multiple × momentum × stickiness × timing × diversification, clamped to 2%–200% of TVL.';

  // Filter options.
  var cats = {}, chains = {};
  rows.forEach(function (r) {
    if (r.category) cats[r.category] = (cats[r.category] || 0) + 1;
    r.chains.forEach(function (c) { chains[c] = (chains[c] || 0) + 1; });
  });
  var catSel = document.getElementById('cat');
  Object.keys(cats).sort().forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c + ' (' + cats[c] + ')';
    catSel.appendChild(o);
  });
  var chainSel = document.getElementById('chain');
  Object.keys(chains).sort().forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c + ' (' + chains[c] + ')';
    chainSel.appendChild(o);
  });
  // The largest category, for the filtered screenshot.
  var largestCat = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; })[0];

  function filtered() {
    var q = document.getElementById('q').value.trim().toLowerCase();
    var cat = catSel.value, chain = chainSel.value;
    var wl = document.getElementById('wl').checked;
    var sort = document.getElementById('sort').value;
    var list = rows.filter(function (r) {
      if (q && (r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0)) return false;
      if (cat && r.category !== cat) return false;
      if (chain && r.chains.indexOf(chain) < 0) return false;
      if (wl && !r.watchlist) return false;
      return true;
    });
    var by = {
      value: function (a, b) { return a.rank - b.rank; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd || a.rank - b.rank; },
      change: function (a, b) { return (b.change_7d == null ? -1e9 : b.change_7d) - (a.change_7d == null ? -1e9 : a.change_7d) || a.rank - b.rank; },
      age: function (a, b) { return (b.age_days == null ? -1 : b.age_days) - (a.age_days == null ? -1 : a.age_days) || a.rank - b.rank; },
      roi: function (a, b) { return b.roi_per_100_usd - a.roi_per_100_usd || a.rank - b.rank; },
    }[sort];
    return list.sort(by);
  }

  function chainCell(r) {
    // The board's chains column must stay narrow or the value columns
    // scroll off the frame: two chains, then a count. The detail
    // view lists every chain.
    if (r.chains.length === 0) return '—';
    if (r.chains.length <= 2) return esc(r.chains.join(', '));
    return esc(r.chains.slice(0, 2).join(', ')) + ' +' + (r.chains.length - 2);
  }

  function renderBoard() {
    var list = filtered();
    var html = list.map(function (r) {
      return '<tr' + (r.rank <= 3 ? ' class="top3"' : '') + '><td>' + r.rank + '</td>' +
        '<td><a class="name" href="#/p/' + esc(r.slug) + '">' + esc(r.name) + '</a>' +
        (r.watchlist ? '<span class="badge">WATCHLIST</span>' : '') + '</td>' +
        '<td>' + esc(r.category || '—') + '</td><td>' + chainCell(r) + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + money(r.implied_value_usd) + '</td>' +
        '<td class="num">' + money(r.roi_per_100_usd) + '</td>' +
        '<td>' + esc(r.launch_window) + '</td>' +
        '<td><button class="plan-btn" data-slug="' + esc(r.slug) + '">Farm plan</button></td></tr>';
    }).join('');
    document.getElementById('rows').innerHTML = html ||
      '<tr><td colspan="10">No protocols match these filters.</td></tr>';
    document.getElementById('count').textContent =
      list.length + ' of ' + rows.length + ' protocols' +
      (catSel.value ? ' · ' + catSel.value : '');
  }

  function factor(title, value, widthPct, note) {
    return '<div class="factor"><h3>' + title + '</h3><div class="val">' + value + '</div>' +
      '<div class="bar"><i style="width:' + Math.max(2, Math.min(100, widthPct)) + '%"></i></div>' +
      '<p>' + note + '</p></div>';
  }

  function renderDetail(slug) {
    var r = rows.filter(function (x) { return x.slug === slug; })[0];
    var el = document.getElementById('detail');
    if (!r) { el.hidden = true; el.innerHTML = ''; return; }
    var peers = r.category_comps === 1 ? '1 trading peer' : r.category_comps + ' trading peers';
    var rel = Math.round(r.reliability * 100);
    el.innerHTML =
      '<h2>#' + r.rank + ' ' + esc(r.name) + (r.watchlist ? '<span class="badge">WATCHLIST</span>' : '') + '</h2>' +
      '<p class="meta">' + esc(r.category || 'Uncategorized') + ' · ' + esc(r.chains.join(', ') || '—') +
      ' · TVL ' + money(r.tvl_usd) + ' · 7d ' + (r.change_7d == null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(2) + '%') +
      ' · tokenless ' + age(r.age_days) + ' · launch window ' + esc(r.launch_window) +
      (r.multiple_clamped ? ' · value clamped to 2%–200% of TVL' : '') + '</p>' +
      '<div class="factors">' +
      factor('Shrunk multiple', r.shrunk_multiple.toFixed(3) + '×', (r.shrunk_multiple / 2) * 100,
        'Category median ' + r.category_multiple.toFixed(3) + '× from ' + peers +
        ', reliability ' + rel + '% — blended with the global ' + D.global_multiple.toFixed(3) + '×.') +
      factor('Momentum', r.momentum_multiplier.toFixed(2) + '×', ((r.momentum_multiplier - 0.7) / 0.8) * 100,
        'Weekly TVL change clamped to −40%…+80%, then weighted 0.5.') +
      factor('Stickiness', r.stickiness_multiplier.toFixed(2) + '×', ((r.stickiness_multiplier - 0.8) / 0.2) * 100,
        'Violent weeks are hot money: a ±100% week loses the full 15%.') +
      factor('Timing', r.timing_multiplier.toFixed(2) + '×', ((r.timing_multiplier - 0.65) / 0.4) * 100,
        'Launch-timing bell peaking near three tokenless years.') +
      factor('Diversification', r.diversification_multiplier.toFixed(2) + '×', ((r.diversification_multiplier - 0.9) / 0.16) * 100,
        r.chains.length + (r.chains.length === 1 ? ' chain' : ' chains') + ': spread across chains is worth more.') +
      factor('Implied value', money(r.implied_value_usd), Math.min(100, (r.implied_value_usd / r.tvl_usd) * 250),
        money(r.roi_per_100_usd) + ' of implied value per $100 farmed.') +
      '</div>' +
      '<p class="math">' + money(r.tvl_usd) + ' × ' + r.shrunk_multiple.toFixed(3) + ' × ' +
      r.momentum_multiplier.toFixed(2) + ' × ' + r.stickiness_multiplier.toFixed(2) + ' × ' +
      r.timing_multiplier.toFixed(2) + ' × ' + r.diversification_multiplier.toFixed(2) +
      ' = ' + money(r.implied_value_usd) + '</p>' +
      '<h3>Farm plan — ' + esc(r.launch_window) + '</h3>' +
      '<ol class="steps">' + r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    el.hidden = false;
    el.scrollIntoView({ block: 'start' });
  }

  // Comparables table.
  document.getElementById('multiples').innerHTML = D.multiples.map(function (m) {
    return '<tr><td>' + esc(m.category) + '</td><td class="num">' + m.comps + '</td>' +
      '<td class="num">' + m.median_multiple.toFixed(3) + '×</td>' +
      '<td class="num">' + m.shrunk_multiple.toFixed(3) + '×</td>' +
      '<td class="num">' + Math.round(m.reliability * 100) + '%</td></tr>';
  }).join('');
  // Largest live tokens.
  document.getElementById('live').innerHTML = D.live.map(function (p) {
    return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.category || '—') + '</td>' +
      '<td class="num">' + money(p.mcap_usd) + '</td>' +
      '<td class="num">' + (p.mcap_tvl == null ? '—' : p.mcap_tvl.toFixed(3) + '×') + '</td></tr>';
  }).join('');

  // Events.
  ['q', 'cat', 'chain', 'wl', 'sort'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', renderBoard);
    document.getElementById(id).addEventListener('change', renderBoard);
  });
  document.getElementById('rows').addEventListener('click', function (e) {
    var b = e.target.closest('.plan-btn');
    if (b) location.hash = '#/p/' + b.getAttribute('data-slug');
  });
  window.addEventListener('hashchange', route);
  function route() {
    var m = location.hash.match(/^#\/p\/(.+)$/);
    if (m) renderDetail(decodeURIComponent(m[1]));
    else { var el = document.getElementById('detail'); el.hidden = true; el.innerHTML = ''; }
  }

  // Shot modes for the screenshots.
  var params = new URLSearchParams(location.search);
  if (params.get('shot') === 'filtered') {
    catSel.value = largestCat;
  }
  renderBoard();
  if (params.get('shot') === 'detail') renderDetail(rows[0].slug);
  else route();
})();
