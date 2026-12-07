// Reads the Excel workbook in the browser and turns it into clean tables.
// Columns are found by their headings, so extra columns or a re-ordered sheet still work.
(function () {
  const CFG = window.SPHF_CONFIG;
  const STAGE = {'pending at district': 0, 'submitted to vendor': 1, 'in process': 2, 'processed to finance': 3};
  const STAGE_NAMES = ['Pending at District', 'Submitted to Vendor', 'In Process', 'Processed to Finance'];
  const ACTIONS = {
    'Critical': 'Both instalments still at district: escalate to District Coordinator',
    'High': 'Instalment stuck at district: clear documentation and submit to vendor',
    'Data check': '2nd instalment ahead of 1st: verify 1st instalment status',
    'Medium': 'Follow up with vendor / finance for processing',
    'Complete': 'No action',
  };
  const norm = (h) => String(h == null ? '' : h).toLowerCase().replace(/[^a-z0-9]/g, '');
  const str = (v) => (v == null ? '' : String(v)).trim();
  const num = (v) => { if (typeof v === 'number') return v; const n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? null : n; };
  const title = (s) => str(s).toLowerCase().replace(/(^|[\s\-(])([a-z])/g, (m, a, c) => a + c.toUpperCase());
  const pad = (n, w) => String(n).padStart(w, '0');

  function findCols(header, spec) {
    const H = header.map(norm), out = {};
    Object.keys(spec).forEach((k) => { out[k] = H.findIndex((h, i) => h && !Object.values(out).includes(i) && spec[k].some((p) => (p instanceof RegExp ? p.test(h) : h === p))); });
    return out;
  }
  function sheetRows(wb, name, warnings) {
    const key = Object.keys(wb.Sheets).find((s) => s.trim().toLowerCase() === name.toLowerCase());
    if (!key) { warnings.push(`Sheet "${name}" not found in the workbook.`); return {header: [], rows: []}; }
    const all = XLSX.utils.sheet_to_json(wb.Sheets[key], {header: 1, raw: true, defval: null, blankrows: false});
    const hi = all.findIndex((r) => r.filter((c) => c != null && String(c).trim() !== '').length >= 3);
    return {header: hi >= 0 ? all[hi] : [], rows: hi >= 0 ? all.slice(hi + 1) : []};
  }
  function toISO(v) {
    if (typeof v === 'number' && v > 20000) { const d = XLSX.SSF.parse_date_code(v); return d ? `${d.y}-${pad(d.m, 2)}-${pad(d.d, 2)}` : null; }
    const s = str(v); let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${pad(m[2], 2)}-${pad(m[3], 2)}`;
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/))) return `${m[3]}-${pad(m[2], 2)}-${pad(m[1], 2)}`; // dd/mm/yyyy
    return null;
  }
  function stage(v, warnings, where) {
    const s = str(v).toLowerCase().replace(/\s+/g, ' ');
    if (s in STAGE) return STAGE[s];
    if (s) warnings.push(`${where}: unrecognised status "${str(v)}" treated as Pending at District.`);
    else warnings.push(`${where}: empty status treated as Pending at District.`);
    return 0;
  }
  function district(v) {
    const s = str(v); if (!s) return '';
    const alias = CFG.districtAliases[s.toLowerCase()]; if (alias) return alias;
    const known = Object.keys(CFG.districts).find((d) => d.toLowerCase() === s.toLowerCase());
    return known || title(s);
  }
  function risk(a, b) {
    if (a === 3 && b === 3) return 'Complete';
    if (a === 0 && b === 0) return 'Critical';
    if (a === 0 || b === 0) return 'High';
    if (b === 3 && a < 3) return 'Data check';
    return 'Medium';
  }

  function parse(wb) {
    const W = [];
    // ---------- Topography
    const T = sheetRows(wb, CFG.sheets.topography, W);
    const tc = findCols(T.header, {sno: ['sno', 'sr', 'srno', 'serial', 's'], village: [/village/], topo: [/topostatus/, 'status', /survey/], inst1: [/^(first|1st)/], inst2: [/^(second|2nd)/], district: ['district', /districtname/], type: ['type']});
    if (tc.village < 0 || tc.inst1 < 0 || tc.inst2 < 0) W.push('Topography sheet: could not find the Village Name, First Installment or 2nd Installment column.');
    const topo = [];
    T.rows.forEach((r, i) => {
      const raw = str(r[tc.village]); if (!raw) return;
      const parts = raw.split(/\r?\n/);
      const sno = num(r[tc.sno]) ?? i + 1;
      const where = `Topography row ${i + 2} (${parts[0].trim()})`;
      const a = stage(r[tc.inst1], W, where + ', 1st instalment'), b = stage(r[tc.inst2], W, where + ', 2nd instalment');
      const rk = risk(a, b);
      topo.push({VillageID: 'TOPO-' + pad(Math.round(sno), 3), SNo: Math.round(sno), Village: parts[0].trim(),
        Note: parts.slice(1).join(' ').replace(/^[\s(]+|[\s)]+$/g, '') || null,
        District: tc.district >= 0 ? (district(r[tc.district]) || 'Not recorded') : 'Not recorded',
        SurveyType: tc.type >= 0 ? str(r[tc.type]) || 'Topography' : 'Topography',
        TopoStatus: tc.topo >= 0 ? title(r[tc.topo]) || 'Not recorded' : 'Not recorded',
        Inst1: STAGE_NAMES[a], Inst2: STAGE_NAMES[b], Inst1Stage: a, Inst2Stage: b, Risk: rk, AwaitingInst2: b < 3, Action: ACTIONS[rk]});
    });
    const seen = new Set(); topo.forEach((t) => { if (seen.has(t.VillageID)) W.push(`Topography: S.No. ${t.SNo} is used more than once.`); seen.add(t.VillageID); });

    // ---------- Bank Records
    const B = sheetRows(wb, CFG.sheets.bank, W);
    const bc = findCols(B.header, {sr: ['sr', 'sno', 'srno', 'serial'], loc: ['location', 'districtname'], br: ['br'], date: [/date/, /batch/], damt: ['district', /districtamount/, /released/], vamt: ['vendor', /vendoramount/, /credited/], diff: [/diff/], vendor: [/recipient/, /vendorname/, /payee/, /account/], tid: ['tid', /transaction/, /^tid/, /reference/]});
    if (bc.loc < 0 || bc.damt < 0 || bc.vamt < 0) W.push('Bank Records sheet: could not find the Location, District (amount) or Vendor (amount) column.');
    const bank = [];
    B.rows.forEach((r, i) => {
      const sr = num(r[bc.sr]), damt = num(r[bc.damt]), vamt = num(r[bc.vamt]);
      if (sr == null || damt == null || !str(r[bc.loc])) return; // total / blank rows
      const date = toISO(r[bc.date]);
      if (vamt == null) W.push(`Bank Records Sr ${sr}: Vendor amount is empty (a formula saved without its value?) — counted as 0. Open the file in Excel, save it, and push again.`);
      if (!date) { W.push(`Bank Records Sr ${sr}: date "${str(r[bc.date])}" not recognised; row left out of monthly figures.`); }
      const diffCell = num(r[bc.diff]);
      const diff = diffCell == null ? damt - (vamt || 0) : diffCell;
      if (diffCell != null && Math.abs(diffCell - (damt - (vamt || 0))) > 0.5) W.push(`Bank Records Sr ${sr}: Difference ${diffCell} does not equal District − Vendor (${damt - vamt}).`);
      let tid = r[bc.tid], valid;
      if (typeof tid === 'number') { valid = Number.isInteger(tid) && tid >= 1000; tid = valid ? String(tid) : XLSX.SSF.format(tid >= 1 ? 'dd/mm/yyyy hh:mm' : 'hh:mm', tid); }
      else { tid = str(tid); valid = /^[A-Za-z0-9]{5,}$/.test(tid); }
      const varPct = damt ? Math.round(diff / damt * 10000) / 100 : 0;
      bank.push({PaymentID: 'PAY-' + pad(Math.round(sr), 3), Sr: Math.round(sr), District: district(r[bc.loc]), BatchRef: num(r[bc.br]),
        PaymentDate: date, Month: date ? date.slice(0, 7) : null, DistrictAmount: damt, VendorAmount: vamt || 0, Difference: diff, VariancePct: varPct,
        Vendor: str(r[bc.vendor]) || 'Not recorded', TransactionID: tid, TIDQuality: valid ? 'Valid' : 'Malformed (date/time stored instead of ID)',
        Anomaly: varPct >= 5 ? 'High variance' : diff > 0 ? 'Variance' : 'OK'});
    });

    // ---------- Drone
    const D = sheetRows(wb, CFG.sheets.drone, W);
    const dc = findCols(D.header, {sr: ['s', 'sr', 'sno', 'srno', 'serial'], district: ['district', /district/], village: [/village/], amount: [/amount/]});
    const byName = new Map(topo.map((t) => [t.Village.toLowerCase().replace(/\s+/g, ' '), t.VillageID]));
    const drone = [];
    D.rows.forEach((r, i) => {
      const v = str(r[dc.village]); if (!v) return;
      const sr = num(r[dc.sr]) ?? i + 1;
      drone.push({DroneID: 'DRN-' + Math.round(sr), Sr: Math.round(sr), District: district(r[dc.district]), Village: title(v), Amount: num(r[dc.amount]) || 0,
        LinkedTopoVillage: byName.get(v.toLowerCase().replace(/\s+/g, ' ')) || null});
    });

    // ---------- Districts: the core six plus any district found in the data
    const names = new Set(Object.keys(CFG.districts).filter((d) => CFG.districts[d].core));
    [...bank, ...drone, ...topo].forEach((r) => { if (r.District && r.District !== 'Not recorded') names.add(r.District); });
    const districts = [...names].map((d) => { const c = CFG.districts[d] || {}; if (!CFG.districts[d]) W.push(`District "${d}" has no map position in config.js; it is counted but not drawn on the map.`); return {District: d, Lat: c.lat ?? null, Lon: c.lon ?? null, Division: c.division || '—'}; });

    const hasDistrict = topo.some((t) => t.District !== 'Not recorded');
    const modified = wb.Props && (wb.Props.ModifiedDate || wb.Props.CreatedDate);
    return {topo, bank, drone, districts, warnings: W.map((w) => ({Warning: w})), meta: {hasDistrict, modified: modified ? new Date(modified).toISOString() : null}};
  }

  window.SPHF_LOAD = async function () {
    const res = await fetch(CFG.excelFile + '?v=' + Date.now(), {cache: 'no-store'});
    if (!res.ok) throw new Error(`Could not download ${CFG.excelFile} (HTTP ${res.status}).`);
    const wb = XLSX.read(new Uint8Array(await res.arrayBuffer()), {type: 'array', cellDates: false});
    const data = parse(wb);
    data.meta.source = CFG.excelFile.split('/').pop();
    data.meta.served = res.headers.get('last-modified');
    return data;
  };
})();
