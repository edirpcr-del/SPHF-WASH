// Visuals, controls and page behaviour
const F = {};
F.short = (v) => { v = +v || 0; const a = Math.abs(v); return a >= 1e6 ? d3.format('.2f')(Math.round(v / 1e4) / 100) + 'M' : a >= 1e3 ? d3.format('.0f')(v / 1e3) + 'K' : d3.format(',')(Math.round(v)); };
F.pkr = (v) => 'PKR ' + F.short(v);
F.full = (v) => 'PKR ' + d3.format(',')(Math.round(+v || 0));
F.pct = (v) => d3.format('.1f')(+v || 0) + '%';
F.int = (v) => d3.format(',')(Math.round(+v || 0));
F.month = (k) => d3.utcFormat('%b %Y')(new Date(k + '-01T00:00:00Z'));
F.date = (s) => s ? d3.utcFormat('%d %b %Y')(new Date(String(s).slice(0, 10) + 'T00:00:00Z')) : 'â€”€';
function fmt(v, k) {
  if (v == null || v === '') return 'â€”€';
  switch (k) { case 'pkr': return F.pkr(v); case 'full': return F.full(v); case 'pct': return F.pct(v); case 'text': return String(v);
    case 'days': return F.int(v) + ' days'; case 'date': return F.date(v); case 'score': return d3.format('.1f')(+v); default: return F.int(v); }
}
const P = () => dash.params();
const toggle = (name, val) => dash.setParams({[name]: P()[name] === val ? null : val});
function gate(el, ids) {
  const bad = ids.map((i) => dash.data(i)).find((s) => s.status !== 'ok');
  if (!bad) return true;
  el.replaceChildren(); if (bad.status !== 'loading') empty(el, 'This part could not load its data.');
  return false;
}
function empty(el, msg) { const p = document.createElement('p'); p.className = 'sp-note'; p.textContent = msg; el.append(p); }
function tip(el) {
  const t = document.createElement('div'); t.className = 'sp-tip'; t.hidden = true; el.append(t);
  return {
    show(ev, lines) {
      t.replaceChildren(...lines.filter(Boolean).map((l, i) => { const d = document.createElement('div'); d.textContent = l; if (i === 0) d.style.fontWeight = '600'; return d; }));
      t.hidden = false; const r = el.getBoundingClientRect(); let x = ev.clientX - r.left + 12; const y = ev.clientY - r.top + 12;
      if (x + t.offsetWidth > el.clientWidth) x = Math.max(0, ev.clientX - r.left - t.offsetWidth - 12);
      t.style.left = x + 'px'; t.style.top = y + 'px';
    },
    hide() { t.hidden = true; },
  };
}
function textW(svg, s, cls) { const t = svg.append('text').attr('class', cls || 'sp-lbl').text(s); const w = t.node().getComputedTextLength(); t.remove(); return w; }
const clip = (s, w) => { const n = Math.floor(w / 6.5); return s.length > n ? (n > 3 ? s.slice(0, n - 1) + 'â€”¦' : '') : s; };
const chip = (txt, cls) => { const s = document.createElement('span'); s.className = 'chip ' + cls; s.textContent = txt; return s; };
const stageCls = (s) => 's' + SP.STAGES.indexOf(s);
const riskCls = (r) => 'r-' + String(r).replace(' ', '');
const td = (v, cls) => { const c = document.createElement('td'); if (cls) c.className = cls; if (v instanceof Node) c.append(v); else c.textContent = v; return c; };
const noRows = (tb, n, msg) => { const tr = document.createElement('tr'); const c = td(msg); c.colSpan = n; tr.append(c); tb.append(tr); };

// ---------- generic charts
function hbars(el, rows, o) {
  el.replaceChildren();
  if (!rows.length) return empty(el, 'No records match the current filters.');
  const W = el.clientWidth || 600;
  const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', o.aria).attr('width', W);
  const lw = d3.max(rows, (r) => textW(svg, r[o.key])) || 40;
  const m = {l: lw + 12, r: 74, t: 6, b: 6}, band = o.series.length * 15 + 14, H = m.t + m.b + rows.length * band;
  svg.attr('height', H);
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => d3.max(o.series, (s) => +r[s.f])) || 1]).range([m.l, Math.max(m.l + 10, W - m.r)]);
  const y = d3.scaleBand().domain(rows.map((r) => r[o.key])).range([m.t, H - m.b]).paddingInner(0.22);
  const ys = d3.scaleBand().domain(o.series.map((s) => s.f)).range([0, y.bandwidth()]).padding(0.08);
  const T = tip(el);
  const g = svg.selectAll('g.row').data(rows).join('g').attr('class', 'row').attr('transform', (r) => `translate(0,${y(r[o.key])})`)
    .style('cursor', o.onClick ? 'pointer' : null).style('opacity', (r) => o.sel && r[o.key] !== o.sel ? 0.35 : 1)
    .on('click', (e, r) => o.onClick && o.onClick(r))
    .on('pointermove', (e, r) => T.show(e, [r[o.key], ...o.series.map((s) => s.name + ': ' + o.fmtFull(+r[s.f])), ...(o.extra ? o.extra(r) : [])]))
    .on('pointerleave', () => T.hide());
  g.append('rect').attr('x', 0).attr('width', W).attr('height', y.bandwidth()).style('fill', 'transparent');
  g.append('text').attr('class', 'sp-lbl').attr('x', m.l - 8).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r[o.key]);
  o.series.forEach((s) => {
    g.append('rect').attr('x', m.l).attr('y', ys(s.f)).attr('height', ys.bandwidth()).attr('rx', 2)
      .attr('width', (r) => Math.max(0, x(+r[s.f]) - m.l)).style('fill', s.color);
    g.append('text').attr('class', 'sp-val').attr('x', (r) => x(+r[s.f]) + 4).attr('y', ys(s.f) + ys.bandwidth() / 2).attr('dy', '0.35em').text((r) => o.fmt(+r[s.f]));
  });
}
function lineChart(el, rows, o) {
  el.replaceChildren();
  if (!rows.length) return empty(el, 'No payments match the current filters.');
  const W = el.clientWidth || 600, H = o.h || 260;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria);
  const max = d3.max(rows, (r) => d3.max(o.series, (s) => +r[s.f])) || 1;
  const y = d3.scaleLinear().domain([0, max * 1.12]).nice().range([H - 28, 14]);
  const ticks = y.ticks(4);
  const lw = d3.max(ticks, (t) => textW(svg, F.short(t), 'sp-axis-t'));
  const m = {l: lw + 12, r: 26};
  const x = d3.scalePoint().domain(rows.map((r) => r.Month)).range([m.l + 18, W - m.r]).padding(0);
  svg.append('g').selectAll('line').data(ticks).join('line').attr('x1', m.l).attr('x2', W - m.r + 10).attr('y1', y).attr('y2', y).style('stroke', 'var(--cds-chart-grid)');
  svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'sp-axis-t').attr('x', m.l - 6).attr('y', y).attr('dy', '0.32em').attr('text-anchor', 'end').text(F.short);
  const every = Math.max(1, Math.ceil(rows.length / Math.max(1, Math.floor((W - m.l) / 64))));
  svg.append('g').selectAll('text').data(rows.filter((r, i) => i % every === 0)).join('text').attr('class', 'sp-axis-t').attr('x', (r) => x(r.Month)).attr('y', H - 8).attr('text-anchor', 'middle').text((r) => d3.utcFormat('%b %y')(new Date(r.Month + '-01T00:00:00Z')));
  const T = tip(el), sel = P().month;
  o.series.forEach((s) => {
    svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.Month)).y((r) => y(+r[s.f]))).style('fill', 'none').style('stroke', s.color).style('stroke-width', 2.5).style('stroke-dasharray', s.dash || null);
  });
  svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'sp-val').attr('x', (r) => x(r.Month)).attr('y', (r) => y(+r[o.series[0].f]) - 10).attr('text-anchor', 'middle').text((r) => F.short(+r[o.series[0].f]));
  o.series.forEach((s) => {
    svg.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (r) => x(r.Month)).attr('cy', (r) => y(+r[s.f])).attr('r', (r) => r.Month === sel ? 7 : 4.5)
      .style('fill', s.color).style('stroke', 'var(--color-panel)').style('stroke-width', 1.5).style('cursor', 'pointer')
      .on('pointermove', (e, r) => T.show(e, [F.month(r.Month), ...o.series.map((q) => q.name + ': ' + F.full(+r[q.f])), 'Bank transfers: ' + r.Transactions, 'Click to filter by this month']))
      .on('pointerleave', () => T.hide()).on('click', (e, r) => toggle('month', r.Month));
  });
}

// ---------- values, gauges, filters
dash.draw('kv', (el) => {
  const s = dash.data(el.dataset.source);
  if (s.status !== 'ok') { el.textContent = 'â€”€'; return; }
  let row;
  if (el.dataset.where) { const [k, v] = el.dataset.where.split('='); row = s.data.find((r) => String(r[k]) === v); }
  else row = s.data[+(el.dataset.row || 0)];
  el.textContent = row ? fmt(row[el.dataset.field], el.dataset.fmt) : 'â€”€';
});
dash.draw('gauge', (el) => {
  if (!gate(el, [el.dataset.source])) return;
  const row = dash.data(el.dataset.source).data[0] || {};
  const v = Math.max(0, Math.min(100, +row[el.dataset.field] || 0));
  el.replaceChildren();
  const W = Math.max(140, Math.min(el.clientWidth || 200, 220)), r = W / 2 - 8, H = r + 18;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', (el.getAttribute('aria-label') || 'Gauge') + ': ' + F.pct(v));
  const g = svg.append('g').attr('transform', `translate(${W / 2},${r + 6})`);
  const arc = d3.arc().innerRadius(r * 0.72).outerRadius(r).startAngle(-Math.PI / 2).cornerRadius(3);
  g.append('path').attr('d', arc({endAngle: Math.PI / 2})).style('fill', 'var(--cds-chart-grid)');
  g.append('path').attr('d', arc({endAngle: -Math.PI / 2 + Math.PI * v / 100})).style('fill', v >= 90 ? 'var(--sp-green)' : v >= 50 ? 'var(--sp-teal)' : 'var(--sp-amber)');
  g.append('text').attr('text-anchor', 'middle').attr('dy', '-0.15em').attr('class', 'sp-gauge-val').text(F.pct(v));
});
dash.draw('f-district', (sel) => {
  const g = dash.data('districts');
  sel.replaceChildren(new Option('All districts', ''), ...g.data.map((r) => new Option(r.District, r.District)));
  sel.value = P().district || '';
});
dash.draw('f-vendor', (sel) => {
  const vs = [...new Set(dash.data('bank').data.map((r) => r.Vendor))].sort();
  sel.replaceChildren(new Option('All vendors', ''), ...vs.map((v) => new Option(v, v)));
  sel.value = P().vendor || '';
});
dash.draw('f-month', (sel) => {
  const ms = [...new Set(dash.data('bank').data.map((r) => r.Month))].sort();
  sel.replaceChildren(new Option('All months', ''), ...ms.map((m) => new Option(F.month(m), m)));
  sel.value = P().month || '';
});
const PARAM_LABEL = {district: 'District', vendor: 'Vendor', month: 'Month', survey: 'Survey type', stage: 'Village stage', inst: 'Instalment status', risk: 'Risk', q: 'Village search', cell: 'Heat-map cell', village: 'Village', anom: 'Anomalies only'};
dash.draw('active', (el) => {
  const p = P();
  const on = Object.keys(PARAM_LABEL).filter((k) => p[k]);
  el.replaceChildren();
  if (!on.length) { const s = document.createElement('span'); s.className = 'sp-note'; s.textContent = 'No filters applied â€”€ showing the full portfolio. Click any bar, slice, bubble or cell to cross-filter.'; el.append(s); return; }
  on.forEach((k) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sp-chip-btn';
    let v = String(p[k]); if (k === 'month') v = F.month(v); if (k === 'cell') v = v.replace('|', ' â€”€™ '); if (k === 'anom') v = 'yes';
    b.textContent = PARAM_LABEL[k] + ': ' + v + '  Ã¢Å“â€¢'; b.setAttribute('aria-label', 'Clear ' + PARAM_LABEL[k]);
    b.addEventListener('click', () => dash.setParams({[k]: null}));
    el.append(b);
  });
  const all = document.createElement('button'); all.type = 'button'; all.className = 'sp-chip-btn sp-chip-clear'; all.textContent = 'Clear all';
  all.addEventListener('click', () => dash.resetParams()); el.append(all);
});

// ---------- executive + finance trend
dash.draw('trend', (el) => {
  if (!gate(el, ['by_month'])) return;
  lineChart(el, dash.data('by_month').data, {aria: 'Monthly amount released and credited to vendors', series: [{f: 'Released', name: 'Released to districts', color: 'var(--sp-blue2)'}, {f: 'VendorAmount', name: 'Credited to vendor', color: 'var(--sp-teal)', dash: '5 4'}]});
});
dash.draw('cumtrend', (el) => {
  if (!gate(el, ['by_month'])) return;
  lineChart(el, dash.data('by_month').data, {aria: 'Cumulative amount released', series: [{f: 'Cumulative', name: 'Cumulative released', color: 'var(--sp-green)'}, {f: 'Released', name: 'Released in month', color: 'var(--sp-blue2)', dash: '5 4'}]});
});

// ---------- topography
dash.draw('donut', (el) => {
  if (!gate(el, ['stage_dist'])) return;
  const rows = dash.data('stage_dist').data; el.replaceChildren();
  const tot = d3.sum(rows, (r) => +r.Villages);
  if (!tot) return empty(el, 'No villages match the current filters.');
  const W = el.clientWidth || 300, S = Math.min(W, 250), R = S / 2;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', S).attr('role', 'img').attr('aria-label', 'Villages by overall payment stage');
  const g = svg.append('g').attr('transform', `translate(${W / 2},${R})`);
  const arc = d3.arc().innerRadius(R * 0.6).outerRadius(R - 4).padAngle(0.012);
  const T = tip(el), sel = P().stage;
  g.selectAll('path').data(d3.pie().sort(null).value((r) => +r.Villages)(rows)).join('path').attr('d', arc)
    .style('fill', (d) => SP.COLORS[d.data.Stage]).style('opacity', (d) => sel && d.data.Stage !== sel ? 0.3 : 1).style('cursor', 'pointer')
    .on('pointermove', (e, d) => T.show(e, [d.data.Stage, F.int(d.data.Villages) + ' villages', F.pct(d.data.Share) + ' of filtered villages', 'Click to filter'])).on('pointerleave', () => T.hide())
    .on('click', (e, d) => toggle('stage', d.data.Stage));
  g.append('text').attr('text-anchor', 'middle').attr('class', 'sp-gauge-val').attr('dy', '0.1em').text(F.int(tot));
  g.append('text').attr('text-anchor', 'middle').attr('class', 'sp-axis-t').attr('dy', '1.7em').text('villages');
});
dash.draw('funnel', (el) => {
  if (!gate(el, ['inst_funnel'])) return;
  const rows = dash.data('inst_funnel').data; el.replaceChildren();
  const W = el.clientWidth || 500, bh = 40, gap = 8, H = rows.length * (bh + gap);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Instalments at each workflow stage');
  const max = d3.max(rows, (r) => r.Instalments) || 1;
  const x = d3.scaleLinear().domain([0, max]).range([0, W * 0.62]);
  const T = tip(el), sel = P().inst;
  const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * (bh + gap)})`).style('cursor', 'pointer')
    .style('opacity', (r) => sel && r.Stage !== sel ? 0.35 : 1)
    .on('pointermove', (e, r) => T.show(e, [r.Stage, '1st instalment: ' + F.int(r.First), '2nd instalment: ' + F.int(r.Second), F.pct(r.Share) + ' of all instalments', 'Click to filter villages'])).on('pointerleave', () => T.hide())
    .on('click', (e, r) => toggle('inst', r.Stage));
  g.append('rect').attr('x', (r) => (W * 0.62 - Math.max(4, x(r.Instalments))) / 2).attr('width', (r) => Math.max(4, x(r.Instalments))).attr('height', bh).attr('rx', 4).style('fill', (r) => SP.COLORS[r.Stage]);
  g.append('text').attr('x', W * 0.62 + 10).attr('y', bh / 2 - 6).attr('dy', '0.35em').attr('class', 'sp-lbl').style('font-weight', 600).text((r) => r.Stage);
  g.append('text').attr('x', W * 0.62 + 10).attr('y', bh / 2 + 9).attr('dy', '0.35em').attr('class', 'sp-val').text((r) => F.int(r.Instalments) + ' (' + F.pct(r.Share) + ')');
});
function filteredTopo() { const p = P(); return SP.topoF(dash.data('topo').data, p, SP.droneF(dash.data('drone').data, p)); }
dash.draw('matrix', (tb) => {
  tb.replaceChildren();
  const p = P(), rows = filteredTopo();
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.className = 'click' + (p.village === r.VillageID ? ' is-sel' : '');
    tr.append(td(r.VillageID), td(r.Village), td(r.District), td(chip(r.Inst1, stageCls(r.Inst1))), td(chip(r.Inst2, stageCls(r.Inst2))), td(chip(r.Risk, riskCls(r.Risk))));
    tr.addEventListener('click', () => toggle('village', r.VillageID));
    tb.append(tr);
  });
  if (!rows.length) noRows(tb, 6, 'No villages match the current filters.');
});
dash.draw('matrixcount', (el) => { el.textContent = F.int(filteredTopo().length); });
dash.draw('vdetail', (el) => {
  el.replaceChildren();
  const id = P().village;
  const r = dash.data('topo').data.find((x) => x.VillageID === id);
  if (!r) { empty(el, 'Click a village in the matrix (or the priority list) to drill through to its record.'); return; }
  const h = document.createElement('h3'); h.textContent = r.Village; el.append(h);
  const dl = document.createElement('dl');
  const drone = dash.data('drone').data.find((d) => d.LinkedTopoVillage === r.VillageID);
  const items = [['Village ID', r.VillageID], ['District', r.District], ['Topography survey', r.TopoStatus], ['1st instalment', chip(r.Inst1, stageCls(r.Inst1))], ['2nd instalment', chip(r.Inst2, stageCls(r.Inst2))], ['Risk class', chip(r.Risk, riskCls(r.Risk))], ['Recommended action', r.Action], ['Drone survey', drone ? drone.District + ' â€”€ ' + F.full(drone.Amount) + ' (' + drone.DroneID + ')' : 'None recorded']];
  if (r.Note) items.push(['Note in source', r.Note]);
  items.forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); if (v instanceof Node) dd.append(v); else dd.textContent = v; dl.append(dt, dd); });
  el.append(dl);
  empty(el, 'Bank transfers are recorded per district batch without a village ID, so individual payment records cannot be linked to this village yet.');
});

// ---------- finance
dash.draw('distbars', (el) => {
  if (!gate(el, ['by_district'])) return;
  const rows = [...dash.data('by_district').data].sort((a, b) => b.Released - a.Released);
  hbars(el, rows, {key: 'District', aria: 'Amount released and credited to vendor by district', sel: P().district, fmt: F.short, fmtFull: F.full,
    series: [{f: 'Released', name: 'Released', color: 'var(--sp-blue2)'}, {f: 'VendorAmount', name: 'Credited to vendor', color: 'var(--sp-teal)'}],
    extra: (r) => ['Unreconciled gap: ' + F.full(r.Difference) + ' (' + F.pct(r.VariancePct) + ')', 'Transfers: ' + r.Transactions, 'Click to filter'],
    onClick: (r) => toggle('district', r.District)});
});
dash.draw('treemap', (el) => {
  if (!gate(el, ['vendor_tree'])) return;
  const rows = dash.data('vendor_tree').data.filter((r) => +r.Released > 0); el.replaceChildren();
  if (!rows.length) return empty(el, 'No payments match the current filters.');
  const W = el.clientWidth || 500, H = 300;
  const root = d3.hierarchy({children: d3.groups(rows, (r) => r.Vendor).map(([v, rs]) => ({name: v, children: rs.map((r) => ({name: r.District, vendor: v, value: +r.Released, n: r.Transactions}))}))})
    .sum((d) => d.value || 0).sort((a, b) => b.value - a.value);
  d3.treemap().size([W, H]).paddingTop(22).paddingInner(2).paddingOuter(3).round(true)(root);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Treemap of payments by vendor and district');
  const vc = (v) => /bani/i.test(v) ? 'var(--sp-blue)' : 'var(--sp-teal)';
  const T = tip(el), sel = P().vendor;
  const vs = svg.selectAll('g.v').data(root.children).join('g').attr('class', 'v').style('opacity', (d) => sel && d.data.name !== sel ? 0.35 : 1).style('cursor', 'pointer').on('click', (e, d) => toggle('vendor', d.data.name));
  vs.append('rect').attr('x', (d) => d.x0).attr('y', (d) => d.y0).attr('width', (d) => d.x1 - d.x0).attr('height', (d) => d.y1 - d.y0).attr('rx', 4).style('fill', 'var(--color-bg)').style('stroke', (d) => vc(d.data.name));
  vs.append('text').attr('class', 'sp-tm-h').attr('x', (d) => d.x0 + 6).attr('y', (d) => d.y0 + 15).text((d) => clip(d.data.name + ' Â·Â· ' + F.pkr(d.value), d.x1 - d.x0 - 10));
  const lf = vs.selectAll('g.l').data((d) => d.leaves()).join('g').attr('class', 'l')
    .on('pointermove', (e, d) => T.show(e, [d.data.name + ' â€”€ ' + d.data.vendor, F.full(d.value), d.data.n + ' transfers', 'Click to filter by vendor'])).on('pointerleave', () => T.hide());
  lf.append('rect').attr('x', (d) => d.x0).attr('y', (d) => d.y0).attr('width', (d) => Math.max(0, d.x1 - d.x0)).attr('height', (d) => Math.max(0, d.y1 - d.y0)).attr('rx', 3).style('fill', (d) => vc(d.data.vendor)).style('opacity', 0.88);
  lf.append('text').attr('class', 'sp-tm-l').attr('x', (d) => d.x0 + 5).attr('y', (d) => d.y0 + 14).text((d) => (d.x1 - d.x0 > 46 && d.y1 - d.y0 > 18) ? clip(d.data.name, d.x1 - d.x0 - 8) : '');
  lf.append('text').attr('class', 'sp-tm-l').attr('x', (d) => d.x0 + 5).attr('y', (d) => d.y0 + 28).text((d) => (d.x1 - d.x0 > 46 && d.y1 - d.y0 > 34) ? F.short(d.value) : '');
});
function filteredPayments() {
  const p = P(); let rows = SP.bankF(dash.data('bank').data, p);
  if (p.anom) rows = rows.filter((r) => +r.Difference > 0);
  return [...rows].sort((a, b) => (+b.Difference - +a.Difference) || String(b.PaymentDate).localeCompare(String(a.PaymentDate)));
}
dash.draw('paytable', (tb) => {
  tb.replaceChildren();
  const rows = filteredPayments();
  rows.forEach((r) => {
    const tr = document.createElement('tr');
    if (+r.Difference > 0) tr.className = 'anom' + (+r.VariancePct >= 5 ? ' hi' : '');
    tr.append(td(r.PaymentID), td(F.date(r.PaymentDate)), td(r.District), td(r.Vendor), td(F.int(r.DistrictAmount), 'n'), td(F.int(r.VendorAmount), 'n'), td(F.int(r.Difference), 'n'), td(F.pct(r.VariancePct), 'n'), td(String(r.TransactionID)), td(r.Anomaly + (r.TIDQuality !== 'Valid' ? ' Â·Â· ID malformed' : '')));
    tb.append(tr);
  });
  if (!rows.length) noRows(tb, 10, 'No payment records match the current filters.');
});

// ---------- geographic
const SINDH = [[69.62,28.55],[69.3,28.45],[68.9,28.3],[68.4,28.25],[67.9,28.32],[67.45,27.85],[67.25,27.05],[67.5,26.25],[67.3,25.55],[66.95,25.25],[66.7,25.0],[67.15,24.8],[67.45,24.1],[68.3,23.65],[68.75,23.7],[69.6,24.25],[70.6,24.3],[71.1,24.65],[70.95,25.7],[70.55,26.6],[70.25,27.35],[70.05,28.0],[69.62,28.55]];
dash.draw('map', (el) => {
  if (!gate(el, ['by_district'])) return;
  const rows = dash.data('by_district').data.filter((r) => r.Lat != null && r.Lon != null); el.replaceChildren();
  const W = el.clientWidth || 500, H = Math.max(340, Math.min(540, W * 1.05));
  const outline = {type: 'LineString', coordinates: SINDH};
  const proj = d3.geoMercator().fitExtent([[30, 20], [W - 30, H - 20]], outline);
  const path = d3.geoPath(proj);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Map of Sindh with bubbles sized by amount released per district');
  svg.append('path').attr('d', path(outline)).style('fill', 'color-mix(in srgb, var(--sp-teal) 9%, transparent)').style('stroke', 'var(--sp-teal)').style('stroke-width', 1.2).style('stroke-dasharray', '3 2');
  const k = proj([67.01, 24.86]);
  svg.append('circle').attr('cx', k[0]).attr('cy', k[1]).attr('r', 3).style('fill', 'var(--cds-chart-muted)');
  svg.append('text').attr('x', k[0] - 6).attr('y', k[1] + 4).attr('text-anchor', 'end').attr('class', 'sp-axis-t').text('Karachi (ref.)');
  const max = d3.max(rows, (r) => r.Released) || 1;
  const rad = d3.scaleSqrt().domain([0, max]).range([0, Math.max(12, Math.min(26, W / 18))]);
  const SIDE = {Kashmore: 1, Ghotki: 1, Sukkur: -1, Hyderabad: -1, Thatta: -1, Umerkot: 1};
  const T = tip(el), sel = P().district;
  const g = svg.selectAll('g.b').data([...rows].sort((a, b) => b.Released - a.Released)).join('g').attr('class', 'b').attr('transform', (r) => { const q = proj([r.Lon, r.Lat]); return `translate(${q[0]},${q[1]})`; })
    .style('cursor', 'pointer').style('opacity', (r) => sel && r.District !== sel ? 0.35 : 1)
    .on('pointermove', (e, r) => T.show(e, [r.District + ' (' + r.Division + ')', 'Released to district: ' + F.full(r.Released), 'Credited to vendor: ' + F.full(r.VendorAmount), 'Unreconciled gap: ' + F.full(r.Difference), 'Bank transfers: ' + r.Transactions, r.Villages != null ? 'Topography villages: ' + r.Villages + ' (' + r.VillagesAtFinance + ' at Finance)' : '', 'Drone-surveyed villages: ' + r.DroneVillages, 'Last transfer: ' + F.date(r.LastPayment), 'Performance rank: #' + r.Rank, 'Click to filter']))
    .on('pointerleave', () => T.hide()).on('click', (e, r) => toggle('district', r.District));
  g.append('circle').attr('r', (r) => Math.max(4, rad(r.Released))).style('fill', 'var(--sp-blue2)').style('fill-opacity', 0.45).style('stroke', (r) => r.Difference > 0 ? 'var(--sp-amber)' : 'var(--sp-blue)').style('stroke-width', (r) => r.Difference > 0 ? 3 : 1.5);
  const lx = (r) => (SIDE[r.District] || 1) * (Math.max(4, rad(r.Released)) + 6), anc = (r) => (SIDE[r.District] || 1) > 0 ? 'start' : 'end';
  g.append('text').attr('class', 'sp-lbl').attr('x', lx).attr('y', -3).attr('text-anchor', anc).style('font-weight', 600).style('paint-order', 'stroke').style('stroke', 'var(--color-panel)').style('stroke-width', 3).text((r) => r.District);
  g.append('text').attr('class', 'sp-val').attr('x', lx).attr('y', 11).attr('text-anchor', anc).style('paint-order', 'stroke').style('stroke', 'var(--color-panel)').style('stroke-width', 3).text((r) => 'PKR ' + (r.Released ? F.short(r.Released) : '0'));
});
dash.draw('geotable', (tb) => {
  tb.replaceChildren();
  const sel = P().district;
  dash.data('by_district').data.forEach((r) => {
    const tr = document.createElement('tr'); tr.className = 'click' + (sel === r.District ? ' is-sel' : '');
    tr.append(td('#' + r.Rank), td(r.District), td(r.Division), td(r.Villages == null ? 'â€”€' : F.int(r.Villages), 'n'), td(r.InstCompletion == null ? 'â€”€' : F.pct(r.InstCompletion), 'n'), td(F.int(r.Released), 'n'), td(F.int(r.Transactions), 'n'), td(F.int(r.DroneVillages), 'n'), td(F.pct(r.Efficiency), 'n'), td(d3.format('.1f')(r.Score), 'n'));
    tr.addEventListener('click', () => toggle('district', r.District));
    tb.append(tr);
  });
});

// ---------- drone
dash.draw('dronebars', (el) => {
  if (!gate(el, ['by_district'])) return;
  const rows = dash.data('by_district').data.filter((r) => r.DronePayment > 0).sort((a, b) => b.DronePayment - a.DronePayment);
  hbars(el, rows, {key: 'District', aria: 'Drone survey payments by district', sel: P().district, fmt: F.short, fmtFull: F.full,
    series: [{f: 'DronePayment', name: 'Drone payment', color: 'var(--sp-teal)'}], extra: (r) => ['Drone villages: ' + r.DroneVillages, 'Click to filter'], onClick: (r) => toggle('district', r.District)});
});
dash.draw('dronetable', (tb) => {
  tb.replaceChildren();
  const rows = SP.droneF(dash.data('drone').data, P());
  const topo = dash.data('topo').data;
  rows.forEach((r) => {
    const v = topo.find((x) => x.VillageID === r.LinkedTopoVillage);
    const tr = document.createElement('tr');
    tr.append(td(r.DroneID), td(r.District), td(r.Village), td(F.int(r.Amount), 'n'), td(r.LinkedTopoVillage || 'No match'), td(v ? chip(v.Inst1, stageCls(v.Inst1)) : 'â€”€'), td(v ? chip(v.Inst2, stageCls(v.Inst2)) : 'â€”€'));
    if (v) { tr.className = 'click'; tr.addEventListener('click', () => { dash.setParams({village: v.VillageID}); openTab('topography'); }); }
    tb.append(tr);
  });
  if (!rows.length) noRows(tb, 7, 'No drone surveys match the current filters.');
});

// ---------- risk
dash.draw('heatmap', (el) => {
  if (!gate(el, ['heat'])) return;
  const rows = dash.data('heat').data; el.replaceChildren();
  const W = el.clientWidth || 500;
  const short = {'Pending at District': 'Pending', 'Submitted to Vendor': 'At vendor', 'In Process': 'In process', 'Processed to Finance': 'At Finance'};
  const svg = d3.select(el).append('svg').attr('width', W).attr('role', 'img').attr('aria-label', 'Heat map of villages by first and second instalment stage');
  const lw = d3.max(SP.STAGES, (s) => textW(svg, short[s])) + 14;
  const cw = Math.max(40, (W - lw - 8) / 4), ch = 52, y0 = 34;
  svg.attr('height', y0 + ch * 4 + 6);
  const max = d3.max(rows, (r) => r.Villages) || 1, sel = P().cell, T = tip(el);
  svg.selectAll('text.c').data(SP.STAGES).join('text').attr('class', 'sp-axis-t').attr('x', (s, j) => lw + j * cw + cw / 2).attr('y', y0 - 10).attr('text-anchor', 'middle').text((s) => short[s]);
  svg.selectAll('text.r').data(SP.STAGES).join('text').attr('class', 'sp-axis-t').attr('x', lw - 8).attr('y', (s, i) => y0 + i * ch + ch / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((s) => short[s]);
  const g = svg.selectAll('g.h').data(rows).join('g').attr('class', 'h').attr('transform', (r) => `translate(${lw + r.J * cw},${y0 + r.I * ch})`).style('cursor', (r) => r.Villages ? 'pointer' : null)
    .on('pointermove', (e, r) => T.show(e, ['1st: ' + r.Inst1, '2nd: ' + r.Inst2, F.int(r.Villages) + ' villages', r.Villages ? 'Click to list these villages' : ''])).on('pointerleave', () => T.hide())
    .on('click', (e, r) => { if (r.Villages) toggle('cell', r.Cell); });
  g.append('rect').attr('width', cw - 3).attr('height', ch - 3).attr('rx', 4)
    .style('fill', (r) => r.Villages ? SP.COLORS[SP.STAGES[Math.min(r.I, r.J)]] : 'var(--cds-chart-grid)')
    .style('fill-opacity', (r) => r.Villages ? 0.25 + 0.75 * Math.sqrt(r.Villages / max) : 0.4)
    .style('stroke', (r) => sel === r.Cell ? 'var(--color-fg)' : 'none').style('stroke-width', 2);
  g.append('text').attr('x', (cw - 3) / 2).attr('y', (ch - 3) / 2).attr('dy', '0.35em').attr('text-anchor', 'middle').style('font-weight', 600).style('font-variant-numeric', 'tabular-nums').text((r) => r.Villages || '');
});
dash.draw('bottleneck', (el) => {
  if (!gate(el, ['inst_funnel'])) return;
  hbars(el, dash.data('inst_funnel').data, {key: 'Stage', aria: 'Instalments at each stage, first and second', fmt: F.int, fmtFull: F.int,
    series: [{f: 'First', name: '1st instalment', color: 'var(--sp-blue2)'}, {f: 'Second', name: '2nd instalment', color: 'var(--sp-teal)'}],
    extra: (r) => [F.pct(r.Share) + ' of all instalments'], sel: P().inst, onClick: (r) => toggle('inst', r.Stage)});
});
dash.draw('distrisk', (tb) => {
  tb.replaceChildren();
  const rows = [...dash.data('by_district').data].sort((a, b) => (b.VillagesPending || 0) - (a.VillagesPending || 0) || b.Difference - a.Difference);
  const mx = {p: d3.max(rows, (r) => r.VillagesPending || 0) || 1, d: d3.max(rows, (r) => r.Difference) || 1, v: d3.max(rows, (r) => r.VariancePct) || 1, s: d3.max(rows, (r) => r.DaysSinceLast ?? 0) || 1, a: d3.max(rows, (r) => r.AnomalousTransfers) || 1};
  const heat = (v, text, m) => { const c = td(text, 'n hc'); const a = Math.round(Math.min(1, (v || 0) / m) * 60); c.style.background = `color-mix(in srgb, var(--sp-red) ${a}%, transparent)`; return c; };
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.className = 'click' + (P().district === r.District ? ' is-sel' : '');
    tr.append(td(r.District), heat(r.VillagesPending, r.VillagesPending == null ? 'â€”€' : F.int(r.VillagesPending), mx.p), heat(r.Difference, F.int(r.Difference), mx.d), heat(r.VariancePct, F.pct(r.VariancePct), mx.v), heat(r.AnomalousTransfers, F.int(r.AnomalousTransfers), mx.a), heat(r.DaysSinceLast, r.DaysSinceLast == null ? 'â€”€' : F.int(r.DaysSinceLast), mx.s), td(F.date(r.LastPayment)), td('#' + r.Rank, 'n'));
    tr.addEventListener('click', () => toggle('district', r.District));
    tb.append(tr);
  });
});
function priorityRows() {
  return filteredTopo().filter((r) => ['Critical', 'High', 'Data check'].includes(r.Risk)).sort((a, b) => SP.RISK_ORDER[a.Risk] - SP.RISK_ORDER[b.Risk] || a.SNo - b.SNo);
}
dash.draw('priority', (tb) => {
  tb.replaceChildren();
  const p = P(), rows = priorityRows();
  rows.forEach((r, i) => {
    const tr = document.createElement('tr'); tr.className = 'click' + (p.village === r.VillageID ? ' is-sel' : '');
    tr.append(td(String(i + 1), 'n'), td(chip(r.Risk, riskCls(r.Risk))), td(r.VillageID), td(r.Village), td(r.District), td(chip(r.Inst1, stageCls(r.Inst1))), td(chip(r.Inst2, stageCls(r.Inst2))), td(r.Action));
    tr.addEventListener('click', () => { dash.setParams({village: r.VillageID}); openTab('topography'); });
    tb.append(tr);
  });
  if (!rows.length) noRows(tb, 8, 'No priority villages under the current filters.');
});

// ---------- CSV export
function downloadCsv(name, rows, cols) {
  const esc = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = ''' + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['Ã¯Â»Â¿' + csv], {type: 'text/csv;charset=utf-8'}));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const EXPORTS = {
  priority: () => downloadCsv('sphf_priority_actions.csv', priorityRows(), ['Risk', 'VillageID', 'Village', 'District', 'Inst1', 'Inst2', 'Action']),
  payments: () => downloadCsv('sphf_payment_records.csv', filteredPayments(), ['PaymentID', 'PaymentDate', 'District', 'Vendor', 'DistrictAmount', 'VendorAmount', 'Difference', 'VariancePct', 'TransactionID', 'TIDQuality', 'Anomaly']),
  villages: () => downloadCsv('sphf_village_status.csv', filteredTopo(), ['VillageID', 'Village', 'District', 'TopoStatus', 'Inst1', 'Inst2', 'Risk', 'Action']),
};
document.querySelectorAll('[data-csv]').forEach((b) => b.addEventListener('click', () => EXPORTS[b.dataset.csv] && EXPORTS[b.dataset.csv]()));

// ---------- page behaviour: tabs, filters
function openTab(id) {
  const secs = document.querySelectorAll('.sp-section');
  if (![...secs].some((s) => s.id === id)) id = 'executive';
  secs.forEach((s) => { s.hidden = s.id !== id; });
  document.querySelectorAll('.sp-tab').forEach((b) => { const on = b.dataset.tab === id; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  dash.setLink(id);
}
document.querySelectorAll('.sp-tab').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));
openTab((location.hash || '#executive').slice(1));
let qTimer = null;
document.querySelectorAll('.sp-filterbar').forEach((bar) => {
  bar.addEventListener('change', (e) => { const el = e.target; if (!el.dataset || !el.dataset.param || el.type === 'search') return; dash.setParams({[el.dataset.param]: el.value || null}); });
  bar.addEventListener('input', (e) => { const el = e.target; if (el.type !== 'search') return; clearTimeout(qTimer); qTimer = setTimeout(() => dash.setParams({q: el.value.trim() || null}), 300); });
});
document.querySelectorAll('input[data-param="anom"]').forEach((el) => el.addEventListener('change', () => dash.setParams({anom: el.checked ? 'yes' : null})));
dash.onData(() => {
  const p = P();
  document.querySelectorAll('[data-param]').forEach((el) => {
    if (el.hasAttribute('data-draw')) return;
    if (el.type === 'checkbox') { el.checked = !!p[el.dataset.param]; return; }
    if (el === document.activeElement && el.type === 'search') return;
    el.value = p[el.dataset.param] || '';
  });
});
let printTab = null;
window.addEventListener('beforeprint', () => { if (printTab) return; const open = [...document.querySelectorAll('.sp-section')].find((s) => !s.hidden); printTab = open ? open.id : 'executive'; document.querySelectorAll('.sp-section').forEach((s) => { s.hidden = false; }); });
window.addEventListener('afterprint', () => { if (printTab) { openTab(printTab); printTab = null; } });
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (document.getElementById(id) && document.getElementById(id).classList.contains('sp-section')) { openTab(id); window.scrollTo({top: 0}); } });

dash.draw('warnings', (ul) => {
  ul.replaceChildren();
  const w = dash.data('warnings').data;
  if (!w.length) { const li = document.createElement('li'); li.textContent = 'No problems found when reading the workbook.'; ul.append(li); return; }
  w.slice(0, 50).forEach((x) => { const li = document.createElement('li'); li.textContent = x.Warning; ul.append(li); });
  if (w.length > 50) { const li = document.createElement('li'); li.textContent = 'â€”¦ and ' + (w.length - 50) + ' more.'; ul.append(li); }
});

// village progress by district (needs a District column in the Topography sheet)
dash.draw('distprogress', (el) => {
  if (!gate(el, ['by_district'])) return;
  el.replaceChildren();
  if (!SP.hasDistrict) return empty(el, 'Add a District column to the Topography sheet to see village progress by district.');
  const rows = dash.data('by_district').data.filter((r) => r.Villages).sort((a, b) => b.InstCompletion - a.InstCompletion);
  if (!rows.length) return empty(el, 'No villages match the current filters.');
  const keys = [['VillagesPending', SP.STAGES[0]], ['AtVendor', SP.STAGES[1]], ['InProcess', SP.STAGES[2]], ['VillagesAtFinance', SP.STAGES[3]]];
  const W = el.clientWidth || 600, bh = 26, gap = 10;
  const svg = d3.select(el).append('svg').attr('width', W).attr('role', 'img').attr('aria-label', 'Villages by payment stage in each district');
  const lw = d3.max(rows, (r) => textW(svg, r.District)) + 12, rw = 96;
  const H = rows.length * (bh + gap) + 4; svg.attr('height', H);
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.Villages)]).range([lw, W - rw]);
  const T = tip(el), sel = P().district;
  const g = svg.selectAll('g.d').data(rows).join('g').attr('class', 'd').attr('transform', (r, i) => `translate(0,${i * (bh + gap)})`).style('cursor', 'pointer')
    .style('opacity', (r) => sel && r.District !== sel ? 0.35 : 1)
    .on('pointermove', (e, r) => T.show(e, [r.District + ' â€”€ ' + r.Villages + ' villages', ...keys.map(([k, n]) => n + ': ' + r[k]), 'Instalments at Finance: ' + F.pct(r.InstCompletion), 'Click to filter'])).on('pointerleave', () => T.hide())
    .on('click', (e, r) => toggle('district', r.District));
  g.append('text').attr('class', 'sp-lbl').attr('x', lw - 8).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r.District);
  g.each(function (r) {
    let x0 = lw; const gg = d3.select(this);
    keys.forEach(([k, n]) => { const w = x(r[k]) - x(0); if (w <= 0) return; gg.append('rect').attr('x', x0).attr('y', 0).attr('width', Math.max(0, w - 1)).attr('height', bh).style('fill', SP.COLORS[n]);
      if (w > 22) gg.append('text').attr('class', 'sp-tm-l').attr('x', x0 + w / 2).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'middle').style('fill', n === SP.STAGES[1] ? '#2b2100' : '#fff').text(r[k]);
      x0 += w; });
  });
  g.append('text').attr('class', 'sp-val').attr('x', (r) => x(r.Villages) + 6).attr('y', bh / 2).attr('dy', '0.35em').text((r) => F.pct(r.InstCompletion) + ' at Finance');
});
