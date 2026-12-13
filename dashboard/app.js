const data = window.RADAR;
const rowsEl = document.getElementById("rows");
const detailEl = document.getElementById("detail");
const qEl = document.getElementById("q");
const filterEl = document.getElementById("filter");
const sortEl = document.getElementById("sort");

function money(n) {
  if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + n;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function stats() {
  const pre = data.rows.filter((r) => r.pre_token).length;
  const total = data.rows.reduce((a, r) => a + r.implied_value_usd, 0);
  document.getElementById("meta").textContent =
    `Snapshot ${data.as_of} · ${data.protocols_scanned} protocols scanned · model ${data.model}`;
  document.getElementById("stats").innerHTML = [
    [data.rows.length, "ranked rows"],
    [pre, "pre-token"],
    [data.watchlist_size, "watchlist covered"],
    [money(total), "combined implied"],
    [esc(data.rows[0].name), "top signal"],
  ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
}
function visible() {
  const q = qEl.value.trim().toLowerCase();
  let rows = data.rows.filter((r) => {
    if (filterEl.value === "pre" && !r.pre_token) return false;
    if (filterEl.value === "watch" && !r.watchlist) return false;
    if (filterEl.value === "live" && r.pre_token) return false;
    if (!q) return true;
    return [r.name, r.slug, r.category, r.chains.join(" ")].join(" ").toLowerCase().includes(q);
  });
  const key = sortEl.value;
  rows = rows.slice().sort((a, b) => {
    if (key === "tvl") return b.tvl_usd - a.tvl_usd;
    if (key === "growth") return (b.change_7d ?? -9) - (a.change_7d ?? -9);
    if (key === "age") return b.age_years - a.age_years;
    return a.rank - b.rank;
  });
  return rows;
}
function showDetail(r) {
  detailEl.innerHTML =
    `<h2>#${r.rank} ${esc(r.name)}</h2>` +
    `<p class="why">${esc(r.rationale)}</p>` +
    `<p>Implied launch value <b>${money(r.implied_value_usd)}</b> · TVL ${money(r.tvl_usd)} · ` +
    `${r.pre_token ? "pre-token" : "token live"}${r.watchlist ? " · watchlist" : ""}</p>` +
    `<h3>Farm plan</h3><ol>${r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
  document.querySelectorAll("tbody tr").forEach((tr) =>
    tr.classList.toggle("active", tr.dataset.slug === r.slug));
}
function render() {
  const rows = visible();
  rowsEl.innerHTML = rows.map((r) => {
    const chg = r.change_7d == null ? "—" : (r.change_7d * 100).toFixed(1) + "%";
    const cls = r.change_7d == null ? "" : r.change_7d >= 0 ? "pos" : "neg";
    const badge = r.pre_token
      ? `<span class="badge pre">pre-token</span>`
      : `<span class="badge">live</span>`;
    const watch = r.watchlist ? ` <span class="badge watch">watch</span>` : "";
    return `<tr data-slug="${esc(r.slug)}"><td>${r.rank}</td>` +
      `<td><b>${esc(r.name)}</b><br><small>${esc(r.slug)}</small></td>` +
      `<td>${esc(r.category)}</td><td class="num">${money(r.tvl_usd)}</td>` +
      `<td class="num ${cls}">${chg}</td><td class="num">${r.age_years}y</td>` +
      `<td>${badge}${watch}</td><td class="num"><b>${money(r.implied_value_usd)}</b></td></tr>`;
  }).join("");
  rowsEl.querySelectorAll("tr").forEach((tr) => {
    tr.addEventListener("click", () => {
      const r = data.rows.find((x) => x.slug === tr.dataset.slug);
      if (r) showDetail(r);
    });
  });
}
[qEl, filterEl, sortEl].forEach((el) => el.addEventListener("input", render));
stats();
render();
if (data.rows[0]) showDetail(data.rows[0]);
