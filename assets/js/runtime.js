// Tiny runtime: data store, calculated measures, filter state and redraw loop.
// Every visual is a function registered with dash.draw(); measures with dash.calc().
(function () {
  let RAW = {};
  let loaded = false;
  const DEFAULTS = {district: '', vendor: '', month: '', survey: '', stage: '', inst: '', risk: '', q: '', cell: '', village: '', anom: ''};
  const calcs = {}, draws = [], listeners = [];
  let params = {...DEFAULTS}, cache = {}, raf = 0, ready = false;

  // restore filters from the URL query (?district=Sukkur) so links can be shared
  try {
    const qs = new URLSearchParams(location.search);
    Object.keys(DEFAULTS).forEach((k) => { if (qs.get(k)) params[k] = qs.get(k); });
  } catch (e) { /* ignore */ }

  function syncUrl() {
    try {
      const qs = new URLSearchParams();
      Object.keys(params).forEach((k) => { if (params[k]) qs.set(k, params[k]); });
      const s = qs.toString();
      history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } catch (e) { /* ignore */ }
  }

  function render() {
    raf = 0;
    listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    draws.forEach(([name, fn]) => {
      document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
        if (el.closest('[hidden]')) return;
        try { fn(el); } catch (e) { console.error('draw ' + name, e); }
      });
    });
  }
  function schedule() { if (ready && !raf) raf = requestAnimationFrame(render); }

  const dash = {
    data(id) {
      if (cache[id]) return cache[id];
      let r;
      if (!loaded) r = {status: 'loading', data: []};
      else if (Array.isArray(RAW[id])) r = {status: 'ok', data: RAW[id]};
      else if (calcs[id]) {
        try { r = {status: 'ok', data: calcs[id].fn(...calcs[id].inputs.map((i) => dash.data(i).data))}; }
        catch (e) { console.error('calc ' + id, e); r = {status: 'error', data: [], message: String(e)}; }
      } else r = {status: 'missing', data: []};
      cache[id] = r;
      return r;
    },
    params() { return {...params}; },
    setParams(o) { Object.keys(o).forEach((k) => { params[k] = o[k] == null ? '' : o[k]; }); cache = {}; syncUrl(); schedule(); },
    resetParams() { params = {...DEFAULTS}; cache = {}; syncUrl(); schedule(); },
    calc(id, def) { calcs[id] = def; },
    draw(name, fn) { draws.push([name, fn]); },
    onData(fn) { listeners.push(fn); },
    setLink(id) { try { history.replaceState(null, '', location.pathname + location.search + '#' + id); } catch (e) { /* ignore */ } schedule(); },
    render,
    meta() { return RAW.meta || {}; },
    isLoaded() { return loaded; },
  };
  window.dash = dash;

  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(schedule, 150); });
  document.addEventListener('DOMContentLoaded', () => {
    ready = true;
    // registered after the page scripts, so sections are already un-hidden when this runs
    window.addEventListener('beforeprint', () => render());
    window.addEventListener('afterprint', () => schedule());
    document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));
    const status = document.getElementById('load-status');
    const show = (cls, msg) => { if (status) { status.className = 'load-status ' + cls; status.textContent = msg; status.hidden = !msg; } };
    show('is-loading', 'Loading the latest data from the Excel workbook…');
    window.SPHF_LOAD().then((data) => {
      RAW = data; window.SP.hasDistrict = !!(data.meta && data.meta.hasDistrict); loaded = true; cache = {};
      show('', '');
      const m = data.meta || {};
      const when = m.modified || m.served;
      document.querySelectorAll('[data-asof]').forEach((el) => {
        el.textContent = (m.source || 'workbook') + (when ? ' · workbook saved ' + new Date(when).toLocaleString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '');
      });
      render();
    }).catch((e) => {
      console.error(e);
      show('is-error', 'The dashboard could not read the Excel workbook: ' + (e && e.message ? e.message : e) + ' Check that the file name and sheet names match config.js, then push again.');
      render();
    });
    render();
  });
})();
