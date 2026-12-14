// ECharts helpers: themed from CSS variables, resized with the window, disposed on navigation.
// Charts adapt to narrow screens (phone/tablet portrait): legends move to a single scrollable row
// above the plot, grids shrink to fit their labels, crowded axis labels are hidden or truncated,
// and graph nodes/labels are scaled down so text never sits on top of other text.
(function () {
  const live = new Set();
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const palette = () => [css('--blue'), css('--teal'), css('--rose'), css('--violet'), '#e8a33d', '#6b7a99'];
  const NARROW = 560;
  function base() {
    const ink = css('--ink'), mute = css('--mute'), line = css('--line');
    return {
      color: palette(), textStyle: { color: ink, fontFamily: 'Noto Sans TC, system-ui, sans-serif' },
      grid: { left: 48, right: 18, top: 36, bottom: 48, containLabel: true },
      legend: { textStyle: { color: mute }, top: 0, type: 'scroll' },
      tooltip: { backgroundColor: css('--panel'), borderColor: line, textStyle: { color: ink }, confine: true },
      aria: { enabled: true, decal: { show: false } },
    };
  }
  const axis = () => ({ axisLine: { lineStyle: { color: css('--line') } }, axisLabel: { color: css('--mute') }, splitLine: { lineStyle: { color: css('--line') } } });
  const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const one = (v, f) => (Array.isArray(v) ? v.map(f) : f(v));

  // Layout-only patch: safe to merge into a live chart (no series data), so it can be re-applied on resize.
  function layout(opt, w) {
    const narrow = w < NARROW, fs = narrow ? 10 : 12, p = {};
    const hasLegend = arr(opt.legend).some(l => l && l.show !== false);
    const hasMark = arr(opt.series).some(s => s && s.markLine && arr(s.markLine.data).length);
    if (hasLegend) {
      p.legend = one(opt.legend, l => (narrow
        ? { top: 0, bottom: 'auto', left: 0, right: 0, type: 'scroll', itemWidth: 12, itemHeight: 8, itemGap: 8, pageIconSize: 10, textStyle: { fontSize: 11, color: css('--mute') } }
        : { type: 'scroll', textStyle: { fontSize: 12, color: css('--mute') } }));
    }
    const isCart = arr(opt.xAxis).length || arr(opt.yAxis).length;
    if (isCart) {
      const g0 = arr(opt.grid)[0] || {};
      const top = Math.max(typeof g0.top === 'number' ? g0.top : 36, hasLegend && narrow ? (hasMark ? 44 : 30) : 0, hasMark ? 22 : 0);
      p.grid = narrow
        ? { left: 4, right: 12, top, bottom: hasLegend ? 8 : Math.min(typeof g0.bottom === 'number' ? g0.bottom : 30, 30), containLabel: true }
        : {};
      if (narrow && opt.dataZoom) p.grid.bottom = 44;
      // value labels drawn to the right of horizontal bars sit outside containLabel's box
      if (narrow && arr(opt.series).some(x => x && x.label && x.label.show && x.label.position === 'right')) p.grid.right = 52;
      const lab = (a, isY) => {
        const cat = a && a.type === 'category';
        const al = { hideOverlap: true, fontSize: fs };
        if (narrow && cat && isY) Object.assign(al, { width: 78, overflow: 'truncate' });
        if (narrow && cat && !isY) Object.assign(al, { width: 64, overflow: 'truncate' });
        if (narrow && a && a.type === 'value') al.margin = 4;
        return { axisLabel: al, nameTextStyle: { fontSize: fs } };
      };
      if (opt.xAxis) p.xAxis = one(opt.xAxis, a => lab(a, false));
      if (opt.yAxis) p.yAxis = one(opt.yAxis, a => lab(a, true));
    }
    if (opt.visualMap) p.visualMap = one(opt.visualMap, () => ({ show: !narrow }));
    return p;
  }

  // Deep-ish merge for option objects (arrays merged index by index).
  function merge(a, b) {
    if (Array.isArray(b)) return b.map((x, i) => merge(Array.isArray(a) ? a[i] : a, x));
    if (b && typeof b === 'object' && !(b instanceof Function)) {
      const o = a && typeof a === 'object' && !Array.isArray(a) ? { ...a } : {};
      for (const k of Object.keys(b)) o[k] = merge(o[k], b[k]);
      return o;
    }
    return b === undefined ? a : b;
  }

  // Series-level adaptation done once at mount (graph node sizes, label sizes, markLine labels).
  function adaptSeries(opt, w) {
    if (w >= NARROW || !opt.series) return opt;
    const k = Math.max(0.55, Math.min(1, w / 640));
    opt.series = arr(opt.series).map(s => {
      if (!s) return s;
      s = { ...s };
      if (s.type === 'graph') {
        s.label = merge(s.label || {}, { fontSize: 10 });
        s.edgeLabel = merge(s.edgeLabel || {}, { show: false });
        if (typeof s.left === 'number') s.left = Math.min(s.left, 40);
        if (typeof s.right === 'number') s.right = Math.min(s.right, 40);
        if (Array.isArray(s.links)) s.links = s.links.map(l => (l && l.label ? { ...l, label: { ...l.label, show: false } } : l));
        const sc = v => (typeof v === 'number' ? Math.round(v * k) : v);
        if (typeof s.symbolSize === 'number') s.symbolSize = sc(s.symbolSize);
        // white names drawn inside shrunken nodes no longer fit: put them under the node in ink colour
        const outside = l => (l && /^#fff/i.test(l.color || '') ? { position: 'bottom', color: css('--ink'), fontWeight: 500 } : {});
        s.label = merge(s.label, outside(s.label));
        if (Array.isArray(s.data)) s.data = s.data.map(d => (d && typeof d === 'object' ? { ...d, symbolSize: sc(d.symbolSize), label: d.label ? merge(d.label, { fontSize: 10, ...outside(d.label) }) : d.label } : d));
      }
      if (s.label && s.type !== 'graph') s.label = merge(s.label, { fontSize: Math.min(s.label.fontSize || 11, 10) });
      // several turning-point labels in one narrow strip overprint each other; keep the lines, drop the letters
      if (s.markLine) s.markLine = merge(s.markLine, { label: arr(s.markLine.data).length > 1 ? { show: false } : { fontSize: 9 } });
      if (s.type === 'scatter' && typeof s.symbolSize === 'number') s.symbolSize = Math.max(6, Math.round(s.symbolSize * 0.8));
      return s;
    });
    return opt;
  }

  function mount(el, option) {
    if (!el) return null;
    const locale = (window.I18N && I18N.lang === 'en') ? 'EN' : 'ZH';
    const c = echarts.init(el, null, { renderer: 'canvas', locale });
    const w = el.clientWidth || window.innerWidth;
    let opt = Object.assign(base(), option);
    opt = adaptSeries(opt, w);
    opt = merge(opt, layout(opt, w));
    c.setOption(opt);
    c.__g2 = { orig: option, narrow: w < NARROW };
    live.add(c);
    return c;
  }
  function disposeAll() { for (const c of live) c.dispose(); live.clear(); }
  window.addEventListener('resize', () => {
    for (const c of live) {
      if (c.isDisposed && c.isDisposed()) { live.delete(c); continue; }
      c.resize();
      const g = c.__g2, w = c.getWidth();
      if (g && (w < NARROW) !== g.narrow) { g.narrow = w < NARROW; c.setOption(layout(Object.assign(base(), g.orig), w)); }
    }
  });
  window.G2Charts = { mount, disposeAll, axis, css, palette, NARROW };
})();
