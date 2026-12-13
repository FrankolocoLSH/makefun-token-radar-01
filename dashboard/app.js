/* Token Radar dashboard (model radar-2). Renders window.RADAR from data.js.
   Board: pre-token protocols ranked by implied value. Live: tokens that already
   trade, shown with the market's own values. State lives in the URL hash so a
   view is shareable and a screenshot is reproducible: #view=board|live,
   #q=text, #cat=Category, #chain=Chain, #sort=rank|tvl|growth|age|value,
   #dir=asc|desc, #detail=slug. */
(function () {
  'use strict';
  var R = window.RADAR;
  var root = document.getElementById('board');
  if (!R || !root) return;
  root.setAttribute('aria-busy', 'false');

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n == null) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    return '<span class="' + (n > 0 ? 'up' : n < 0 ? 'down' : '') + '">' + s + '</span>';
  }
  function age(n) { return n == null ? 'unknown' : n + 'd'; }
  function parseHash() {
    var h = (location.hash || '').replace(/^#/, '');
    var out = { view: 'board', q: '', cat: '', chain: '', sort: 'rank', dir: 'asc', detail: '' };
    h.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i < 0) return;
      var k = kv.slice(0, i), v = decodeURIComponent(kv.slice(i + 1));
      if (k in out) out[k] = v;
    });
    return out;
  }
  function setHash(s) {
    var parts = [];
    ['view', 'q', 'cat', 'chain', 'sort', 'dir', 'detail'].forEach(function (k) {
      var def = { view: 'board', q: '', cat: '', chain: '', sort: 'rank', dir: 'asc', detail: '' }[k];
      if (s[k] !== def && s[k] !== '') parts.push(k + '=' + encodeURIComponent(s[k]));
    });
    var h = parts.join('&');
    if (('#' + h) !== location.hash) history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
  }

  /* ---------- farm plan (mirrors lib/model.ts: same rules, same tiers) ---------- */
  function capitalFor(tvl) {
    if (tvl >= 5e9) return 250;
    if (tvl >= 1e9) return 150;
    if (tvl >= 1e8) return 100;
    return 50;
  }
  function holdFor(a) { if (a == null) return 30; if (a < 180) return 60; if (a < 365) return 45; return 30; }
  function actionFor(row, cap, chain) {
    var c = (row.category || '').toLowerCase(), n = row.name;
    if (/lend|cdp|collateral/.test(c)) return 'Supply $' + cap + ' of USDC to ' + n + ' on ' + chain + ' and keep the loan-to-value under 50 percent.';
    if (/dex|yield|leveraged farm/.test(c)) return 'Provide $' + cap + ' of liquidity to ' + n + '\u2019s largest pool on ' + chain + ' and leave it staked in the pool.';
    if (/bridge/.test(c)) return 'Bridge $' + cap + ' of USDC to ' + chain + ' through ' + n + ' and put the bridged funds to work in its app.';
    if (/staking|restak/.test(c)) return 'Stake $' + cap + ' of the chain\u2019s staking asset through ' + n + ' and keep the receipt token.';
    if (/perpetual|deriv/.test(c)) return 'Deposit $' + cap + ' of USDC as margin on ' + n + ' and open one small hedged position.';
    if (/prediction/.test(c)) return 'Fund $' + cap + ' and place one market position on ' + n + ', then leave it to settle.';
    if (/curator|allocator|vault/.test(c)) return 'Deposit $' + cap + ' into a ' + n + ' vault on ' + chain + ' and hold the vault shares.';
    if (/stable/.test(c)) return 'Mint or deposit $' + cap + ' of the stable asset through ' + n + ' on ' + chain + ' and hold it.';
    if (/rwa/.test(c)) return 'Mint $' + cap + ' of the protocol\u2019s yield-bearing asset on ' + chain + ' and hold it.';
    if (/insurance/.test(c)) return 'Buy $' + cap + ' of cover from ' + n + ' on ' + chain + ' and keep the policy active.';
    return 'Deposit $' + cap + ' of USDC into ' + n + ' on ' + chain + ' and keep the position open.';
  }
  function weeklyFor(row) {
    var c = (row.category || '').toLowerCase();
    if (/lend|cdp/.test(c)) return 'a borrow or a repayment';
    if (/dex/.test(c)) return 'a swap through its pools';
    if (/yield/.test(c)) return 'a deposit or a harvest';
    if (/bridge/.test(c)) return 'a bridge transfer';
    if (/perpetual|deriv/.test(c)) return 'a trade or a funding payment';
    if (/prediction/.test(c)) return 'a market position';
    if (/staking|restak/.test(c)) return 'a stake or a restake';
    return 'a deposit, a swap or a vote';
  }
  function farmSteps(row) {
    var chain = (row.chains && row.chains[0]) || 'its main chain';
    var cap = capitalFor(row.tvl_usd), hold = holdFor(row.age_days);
    var gas = cap >= 150 ? 8 : 4;
    var raw = [
      ['Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper.', 'under $3 of gas for the first transaction', '5 minutes'],
      [actionFor(row, cap, chain), '$' + cap + ' of capital and about $' + gas + ' of gas', '15 minutes to set up'],
      ['Do one qualifying action each week, such as ' + weeklyFor(row) + ', so the wallet shows steady use.', 'about $2 of gas a week', '10 minutes a week'],
      ['Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', 'the $' + cap + ' stays in the position', hold + ' days'],
      ['Once a month, check the protocol\u2019s own site to confirm it still records no token before you add more funds.', 'nothing to check', '5 minutes a month'],
      ['Before you withdraw, open the protocol\u2019s own points or rewards page and claim only from the link it publishes.', 'no fee to check, and never pay to claim', '10 minutes'],
      ['Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', 'nothing but the log', '5 minutes'],
    ];
    return raw.map(function (s) { return s[0] + ' Cost: ' + s[1] + '. Time: ' + s[2] + '.'; });
  }

  /* ---------- state + render ---------- */
  var state = parseHash();
  var SORTS = {
    rank: function (a, b) { return a.rank - b.rank; },
    tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
    growth: function (a, b) { return (b.change_7d == null ? -1e9 : b.change_7d) - (a.change_7d == null ? -1e9 : a.change_7d); },
    age: function (a, b) { return (b.age_days == null ? -1 : b.age_days) - (a.age_days == null ? -1 : a.age_days); },
    value: function (a, b) { return b.implied_value_usd - a.implied_value_usd; },
  };
  function categories() {
    var s = {};
    R.rows.forEach(function (r) { if (r.category) s[r.category] = 1; });
    return Object.keys(s).sort();
  }
  function chains() {
    var s = {};
    R.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { s[c] = 1; }); });
    return Object.keys(s).sort();
  }
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    var rows = R.rows.filter(function (r) {
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && !(r.chains || []).indexOf(state.chain) >= 0) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var fn = SORTS[state.sort] || SORTS.rank;
    rows = rows.slice().sort(fn);
    if (state.dir === 'desc' && state.sort === 'rank') rows.reverse();
    if (state.dir === 'asc' && state.sort !== 'rank') rows.reverse();
    return rows;
  }
  function detailRow() {
    if (!state.detail) return null;
    for (var i = 0; i < R.rows.length; i++) if (R.rows[i].slug === state.detail) return R.rows[i];
    return null;
  }
  function detailHtml(row) {
    var m = R.model;
    var base = Math.round(row.tvl_usd * m.base_multiple);
    var steps = farmSteps(row).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var g = row.change_7d == null ? 'not reported' : (row.change_7d > 0 ? '+' : '') + row.change_7d.toFixed(1) + '%';
    return '<section class="detail" id="detail"><h2>#' + row.rank + ' ' + esc(row.name) + '</h2>' +
      '<p class="meta"><span class="badge pre">PRE-TOKEN</span> ' + esc(row.category || 'Uncategorised') + ' · ' + esc((row.chains || []).join(', ') || '—') +
      ' · tracked since ' + esc(row.listed_at || 'unknown') + ' · snapshot ' + esc(R.as_of) + '</p>' +
      '<p class="why">Why rank #' + row.rank + ': ' + esc(row.name) + ' holds ' + money(row.tvl_usd) + ' of TVL' +
      (row.change_7d == null ? '' : ' and ' + (row.change_7d >= 0 ? 'grew ' : 'fell ') + Math.abs(row.change_7d).toFixed(1) + '% in 7 days') +
      ', with no token recorded. The model prices that at ' + money(row.implied_value_usd) + ' of implied value.</p>' +
      '<h3>How the value is built (model ' + esc(R.model_version) + ')</h3>' +
      '<table class="math"><tbody>' +
      '<tr><td>TVL ' + money(row.tvl_usd) + ' × ' + m.base_multiple + '</td><td>' + money(base) + '</td></tr>' +
      '<tr><td>7-day change ' + esc(g) + ' → growth ×' + row.growth_multiplier + '</td><td>×' + row.growth_multiplier + '</td></tr>' +
      '<tr><td>Age ' + age(row.age_days) + ' with no token → maturity ×' + row.maturity_multiplier + '</td><td>×' + row.maturity_multiplier + '</td></tr>' +
      '<tr><td>' + (row.chains || []).length + ' chain' + ((row.chains || []).length === 1 ? '' : 's') + ' → breadth ×' + row.chain_multiplier + '</td><td>×' + row.chain_multiplier + '</td></tr>' +
      '<tr><td>Category ' + esc(row.category || '—') + ' → ×' + row.category_multiplier + '</td><td>×' + row.category_multiplier + '</td></tr>' +
      '<tr class="total"><td>Implied value</td><td>' + money(row.implied_value_usd) + '</td></tr>' +
      '</tbody></table>' +
      '<h3>Farm plan — 7 steps</h3><ol class="steps">' + steps + '</ol></section>';
  }
  function boardHtml() {
    var rows = filteredRows();
    var d = detailRow();
    var cats = categories().map(function (c) { return '<option' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
    var chs = chains().map(function (c) { return '<option' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
    function th(label, key, cls) {
      var arrow = state.sort === key ? (state.dir === 'asc' ? ' ↑' : ' ↓') : '';
      return '<th class="' + (cls || '') + '"><button data-sort="' + key + '">' + label + arrow + '</button></th>';
    }
    var body = rows.slice(0, 60).map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"' + (d && d.slug === r.slug ? ' class="sel"' : '') + '>' +
        '<td class="rank">#' + r.rank + '</td>' +
        '<td><span class="name">' + esc(r.name) + '</span><br><span class="slug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc((r.chains || []).slice(0, 2).join(', ') || '—') + ((r.chains || []).length > 2 ? ' +' + ((r.chains || []).length - 2) : '') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + age(r.age_days) + '</td>' +
        '<td class="num"><b>' + money(r.implied_value_usd) + '</b></td></tr>';
    }).join('');
    return (d ? detailHtml(d) : '') +
      '<div class="controls"><input id="q" type="search" placeholder="Search name or slug…" value="' + esc(state.q) + '" aria-label="Search">' +
      '<select id="cat" aria-label="Category"><option value="">All categories</option>' + cats + '</select>' +
      '<select id="chain" aria-label="Chain"><option value="">All chains</option>' + chs + '</select>' +
      '<span class="count">' + rows.length + ' of ' + R.rows.length + ' protocols' + (rows.length > 60 ? ' · showing 60' : '') + '</span></div>' +
      '<table><thead><tr>' + th('#', 'rank') + '<th>Protocol</th><th>Category</th><th>Chains</th>' +
      th('TVL', 'tvl', 'num') + th('7d', 'growth', 'num') + th('Age', 'age', 'num') + th('Implied value', 'value', 'num') +
      '</tr></thead><tbody>' + (body || '<tr><td colspan="8" class="empty">No protocols match these filters.</td></tr>') + '</tbody></table>';
  }
  function liveHtml() {
    var body = R.live.map(function (r) {
      return '<tr><td><span class="name">' + esc(r.name) + '</span><br><span class="slug">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td><td>' + esc((r.chains || []).slice(0, 2).join(', ') || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + money(r.mcap_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td></tr>';
    }).join('');
    return '<p class="why">These tokens already trade, so the board shows the market\u2019s own values — never a model\u2019s guess. They are here so a reader can tell a launch that already happened from one still to come.</p>' +
      '<table><thead><tr><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">7d</th></tr></thead><tbody>' + body + '</tbody></table>';
  }
  function render() {
    var m = R.model;
    var html = '<div class="wrap"><header class="top"><div><h1>TOKEN RADAR<span class="dot">.</span></h1>' +
      '<p class="sub">Pre-token protocols, ranked by what a token would be worth if the protocol\u2019s record stayed as it is. ' +
      'Snapshot ' + esc(R.as_of) + ' · 758 protocols · watchlist floor ' + money(R.floor_usd) + ' TVL.</p></div></header>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + R.board_size + '</b><span>protocols ranked</span></div>' +
      '<div class="stat"><b>' + R.watchlist_size + '</b><span>watchlist covered</span></div>' +
      '<div class="stat"><b>' + R.early_size + '</b><span>early finds below the floor</span></div>' +
      '<div class="stat"><b>' + money(R.rows[0].implied_value_usd) + '</b><span>top implied value</span></div>' +
      '</div>' +
      '<p class="model">Model <b>' + esc(R.model_version) + '</b> — implied value = TVL × ' + m.base_multiple +
      ' × (1 + clamped 7-day change × ' + m.growth_weight + ') × maturity (0.55–1.00 over 4 years with no token)' +
      ' × chain breadth × category. Nothing is hardcoded by name: the same function scores every row.</p>' +
      '<div class="tabs"><button data-view="board" aria-pressed="' + (state.view === 'board') + '">Pre-token board</button>' +
      '<button data-view="live" aria-pressed="' + (state.view === 'live') + '">Live tokens</button></div>' +
      (state.view === 'live' ? liveHtml() : boardHtml()) +
      '<footer>Data: DefiLlama protocols, fetched ' + esc(R.as_of) + '. “Records no token” means the snapshot records none — a protocol may still have a token its record does not carry. Implied values are this radar\u2019s own claim, not a prediction that a token will launch.</footer></div>';
    root.innerHTML = html;
    bind();
  }
  function bind() {
    root.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () { state.view = b.getAttribute('data-view'); state.detail = ''; render(); setHash(state); });
    });
    root.querySelectorAll('[data-sort]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-sort');
        if (state.sort === k) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
        else { state.sort = k; state.dir = k === 'rank' ? 'asc' : 'desc'; }
        render(); setHash(state);
      });
    });
    var q = root.querySelector('#q');
    if (q) q.addEventListener('input', function () { state.q = q.value; render(); setHash(state); var nq = root.querySelector('#q'); if (nq) { nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); } });
    var cat = root.querySelector('#cat');
    if (cat) cat.addEventListener('change', function () { state.cat = cat.value; render(); setHash(state); });
    var chain = root.querySelector('#chain');
    if (chain) chain.addEventListener('change', function () { state.chain = chain.value; render(); setHash(state); });
    root.querySelectorAll('tbody tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        state.detail = state.detail === tr.getAttribute('data-slug') ? '' : tr.getAttribute('data-slug');
        render(); setHash(state);
        var d = root.querySelector('#detail'); if (d) d.scrollIntoView();
      });
    });
  }
  window.addEventListener('hashchange', function () { state = parseHash(); render(); });
  render();
})();
