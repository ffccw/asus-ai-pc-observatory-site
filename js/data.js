// Single data client. Static mode reads site/data/*.json (exported from the shared query layer);
// API mode (window.G2_API_BASE) calls the Worker's /api/q/<name> which runs the same query layer.
(function () {
  const cache = new Map();
  const base = () => (window.G2_API_BASE || '').replace(/\/$/, '');
  async function getJson(url, opts) {
    if (!opts && cache.has(url)) return cache.get(url);
    const p = fetch(url, opts).then(async r => {
      if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; try { e.body = await r.json(); } catch {} throw e; }
      return r.json();
    });
    if (!opts) { cache.set(url, p); p.catch(() => cache.delete(url)); }
    return p;
  }
  const qs = o => Object.entries(o || {}).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(Array.isArray(v) ? v.join(',') : v)}`).join('&');
  const G2Data = {
    api: () => !!base(),
    index: () => getJson('./data/index.json'),
    file: rel => getJson(`./data/${rel}`),
    // Shared-query call. In static mode only exported presets exist; `staticFile` names the preset.
    async q(name, params, staticFile) {
      if (base()) return getJson(`${base()}/api/q/${name}?${qs(params)}`);
      if (!staticFile) throw new Error('not_available_in_static_mode');
      return getJson(`./data/${staticFile}`);
    },
    async agentCreate(body) {
      // The Worker keys idempotency on request_id in the body (16–64 letters, digits or dashes).
      const rid = body.client_key || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 14)}`);
      return getJson(`${base()}/api/agent/runs`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, client_key: undefined, request_id: rid }) });
    },
    async agentGet(id, token) {
      return getJson(`${base()}/api/agent/runs/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${token}` } });
    },
  };
  // Client-side filtering of the exported unique-event list mirrors the `events` query (AND across filters, OR within companies).
  G2Data.filterEvents = function (records, f) {
    return records.filter(e => {
      if (f.from && (e.stat_date || '') < f.from) return false;
      if (f.to && (e.stat_date || '') > f.to) return false;
      if (f.relevance && f.relevance.length && !f.relevance.includes(e.relevance)) return false;
      if (f.roles && f.roles.length && !f.roles.includes(e.primary_role)) return false;
      if (f.categories && f.categories.length && !f.categories.includes(e.action_category || 'non_action')) return false;
      if (f.actors && f.actors.length && !f.actors.some(a => e.actors.includes(a) || e.targets.includes(a))) return false;
      if (f.actions_only && e.event_nature !== 'company_action') return false;
      if (f.q) { const s = `${e.topic_zh || ''} ${e.topic_en || ''}`.toLowerCase(); if (!s.includes(f.q.toLowerCase())) return false; }
      return true;
    });
  };
  // Aggregates on distinct event_id (B01 and the list always come from the same filtered set).
  // Display-only story grouping for the intel list: several outlets reporting the same thing become one row.
  // Same company set + same kind of move (category, or nature when no category) within 3 days + similar English title
  // (word overlap >= 0.5 with any report in the group; same-company results within 3 days always fold). Records stay distinct in the DB; this only folds them on screen. Input must be date-desc.
  const STOP = new Set(['a', 'an', 'the', 'in', 'at', 'on', 'of', 'for', 'to', 'with', 'and', 'its', 'new']);
  const words = t => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w)).map(w => w.replace(/(es|ed|s)$/, '')));
  const jac = (a, b) => { let i = 0; for (const w of a) if (b.has(w)) i++; return i / ((a.size + b.size - i) || 1); };
  G2Data.groupStories = function (records) {
    const out = [];
    for (const e of records) {
      const act = (e.actors || []).slice().sort().join('+');
      const kind = e.action_category || e.event_nature;
      const w = words(e.topic_en);
      const host = act && out.find(o => o._act === act && o._kind === kind && Math.abs(Date.parse(o.stat_date) - Date.parse(e.stat_date)) <= 3 * 864e5
        && (kind === 'operating_result' || [o, ...o._dups].some(x => jac(words(x.topic_en), w) >= 0.5 || (e.topic_zh && e.topic_zh === x.topic_zh))));
      if (host) { host._dups.push(e); continue; }
      out.push(Object.assign(Object.create(null), e, { _act: act, _kind: kind, _w: w, _dups: [] }));
    }
    return out;
  };
  G2Data.aggregate = function (records) {
    const seen = new Set(), by_month = {}, by_category = {};
    for (const e of records) {
      if (seen.has(e.event_id)) continue; seen.add(e.event_id);
      const m = (e.stat_date || '').slice(0, 7), c = e.action_category || 'non_action';
      (by_month[m] ||= {})[c] = (by_month[m][c] || 0) + 1;
      by_category[c] = (by_category[c] || 0) + 1;
    }
    return { total: seen.size, by_month, by_category };
  };
  window.G2Data = G2Data;
})();
