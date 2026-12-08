// Filter logic and calculated measures (the web equivalent of the Power BI DAX measures)
const STAGES = ['Pending at District', 'Submitted to Vendor', 'In Process', 'Processed to Finance'];
window.SP = {
  STAGES,
  COLORS: {'Pending at District': 'var(--sp-red)', 'Submitted to Vendor': 'var(--sp-amber)', 'In Process': 'var(--sp-orange)', 'Processed to Finance': 'var(--sp-green)'},
  RISK_ORDER: {'Critical': 0, 'High': 1, 'Data check': 2, 'Medium': 3, 'Complete': 4},
  overall: (r) => STAGES[Math.min(+r.Inst1Stage, +r.Inst2Stage)],
  droneF: (rows, p) => p.survey === 'Topography' ? [] : rows.filter((r) => !p.district || r.District === p.district),
  bankF: (rows, p) => rows.filter((r) => (!p.district || r.District === p.district) && (!p.vendor || r.Vendor === p.vendor) && (!p.month || r.Month === p.month)),
  topoF: (rows, p, drone) => {
    let s = rows;
    if (p.district && SP.hasDistrict) s = s.filter((r) => r.District === p.district);
    if (p.survey === 'Drone') { const ids = new Set(drone.map((d) => d.LinkedTopoVillage).filter(Boolean)); s = s.filter((r) => ids.has(r.VillageID)); }
    if (p.q) { const q = String(p.q).toLowerCase(); s = s.filter((r) => String(r.Village).toLowerCase().includes(q)); }
    if (p.stage) s = s.filter((r) => SP.overall(r) === p.stage);
    if (p.inst) s = s.filter((r) => r.Inst1 === p.inst || r.Inst2 === p.inst);
    if (p.risk) s = s.filter((r) => r.Risk === p.risk);
    if (p.cell) { const [a, b] = String(p.cell).split('|'); s = s.filter((r) => r.Inst1 === a && r.Inst2 === b); }
    return s;
  },
};

dash.calc('kpi', {
  inputs: ['topo', 'bank', 'drone'],
  fn: (topo, bank, drone) => {
    const p = dash.params();
    const d = SP.droneF(drone, p), t = SP.topoF(topo, p, d), b = SP.bankF(bank, p);
    const cnt = (s) => t.filter((r) => SP.overall(r) === s).length;
    const released = d3.sum(b, (r) => +r.DistrictAmount), vend = d3.sum(b, (r) => +r.VendorAmount), diff = d3.sum(b, (r) => +r.Difference);
    const instDone = d3.sum(t, (r) => (+r.Inst1Stage > 0) + (+r.Inst2Stage > 0));
    const done = t.filter((r) => r.TopoStatus === 'Done').length;
    const districts = new Set([...b.map((r) => r.District), ...d.map((r) => r.District)]);
    return [{
      TotalVillages: t.length, TopoDone: done, TopoPct: t.length ? done / t.length * 100 : 0,
      VillagesPending: cnt(STAGES[0]), VillagesAtVendor: cnt(STAGES[1]), VillagesInProcess: cnt(STAGES[2]), VillagesProcessed: cnt(STAGES[3]),
      InstProcessed: instDone, InstTotal: t.length * 2, CompletionPct: t.length ? instDone / (t.length * 2) * 100 : 0,
      InstOutstanding: d3.sum(t, (r) => (+r.Inst1Stage === 0) + (+r.Inst2Stage === 0)),
      AwaitingInst2: t.filter((r) => +r.Inst2Stage < 3).length,
      ImmediateAction: t.filter((r) => r.Risk === 'Critical' || r.Risk === 'High').length,
      Critical: t.filter((r) => r.Risk === 'Critical').length,
      DataCheck: t.filter((r) => r.Risk === 'Data check').length,
      Released: released, VendorAmount: vend, Difference: diff, Transactions: b.length,
      EfficiencyPct: released ? vend / released * 100 : 0,
      AvgTransfer: b.length ? released / b.length : 0,
      AvgPerVillage: t.length ? released / t.length : 0,
      DroneVillages: d.length, DronePayment: d3.sum(d, (r) => +r.Amount), DroneAvg: d.length ? d3.mean(d, (r) => +r.Amount) : 0,
      DroneDistricts: new Set(d.map((r) => r.District)).size,
      DroneLinked: d.filter((r) => r.LinkedTopoVillage).length,
      Districts: districts.size,
    }];
  },
});

dash.calc('stage_dist', {
  inputs: ['topo', 'drone'],
  fn: (topo, drone) => {
    const p = {...dash.params(), stage: ''};
    const t = SP.topoF(topo, p, SP.droneF(drone, p));
    return STAGES.map((s, i) => { const n = t.filter((r) => SP.overall(r) === s).length; return {Stage: s, Order: i, Villages: n, Share: t.length ? n / t.length * 100 : 0}; });
  },
});

dash.calc('inst_funnel', {
  inputs: ['topo', 'drone'],
  fn: (topo, drone) => {
    const p = dash.params();
    const t = SP.topoF(topo, p, SP.droneF(drone, p));
    const tot = t.length * 2 || 1;
    return STAGES.map((s, i) => { const a = t.filter((r) => r.Inst1 === s).length, b = t.filter((r) => r.Inst2 === s).length; return {Stage: s, Order: i, First: a, Second: b, Instalments: a + b, Share: (a + b) / tot * 100}; });
  },
});

dash.calc('heat', {
  inputs: ['topo', 'drone'],
  fn: (topo, drone) => {
    const p = {...dash.params(), cell: ''};
    const t = SP.topoF(topo, p, SP.droneF(drone, p));
    const out = [];
    STAGES.forEach((a, i) => STAGES.forEach((b, j) => out.push({Cell: a + '|' + b, Inst1: a, Inst2: b, I: i, J: j, Villages: t.filter((r) => r.Inst1 === a && r.Inst2 === b).length})));
    return out;
  },
});

dash.calc('by_district', {
  inputs: ['bank', 'drone', 'districts', 'topo'],
  fn: (bank, drone, districts, topo) => {
    const p = {...dash.params(), district: ''};
    const b = SP.bankF(bank, p), d = SP.droneF(drone, p), t = SP.topoF(topo, p, d);
    const today = new Date();
    const rows = districts.map((g) => {
      const bb = b.filter((r) => r.District === g.District), dd = d.filter((r) => r.District === g.District);
      const rel = d3.sum(bb, (r) => +r.DistrictAmount), ven = d3.sum(bb, (r) => +r.VendorAmount), dif = d3.sum(bb, (r) => +r.Difference);
      const last = d3.max(bb, (r) => r.PaymentDate) || null;
      return {District: g.District, Division: g.Division, Lat: +g.Lat, Lon: +g.Lon, Released: rel, VendorAmount: ven, Difference: dif,
        VariancePct: rel ? dif / rel * 100 : 0, Efficiency: rel ? ven / rel * 100 : 0, Transactions: bb.length,
        AnomalousTransfers: bb.filter((r) => +r.Difference > 0).length,
        DroneVillages: dd.length, DronePayment: d3.sum(dd, (r) => +r.Amount), LastPayment: last,
        ...(SP.hasDistrict ? (() => {
          const v = t.filter((r) => r.District === g.District);
          const counts = { 'Pending at District': 0, 'Submitted to Vendor': 0, 'In Process': 0, 'Processed to Finance': 0 };
          let done = 0;
          v.forEach((r) => { counts[SP.overall(r)]++; done += (+r.Inst1Stage === 3) + (+r.Inst2Stage === 3); });
          return {
            Villages: v.length,
            VillagesAtFinance: counts['Processed to Finance'],
            VillagesPending: counts['Pending at District'],
            AtVendor: counts['Submitted to Vendor'],
            InProcess: counts['In Process'],
            InstCompletion: v.length ? done / (v.length * 2) * 100 : 0
          };
        })() : { Villages: null, VillagesAtFinance: null, VillagesPending: null, AtVendor: null, InProcess: null, InstCompletion: null }),
        DaysSinceLast: last ? Math.round((today - new Date(last + 'T00:00:00Z')) / 864e5) : null};
    });
    const mx = d3.max(rows, (r) => r.Released) || 1;
    rows.forEach((r) => { r.Score = r.Released ? Math.round((r.Efficiency * 0.6 + r.Released / mx * 100 * 0.4) * 10) / 10 : 0; });
    rows.sort((a, c) => c.Score - a.Score || c.Released - a.Released).forEach((r, i) => { r.Rank = i + 1; });
    return rows;
  },
});

dash.calc('by_month', {
  inputs: ['bank'],
  fn: (bank) => {
    const b = SP.bankF(bank, {...dash.params(), month: ''}).filter((r) => r.Month);
    if (!b.length) return [];
    const ms = b.map((r) => r.Month).sort();
    let [y, m] = ms[0].split('-').map(Number);
    const end = ms[ms.length - 1], out = [];
    for (let guard = 0; guard < 60; guard++) {
      const k = y + '-' + String(m).padStart(2, '0');
      const bb = b.filter((r) => r.Month === k);
      out.push({Month: k, Released: d3.sum(bb, (r) => +r.DistrictAmount), VendorAmount: d3.sum(bb, (r) => +r.VendorAmount), Difference: d3.sum(bb, (r) => +r.Difference), Transactions: bb.length});
      if (k >= end) break;
      m++; if (m > 12) { m = 1; y++; }
    }
    let c = 0; out.forEach((r) => { c += r.Released; r.Cumulative = c; });
    return out;
  },
});

dash.calc('vendor_tree', {
  inputs: ['bank'],
  fn: (bank) => {
    const b = SP.bankF(bank, {...dash.params(), vendor: ''});
    return d3.flatRollup(b, (v) => ({Released: d3.sum(v, (r) => +r.DistrictAmount), Transactions: v.length}), (r) => r.Vendor, (r) => r.District)
      .map(([Vendor, District, x]) => ({Vendor, District, Released: x.Released, Transactions: x.Transactions}));
  },
});

dash.calc('insights', {
  inputs: ['by_district', 'inst_funnel', 'kpi'],
  fn: (byDistrict, funnel, kpi) => {
    const act = byDistrict.filter((r) => r.Released > 0);
    const best = [...act].sort((a, b) => b.Score - a.Score)[0] || {};
    const dif = [...act].sort((a, b) => b.Difference - a.Difference)[0] || {};
    const stale = [...act].sort((a, b) => (b.DaysSinceLast ?? -1) - (a.DaysSinceLast ?? -1))[0] || {};
    const open = funnel.filter((r) => r.Stage !== 'Processed to Finance');
    const bn = [...open].sort((a, b) => b.Instalments - a.Instalments)[0] || {};
    const k = kpi[0] || {};
    return [{Best: best.District || 'â€”€', BestScore: best.Score || 0, BestReleased: best.Released || 0,
      TopDiffDistrict: dif.Difference > 0 ? dif.District : 'None', TopDiff: dif.Difference || 0,
      StaleDistrict: stale.District || 'â€”€', StaleDays: stale.DaysSinceLast ?? 0,
      Bottleneck: bn.Stage || 'â€”€', BottleneckShare: bn.Share || 0,
      Completed: k.VillagesProcessed || 0, NotCompleted: (k.TotalVillages || 0) - (k.VillagesProcessed || 0),
      Immediate: k.ImmediateAction || 0, DataCheck: k.DataCheck || 0, Completion: k.CompletionPct || 0,
      Fastest: SP.hasDistrict ? (([...byDistrict].filter((r) => r.Villages).sort((a, b) => b.InstCompletion - a.InstCompletion)[0]) || {}).District || 'â€”€' : 'â€”€',
      FastestPct: SP.hasDistrict ? (([...byDistrict].filter((r) => r.Villages).sort((a, b) => b.InstCompletion - a.InstCompletion)[0]) || {}).InstCompletion || 0 : 0,
      Slowest: SP.hasDistrict ? (([...byDistrict].filter((r) => r.Villages).sort((a, b) => a.InstCompletion - b.InstCompletion)[0]) || {}).District || 'â€”€' : 'â€”€',
      SlowestPct: SP.hasDistrict ? (([...byDistrict].filter((r) => r.Villages).sort((a, b) => a.InstCompletion - b.InstCompletion)[0]) || {}).InstCompletion || 0 : 0,
      MostPending: SP.hasDistrict ? (([...byDistrict].filter((r) => r.VillagesPending).sort((a, b) => b.VillagesPending - a.VillagesPending)[0]) || {}).District || 'None' : 'â€”€',
      MostPendingN: SP.hasDistrict ? (([...byDistrict].sort((a, b) => b.VillagesPending - a.VillagesPending)[0]) || {}).VillagesPending || 0 : 0}];
  },
});

dash.calc('dq', {
  inputs: ['topo', 'bank'],
  fn: (topo, bank) => {
    const srs = new Set(bank.map((r) => +r.Sr)); const miss = []; for (let i = Math.min(...srs); i <= Math.max(...srs); i++) if (!srs.has(i)) miss.push(i);
    return [{Warnings: dash.data('warnings').data.length, MalformedTID: bank.filter((r) => r.TIDQuality !== 'Valid').length, MissingSerials: miss.join(', ') || 'None',
      NoDistrict: topo.filter((r) => r.District === 'Not recorded').length, VarianceTransfers: bank.filter((r) => +r.Difference > 0).length}];
  },
});
