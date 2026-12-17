// G2 v3.2 front-end. Every number and list comes from the shared query layer (static export or Worker API).
(function () {
  const { t } = I18N;
  const D = G2Data, C = G2Charts;
  const main = document.getElementById('main');
  const drawer = document.getElementById('drawer');
  // escRaw keeps text exactly as recorded (source titles/excerpts are never translated);
  // esc also maps Chinese-only research records to their curated English text in EN mode (exact match only).
  const escRaw = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = s => escRaw(typeof s === 'string' ? I18N.D(s) : s);
  const NAV = [['home', 'nav_home'], ['intel', 'nav_intel'], ['research', 'nav_research']]; // Ask agent = chat window from the robot button (Owner 12/15)
  const ROLES = ['asus', 'competitor', 'complementor', 'supplier', 'customer', 'environment', 'unknown'];
  const CATS = ['product_tech', 'price_market', 'partnership_platform', 'investment_org', 'other_unknown', 'non_action'];
  const GROUPS = ['competitor', 'complementor', 'supplier', 'customer', 'environment'];
  let IDX = null, PNAME = {};
  const state = { research: { view: 'cum', month: null, a: null, b: null, preview: false }, intel: { tier: 'close', roles: [], actor: '', cat: '', from: '', to: '', q: '' }, b01sel: null, metric: 'revenue_monthly', mparts: ['asus', 'acer', 'msi'] };

  const PFALL = { mediatek: ['聯發科', 'MediaTek'], unknown: ['未標示', 'unspecified'] };
  const pname = id => { const p = PNAME[id]; if (p) return I18N.lang === 'en' ? p.en : p.zh; const f = PFALL[id]; return f ? f[I18N.lang === 'en' ? 1 : 0] : id; };
  const pick = (zh, en, o) => I18N.pick(zh, en, o);
  const flagHtml = f => f === 'machine' ? ` <span class="mt">${t('machine')}</span>` : f === 'untranslated' ? ` <span class="mt">${t('untranslated')}</span>` : '';
  const monthEnd = m => { const [y, mm] = m.split('-').map(Number); return new Date(Date.UTC(y, mm, 0)).toISOString().slice(0, 10); };
  const col = () => (I18N.lang === 'en' ? ': ' : '：');
  const CODES = { TWD_thousand: ['千元新台幣', 'TWD thousand'], TWD_100m: ['億元新台幣', 'TWD 100M'], pct: ['%', '%'], USD: ['美元', 'USD'], NTD: ['新台幣', 'TWD'], 'TWD/USD': ['新台幣／美元', 'TWD per USD'],
    co_development: ['共同開發', 'co-development'], title_summary: ['標題＋摘要', 'title + summary'], title_only: ['僅標題', 'title only'], full_text: ['全文', 'full text'], structured: ['結構化資料', 'structured data'], taiwan: ['台灣', 'Taiwan'], global: ['全球', 'global'],
    consolidated_company: ['公司整體合併', 'consolidated company'], listed_equity: ['上市股票', 'listed equity'], market_total: ['市場整體', 'market'],
    evidenced: ['有證據', 'evidenced'], inferred: ['推論', 'inferred'], unobserved: ['未觀測', 'not observed'], baseline_missing: ['基準時點無資料', 'no baseline data'],
    new_observation: ['新觀察（缺前期基準）', 'new observation (no baseline)'], supported_change: ['有前後證據的變化', 'evidence-backed change'], candidate: ['待驗證候選', 'candidate'], insufficient: ['證據不足', 'insufficient'], corrected: ['已更正', 'corrected'], new_evidence: ['新增證據', 'new evidence'], no_observed_change: ['未觀測到變化', 'no observed change'], supported_change_candidate: ['可能變化（待驗證）', 'possible change (to verify)'], last_known: ['沿用前期', 'last known'], unknown: ['未知', 'unknown'],
    unchanged: ['未變', 'unchanged'], changed: ['已變化', 'changed'], new: ['新出現', 'new'], removed: ['已消失', 'removed'] };
  const lbl = c => { const v = CODES[c]; return v ? v[I18N.lang === 'en' ? 1 : 0] : (I18N.lang === 'en' ? String(c ?? '').replace(/_/g, ' ') : String(c ?? '').replace(/_/g, ' ')); };
  // Query-layer notes arrive in Chinese and may name internal fields; show plain wording in both languages.
  const MISS = [
    [/^部分數值沒有公告日/, ['部分數值沒有公告日；歷史切換時以資料期間判斷。', 'Some values have no publication date; historical views use the reporting period instead.']],
    [/^此期間沒有已記錄的賽局變化/, ['此期間沒有已記錄的賽局變化；未觀測不等於沒有變化。', 'No game change recorded for this period; not observed does not mean no change.']],
    [/^此企業對／情境在截止日前沒有已記錄的關係版本/, ['截止日前沒有已記錄的關係版本（未收集，不是零）。', 'No relationship version recorded before this date (not collected, not zero).']],
    [/^資料跨多個市場/, ['資料跨多個市場；不同市場的價格不可直接比較。', 'Data spans several markets; prices from different markets are not directly comparable.']],
    [/^混合單位或口徑/, ['混合單位或口徑；不可直接加總或比較。', 'Mixed units or scopes; do not add up or compare directly.']],
    [/^先後發生不代表回應/, ['先後發生不代表回應；只有來源明示才標為明確回應。', 'Sequence does not imply response; only source-stated responses are marked explicit.']],
  ];
  const missTxt = m => { const hit = MISS.find(([re]) => re.test(m)); if (hit) return hit[1][I18N.lang === 'en' ? 1 : 0]; if (I18N.lang === 'en' && I18N.D(m) !== m) return I18N.D(m); const clean = String(m).replace(/（[^）]*[a-z_]{3,}[^）]*）/g, ''); return I18N.lang === 'en' ? `${clean} (${t('untranslated')})` : clean; };
  const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

  // ---------------- chrome ----------------
  function renderNav(active) {
    document.getElementById('nav').innerHTML = NAV.map(([k, l], i) => `<button type="button" data-go="${k}" class="${k === active ? 'on' : ''}" ${k === active ? 'aria-current="page"' : ''}><span class="nnum">0${i + 1}</span> ${t(l)}</button>`).join('');
    document.querySelectorAll('[data-i18n]').forEach(n => { n.textContent = t(n.dataset.i18n); });
    document.getElementById('lang').textContent = I18N.lang === 'en' ? '中文' : 'EN';
    const dark = document.documentElement.dataset.theme === 'dark', th = document.getElementById('theme');
    th.textContent = I18N.lang === 'en' ? (dark ? 'Light' : 'Dark') : (dark ? '淺色' : '深色');
    th.setAttribute('aria-label', I18N.lang === 'en' ? 'Switch light/dark theme' : '切換深淺色');
    document.getElementById('lang').setAttribute('aria-label', I18N.lang === 'en' ? 'Switch to Chinese' : 'Switch to English');
    voiceBtn();
    document.getElementById('foot').innerHTML = `<p>${I18N.lang === 'en' ? 'Advisors · <b>Prof. Shihmin Lo</b> &amp; <b>Prof. Katie Mei</b>' : '指導教授　<b>駱世民</b> 教授、<b>梅筱珍</b> 教授'}</p><p>CDPS-EMI ${I18N.lang === 'en' ? 'Group 2' : '第 2 組'}${IDX ? ` · ${siteUpd()} · ${t('data_through')} ${esc(IDX.as_of)}` : ''}</p><p>${t('update_slots')}</p>`;
  }
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (g) { location.hash = '#/' + g.dataset.go; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.logo')) location.hash = '#/home'; if (e.key === 'Escape') closeDrawer(); });

  // ---------------- 語音導覽 (old-site feature, Owner 12/15): reads the page on screen with the browser's own speech ----------------
  // Reads the open card sheet if one is open, otherwise <main>; skips charts, buttons, pager and the video. zh-TW or en-US
  // per chunk, chunks end at sentence marks so pause/resume picks up where it stopped. No audio files, no external service.
  const VOICE = { s: null, gen: 0 };
  const canSpeak = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function voiceBtn() {
    const b = document.getElementById('voice'); if (!b) return;
    const on = !!(VOICE.s && !VOICE.s.paused), en = I18N.lang === 'en';
    b.hidden = !canSpeak();
    b.innerHTML = (on ? '⏸' : '▶') + '<span class="vlab"> ' + (on ? (en ? 'Pause' : '暫停') : (en ? 'Listen' : '語音導覽')) + '</span>';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', en ? 'Audio narration of this page' : '語音導覽：朗讀這一頁');
    b.classList.toggle('on', on);
  }
  function voiceText() {
    const root = document.querySelector('.hfacet') || main;
    const SKIP = '.chart,button,.fx-pager,video,svg,script,style,.noprint,[aria-hidden="true"],.hscrim';
    const seen = new Set(), out = [];
    root.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,.kpi > span,.facet > span,figcaption').forEach(el => {
      if (el.closest(SKIP) || !el.offsetParent) return;
      for (let a = el.parentElement; a && a !== root; a = a.parentElement) if (seen.has(a)) return;
      const c = el.cloneNode(true); c.querySelectorAll('.sec-sub,.refs').forEach(x => x.remove());
      const tx = (c.textContent || '').replace(/#[\w-]+/g, '').replace(/\s+/g, ' ').trim(); if (!tx) return;
      seen.add(el); out.push(/[。！？.!?：:]$/.test(tx) ? tx : tx + (I18N.lang === 'en' ? '.' : '。'));
    });
    return out.join('\n');
  }
  function voiceLang(text, fb) { const han = (text.match(/[㐀-鿿]/g) || []).length, lat = (text.match(/[A-Za-z]/g) || []).length; return han && han * 4 >= lat ? 'zh-TW' : lat ? 'en-US' : fb; }
  function voicePick(lang) {
    const vs = speechSynthesis.getVoices?.() || [], base = lang.slice(0, 2).toLowerCase();
    const m = vs.filter(v => String(v.lang || '').toLowerCase().replace('_', '-').startsWith(base));
    return m.find(v => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase()) || m[0] || null;
  }
  function voiceStop() { VOICE.gen++; VOICE.s = null; if (canSpeak() && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel(); voiceBtn(); }
  function voiceNext() {
    const s = VOICE.s; if (!s || s.paused) return;
    if (s.off >= s.text.length) { voiceStop(); return; }
    const rest = s.text.slice(s.off), lim = Math.min(s.off === 0 ? 70 : 160, rest.length);
    const head = rest.slice(0, lim), mk = head.match(/[。！？.!?；;\n]/g);
    const chunk = mk ? head.slice(0, head.lastIndexOf(mk[mk.length - 1]) + 1) : head;
    const gen = ++VOICE.gen, u = new SpeechSynthesisUtterance(chunk), lang = voiceLang(chunk, s.lang), v = voicePick(lang);
    u.lang = v?.lang || lang; if (v) u.voice = v;
    u.onend = () => { if (VOICE.s !== s || gen !== VOICE.gen || s.paused) return; s.off += chunk.length; voiceNext(); };
    u.onerror = () => { if (VOICE.s === s && gen === VOICE.gen) voiceStop(); };
    speechSynthesis.speak(u); voiceBtn();
  }
  if (canSpeak()) { speechSynthesis.getVoices?.(); window.addEventListener('pagehide', voiceStop); }
  document.getElementById('voice').onclick = () => {
    if (!canSpeak()) return;
    const s = VOICE.s;
    if (s && !s.paused) { s.paused = true; VOICE.gen++; speechSynthesis.cancel(); voiceBtn(); return; }
    if (s && s.paused) { s.paused = false; voiceNext(); return; }
    const text = voiceText(); if (!text) return;
    VOICE.s = { text, off: 0, lang: I18N.lang === 'en' ? 'en-US' : 'zh-TW', paused: false }; voiceNext();
  };
  document.getElementById('lang').onclick = () => { I18N.set(I18N.lang === 'en' ? 'zh' : 'en'); route(); };
  { // back to top (Owner 12/15): shows after one screen of scrolling
    const t = document.getElementById('totop');
    if (t) {
      const upd = () => { t.classList.toggle('show', window.scrollY > window.innerHeight * 0.8); t.setAttribute('aria-label', I18N.lang === 'en' ? 'Back to top' : '回到頂端'); };
      window.addEventListener('scroll', upd, { passive: true });
      t.onclick = () => { window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); document.getElementById('main')?.focus({ preventScroll: true }); };
      upd();
    }
  }
  document.getElementById('theme').onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.setItem('g2-theme-v2', n); } catch {} route(); };

  // EN mode: text built from shared templates can still carry full-width punctuation (（）：、；，).
  // Normalise it in any text node that has no Chinese characters (Chinese text and source quotes are left as recorded).
  const FW = { '（': ' (', '）': ')', '：': ': ', '、': ', ', '；': '; ', '，': ', ', '「': '“', '」': '”', '　': ' ' };
  const HAN = /[\u3400-\u9fff]/, FWRE = /[（）：、；，「」　]/g;
  function normText(root) {
    if (I18N.lang !== 'en' || !root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const v = n.nodeValue; if (!FWRE.test(v)) { FWRE.lastIndex = 0; continue; } FWRE.lastIndex = 0;
      if (HAN.test(v) || n.parentElement?.closest('[lang="zh-Hant"],q,script,style')) continue;
      n.nodeValue = v.replace(FWRE, c => FW[c]).replace(/ {2,}/g, ' ').replace(/\( /g, '(').replace(/ ([,;:)])/g, '$1').replace(/\)(?=[^\s,;:.)\]])/g, ') ');
    }
  }
  new MutationObserver(ms => { if (I18N.lang !== 'en') return; for (const m of ms) for (const n of m.addedNodes) normText(n.nodeType === 3 ? n.parentNode : n); }).observe(document.body, { childList: true, subtree: true });

  // ---------------- evidence drawer ----------------
  const norm = x => String(x || '').toLowerCase().replace(/[\s\p{P}]+/gu, '');
  function evidenceHtml(refs) {
    if (!refs.length) return `<p class="note">${t('unknown')}</p>`;
    return refs.map(r => `<div class="src">
      <div><b>${escRaw(r.title || r.source_id)}</b></div>
      <div class="d">${esc(r.publisher || '')}${r.published_date_tpe ? ' · ' + esc(r.published_date_tpe) : ''}${r.content_level ? ` · <span class="badge">${esc(lbl(r.content_level))}</span>` : ''}</div>
      ${r.exact_excerpt && norm(r.exact_excerpt) === norm(r.title) ? '' : r.exact_excerpt ? `<q lang="${/[一-鿿]/.test(r.exact_excerpt) ? 'zh-Hant' : 'en'}">${escRaw(r.exact_excerpt)}</q>${r.excerpt_verified === 0 ? `<div class="note">${I18N.lang === 'en' ? 'Excerpt failed the automatic match check; for reference only.' : '摘錄未通過程式比對，僅供參考'}</div>` : ''}` : `<div class="note">${I18N.lang === 'en' ? 'Title/structured-record level only; no verbatim excerpt.' : '僅有標題或結構化紀錄層級，沒有原文摘錄。'}</div>`}
      ${r.url ? `<a class="link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${I18N.lang === 'en' ? 'Open source' : '開啟來源'}</a>` : ''}
    </div>`).join('');
  }
  function openDrawer(title, html) {
    drawer.innerHTML = `<div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><h3 id="drawer-title" style="margin:0">${esc(title)}</h3><button type="button" class="chip" id="dclose">${t('close')}</button></div><div>${html}</div>`;
    drawer.hidden = false; drawer.querySelector('#dclose').onclick = closeDrawer; drawer.querySelector('#dclose').focus();
  }
  function closeDrawer() { drawer.hidden = true; }
  const refsFor = (ids, env) => { const m = new Map((env?.evidence_refs || []).map(r => [r.evidence_id || r.source_id, r])); return (ids || []).map(i => m.get(i)).filter(Boolean); };

  // ---------------- shared pieces ----------------
  function eventRow(e, evMap) {
    const tt = pick(e.topic_zh, e.topic_en, { machineEn: e.origin === 'role1_v2' });
    const all = [e, ...(e._dups || [])];
    const refs = [...new Set(all.flatMap(x => x.evidence_ids || []))].map(i => evMap.get(i)).filter(Boolean);
    const hist = e.origin !== 'role1_v2';
    return `<div class="ev" data-id="${esc(e.event_id)}"><details><summary><span class="t">${esc(tt.text)}${flagHtml(tt.flag)}</span>
      <div class="d">${esc(e.stat_date || t('unknown'))} ${e.stat_date_basis === 'published' ? (I18N.lang === 'en' ? '(publication date)' : '（公告日）') : (I18N.lang === 'en' ? '(event date)' : '（事件日）')}
      · <span class="tag">${t('g_' + e.primary_role)}</span>${e.action_category ? `<span class="tag">${t('c_' + e.action_category)}</span>` : `<span class="tag">${t('c_non_action')}</span>`}
      ${tierTag(e)}${e._dups?.length ? `<span class="tag">${I18N.lang === 'en' ? `${all.length} reports` : `${all.length} 則報導`}</span>` : ''}${(e.actors || []).map(a => `<span class="st t">${esc(pname(a))}</span>`).join(' ')}
      ${hist || e.review_status === 'pending' ? `<span class="badge">${t('hist_note')}</span>` : ''}</div></summary>
      ${evidenceHtml(refs)}</details></div>`;
  }
  function panel(id, title, metaHtml, body) { return `<section class="panel" id="${id}" aria-labelledby="${id}-h"><h3 id="${id}-h">${esc(title)}</h3><div class="meta">${metaHtml}</div>${body}</section>`; }
  // Site update = the scheduled slot (08:17 / 19:23 Taipei) this build belongs to (Owner 12/15).
  function siteUpd() { const v = IDX.site_slot || (IDX.generated_at ? new Date(Date.parse(IDX.generated_at) + 8 * 36e5).toISOString().slice(0, 16).replace('T', ' ') : ''); return v ? `${t('site_updated')} ${esc(v.slice(5).replace('-', '/'))}` : ''; }
  const metaLine = ({ range, unit, scope, env }) => [range && `${t('range')}${col()}${esc(range)}`, unit && `${t('unit')}${col()}${esc(unit)}`, env && siteUpd()].filter(Boolean).map(s => `<span>${s}</span>`).join('');
  function collected(from, to, cov) {
    const months = new Set((cov?.records?.sources_by_month || []).map(r => r.month));
    for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = addDays(monthEnd(m), 1).slice(0, 7)) if (months.has(m)) return true;
    return false;
  }
  const chipGroup = (name, opts, sel, label) => `<div class="filters" role="group" aria-label="${esc(label)}"><span class="meta" style="margin:0">${esc(label)}</span>${opts.map(([v, l]) => `<button type="button" class="chip ${sel.includes(v) ? 'on' : ''}" data-chip="${name}" data-v="${esc(v)}" aria-pressed="${sel.includes(v)}">${esc(l)}</button>`).join('')}</div>`;

  // ---------------- About the project: research scope, pipeline, team, AI disclosure (carried over from the course site) ----------------
  const ABOUT = {
    scope: [
      ['焦點企業', 'Focal firm', '華碩電腦（ASUS｜2357.TW）', 'ASUS (2357.TW)', '台灣代表性的國際 PC 品牌，涵蓋消費型（Zenbook／Vivobook）、電競（ROG）與創作者（ProArt）筆電。本站聚焦台灣筆電與 AI PC 的外部競合動態，並嚴格區分「集團合併財務」與「AI PC 單項」。', 'A leading Taiwan PC brand spanning consumer (Zenbook/Vivobook), gaming (ROG) and creator (ProArt) laptops. The site follows ASUS\'s Taiwan laptop and AI PC coopetition, keeping consolidated group financials apart from AI PC-specific results.'],
      ['產業背景', 'Industry context', '為什麼看 AI PC 競合？', 'Why AI PC coopetition?', 'PC 正進入 NPU 與端側 AI 的規格轉換期。品牌廠仰賴晶片平台（Intel、AMD、Qualcomm、NVIDIA）與作業系統（Microsoft），同時與同業（Acer、MSI、Lenovo、HP、Dell）激烈競爭，是觀察平台依賴與競合的典型案例。', 'PCs are shifting to NPUs and on-device AI. Brands depend on chip platforms (Intel, AMD, Qualcomm, NVIDIA) and the OS (Microsoft) while competing hard with peers (Acer, MSI, Lenovo, HP, Dell): a textbook case of platform dependence and coopetition.'],
      ['研究問題與邊界', 'Questions and rules', '三個核心問題與證據紀律', 'Three questions, strict evidence', '① 華碩與價值網參與者的競合關係如何變化？② 這些關係如何透過 Value Net、PARTS 與 AMC 運作？③ 價值如何創造、分配，還有哪些未知？所有分析都附來源與截止日，證據不足時明說缺口。', '(1) How do ASUS\'s value-net relationships change? (2) How do they work through Value Net, PARTS and AMC? (3) How is value created and captured, and what is still unknown? Every analysis cites sources and a cutoff, and says so when evidence is missing.']
    ],
    pipeline: [
      ['定時蒐集公開資料', 'Scheduled collection', '每天固定排程蒐集新聞 RSS、公開資訊觀測站月營收與季報、SEC 申報與股價，保留原文網址、發布日與觀測時間。', 'Scheduled runs collect news RSS, MOPS monthly and quarterly results, SEC filings and stock closes, keeping URLs, publication dates and observation times.', 'GitHub Actions'],
      ['分流、去重、建研究資料庫', 'Triage into one research DB', '事件去重、價值網角色與相關性分類，2023–2025 歷史事件回補；首頁、月報、問答都讀同一個研究資料庫。', 'Events are de-duplicated and tagged by value-net role and relevance, with 2023–2025 history backfilled; the dashboard, reports and Q&A all read one research database.', 'Cloudflare D1'],
      ['AI 分析＋程式檢核', 'AI drafts, program checks', 'AI 只負責整理與草擬；程式逐項檢查來源編號、數字口徑與時間邊界，數字由程式計算，證據不足時拒答。', 'AI only organises and drafts; the program checks every source ID, unit and date boundary, computes the numbers itself, and declines when evidence is short.', 'Gemini（免費金鑰隔離）'],
      ['人工核准才公開', 'Published only after approval', '月報先存草稿，經負責人核准後才上線；網站通過安全標頭與測試後自動部署。', 'Monthly reports stay drafts until the owner approves them; the site deploys automatically after security headers and tests pass.', 'Cloudflare Pages']
    ],
    team: [
      ['陳思穎', 'noks', 'Noks', '組長｜專案統籌與影片製作', 'Team lead · Coordination & video', '統籌小組協作，並參與初期 PRD 草案擬定；負責團隊介紹影片的製作與成片交付。', 'Coordinated the team, helped draft the first PRD, and produced the team video.', '這學期我學習了競爭動態與平台策略，理解企業如何競爭、合作並建立生態系。團隊將這些概念應用在華碩分析上，並轉化為協助商業情報判斷的 AI Agent。', 'This semester I learned about competitive dynamics and platform strategy: how firms compete, cooperate and build ecosystems. We applied these ideas to ASUS and turned the analysis into an AI agent for business intelligence.', 'https://www.youtube.com/watch?v=ShU6traUdj8'],
      ['周英輝', 'ulrich', 'Ulrich', '主題敘事與 PRD 規格架構', 'Narrative & PRD architecture', '界定影片的核心主題與敘事方向；建立結構化 PRD.md，作為整體製作流程指引。', 'Defined the video\'s core topic and narrative, and wrote the structured PRD.md that guided production.', '這門課深化了我對競合理論、新興產業應用以及有效運用 AI 工具的理解，同時也讓我獲得在跨國團隊環境中合作的寶貴經驗。', 'The course deepened my grasp of coopetition theory, emerging-industry applications and using AI tools well, and gave me valuable experience in an international team.', 'https://youtu.be/8GpY6f1xrPw'],
      ['王怡婷', 'et', 'ET', '介面實作、網站開發與 AI 維運', 'UI, web & AI systems', '將研究站構想落實為互動介面與前端網站；建置每日自動化資料管線、AI Agent 串接與上線維運。', 'Turned the observatory concept into the web interface, and built the daily data pipeline, AI agent integration and deployment.', '從設計到開發打造這個 AI 競合研究站，讓我把課堂理論化為實際系統，也體會到真實 A-M-C 循環需要長時間發酵。有友善的組員和很有料的同學一起交流，讓這成為我體驗最好的一門 EMI 課程。', 'Designing and building this observatory turned coopetition theory into a working system and showed me how slowly real A-M-C cycles unfold. Friendly teammates and sharp classmates made this my best EMI course.', 'https://www.youtube.com/watch?v=iIWEGsJFLgk'],
      ['何惠珍', 'vio', 'Vio', '創意發想與概念提案', 'Ideation & concepts', '於討論初期提出專案切入點與主題構想；提供設計企劃的創意靈感與發想提案。', 'Proposed the project\'s angle and early ideas, and contributed creative concepts for the design.', '這學期讓我學會從零開始建立專案與網站，並以務實的方式運用 AI。AI 不只能回答問題，更能簡化工作流程；更重要的是，學會把不同人的想法融合成一致的成品。', 'I learned to build a project and website from scratch and to use AI practically. AI can streamline whole workflows, not just answer questions, and I learned to blend different people\'s ideas into one product.', 'https://www.youtube.com/watch?v=f0AnozGdK5Q'],
      ['羅名瑋', 'max', 'Max', '資料蒐集與內容策展', 'Data collection & curation', '負責產業資料蒐集與網站內容策展規劃；盤點華碩與夥伴、競品關係並追蹤股價趨勢，交付開發端整合。', 'Led industry data collection and content curation, mapped ASUS\'s partner and competitor ties, and tracked stock trends for the site.', '透過這個專案，我將課堂所學的競合概念應用到真實企業上，從初期 PRD 討論到共同完成網站都很榮幸全程參與。歡迎大家造訪網站，追蹤華碩每日動態與企業間的互動。', 'This project let me apply coopetition to a real company, from the first PRD discussions to the finished site. Do visit to follow ASUS\'s daily moves and its interactions across the industry.', 'https://www.youtube.com/watch?v=hMsAqiRGwwk']
    ],
    ai: [
      ['AI 協助環節', 'Where AI helps', '每日新聞分流、月報結構化初稿、問問 Agent（只用研究資料庫回答），以及網站開發協作。模型使用專案自己申請的免費 Gemini 金鑰，與正式環境金鑰隔離。', 'Daily news triage, structured monthly report drafts, the Ask agent (answers only from the research database), and help building the site. Models run on the project\'s own free Gemini keys, isolated from any production keys.'],
      ['程式檢核與人工核准', 'Program checks and approval', '區分來源事實、公司說法與研究推論；數字一律由程式計算並附來源；月報經負責人核准才公開，研究事件的來源比對與確認狀態顯示在上方「資料狀態」。', 'Sourced facts, company claims and research inference are kept apart; every figure is computed by the program with its source; reports go public only after owner approval, and the source-check and confirmation status of events is shown under Data status above.'],
      ['已知限制', 'Known limits', '媒體來源多以標題與摘要為主；集團合併營收不等於 AI PC 業績；本站協助發現與查核策略問題，不取代管理者決策。', 'Media sources are mostly headlines and summaries; consolidated revenue is not AI PC results; the site helps find and check strategic questions and does not replace management judgement.']
    ]
  };
  const secHd = (h, sub, right = '', id = '') => `<div class="sec-hd"><h2${id ? ` id="${id}"` : ''}>${h}${sub ? `<span class="sec-sub">${sub}</span>` : ''}</h2>${right}</div>`;
  function heroHtml(LL) {
    return `<section class="hero-editorial" aria-labelledby="hero-h"><div class="hero-video">
      <div class="hero-text"><p class="hero-kicker"><span class="hero-badge">CDPS-EMI ${LL('第 2 組', 'Group 2')}</span>#ASUS　#AI-PC　#Coopetition</p>
        <h1 id="hero-h">${esc(t('site_name'))}</h1>
        <p>${LL('用可追溯的公開證據，從華碩的角度看平台、競品與供應鏈怎麼變化，並比較前後差異，支援華碩台灣筆電與 AI PC 策略判斷。', 'Traceable public evidence, read from ASUS\'s side: how platforms, rivals and the supply chain move over time, to support ASUS\'s Taiwan laptop and AI PC strategy.')}</p></div>
      <div class="hero-media"><div class="hero-media-caption"><b>${LL('兩分鐘專題影片', 'Two-minute project video')}</b></div>
        <video class="project-video" controls preload="none" poster="./media/g2-project-video-v6-poster.jpg" src="./media/g2-project-video-v6.mp4"></video></div></div></section>`;
  }
  function aboutIntro(LL) {
    const A = ABOUT, en = I18N.lang === 'en';
    return `${heroHtml(LL)}
      <section class="sec about" aria-labelledby="about-h">${secHd(LL('企業背景與研究範疇', 'About ASUS & research scope'), 'Research Context', '', 'about-h')}
        <div class="ctx-grid">${A.scope.map(([kz, ke, hz, he, bz, be], i) => `<div class="ctx-item"><span class="bignum">0${i + 1}</span><span class="ctx-k">${esc(LL(kz, ke))}</span><h3>${esc(LL(hz, he))}</h3><p>${esc(LL(bz, be))}</p></div>`).join('')}</div></section>
      <section class="sec about">${secHd(LL('系統運作架構', 'How the system works'), 'System Architecture')}
        <div class="ctx-grid four">${A.pipeline.map(([hz, he, bz, be, tech], i) => `<div class="ctx-item"><span class="bignum">0${i + 1}</span><h3>${esc(LL(hz, he))}</h3><p>${esc(LL(bz, be))}</p><code class="tech">${esc(en ? tech.replace(/（.*）/, ' · key isolation') : tech.replace(/（.*）/, ' · 金鑰隔離'))}</code></div>`).join('')}</div></section>`;
  }
  function aboutOutro(LL) {
    const A = ABOUT, en = I18N.lang === 'en';
    return `
      <section class="sec about" aria-labelledby="team-h">${secHd(LL('認識我們的小組', 'Meet the team'), LL('CDPS-EMI 第 2 組｜5 位成員（可左右滑動）', 'CDPS-EMI Group 2 · 5 members (swipe)'), `<div class="team-nav noprint"><button type="button" class="team-arrow" data-team="-1" aria-label="${LL('往左滑動', 'Scroll left')}">←</button><button type="button" class="team-arrow" data-team="1" aria-label="${LL('往右滑動', 'Scroll right')}">→</button></div>`, 'team-h')}
        <div class="team-row" id="team-rail">${A.team.map(([nz, key, ne, rz, re, cz, ce, fz, fe, url], i) => { const [lead, role] = LL(rz, re).includes(LL('｜', ' · ')) && i === 0 ? LL(rz, re).split(LL('｜', ' · ')) : ['', LL(rz, re)]; return `<article class="team-card"><div class="team-head"><img class="team-avatar" src="./media/team-${key}.jpg" alt="${esc(en ? ne : nz)}" width="56" height="56" loading="lazy"><div><h3>${esc(en ? ne : nz)}${lead ? ` <span class="st">${esc(lead)}</span>` : ''}</h3><div class="k-s">${esc(role)}</div></div></div>
          <div class="team-block"><h4>${LL('角色與分工', 'Role & contributions')}</h4><ul class="team-list">${LL(cz, ce).split(/；|(?<=\.)\s+(?=[A-Z])/).filter(Boolean).map(x => `<li>${esc(x.replace(/。$/, ''))}</li>`).join('')}</ul></div>
          <div class="team-block team-reflect"><h4>${LL('學期心得與收穫', 'Semester reflection')}</h4><p>${esc(LL(fz, fe))}</p></div>
          <a class="team-video-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">▶ ${LL('個人介紹影片', 'Personal intro video')} ↗</a></article>`; }).join('')}</div></section>
      <section class="sec about">${secHd(LL('AI 協作揭露與研究透明', 'AI use & research transparency'), 'Transparency')}
        <div class="grid3">${A.ai.map(([hz, he, bz, be]) => `<div class="about-card"><h3>${esc(LL(hz, he))}</h3><p>${esc(LL(bz, be))}</p></div>`).join('')}</div></section>`;
  }

  // ---------------- HOME (W01) ----------------
  async function home() {
    const [ev, reps, cov] = await Promise.all([D.file('events/all.json'), D.file('reports/index.json'), D.file('coverage.json')]);
    const evMap = new Map(ev.evidence_refs.map(r => [r.evidence_id, r]));
    const nSrc = cov.records.sources_by_month.reduce((s, r) => s + r.n, 0);
    // Honest counts: what is actually used and how far it is checked, not just how much was collected.
    const LL = (zh, en) => (I18N.lang === 'en' ? en : zh);
    const cited = new Set(ev.records.flatMap(e => e.source_ids || [])).size;
    const nRev = ev.records.filter(e => ['reviewed', 'accepted', 'approved', 'verified'].includes(e.review_status)).length;
    const nAi = ev.records.filter(e => e.origin === 'role1_v2' && !['reviewed', 'accepted', 'approved', 'verified'].includes(e.review_status)).length;
    const nHist = ev.records.length - nRev - nAi;
    const nStock = cov.records.metrics.filter(r => r.metric_id === 'stock_close').reduce((s, r) => s + r.n, 0);
    const nFin = cov.records.metrics.reduce((s, r) => s + r.n, 0) - nStock;
    // Home = the executive dashboard (Owner 12/10), then data status and the team video.
    const extras = `
      <section class="sec">${secHd(t('data_status'), 'Data Status', `<span class="meta">${siteUpd()} · ${t('data_through')} ${esc(IDX.as_of)}</span>`)}
        <div class="grid3">
          <div class="stat"><b>${cited}</b>${LL('已被事件引用的來源', 'Sources cited by events')}<span class="k-s">${LL(`共收集 ${nSrc} 筆`, `of ${nSrc} collected`)}</span></div>
          <div class="stat"><b>${ev.records.length}</b>${LL('研究事件', 'Research events')}<span class="k-s">${LL(`歷史整理 ${nHist} · AI 新聞抽取 ${nAi} · 引文皆與原文逐字比對${nRev ? ` · 人工抽審進行中，研究員已確認 ${nRev} 則` : '，分類待研究員確認'}`, `curated ${nHist} · AI-extracted ${nAi} · every quote matched word-for-word to its source${nRev ? ` · human spot-check in progress, ${nRev} confirmed by researchers` : '; labels await researcher confirmation'}`)}</span></div>
          <div class="stat"><b>${nFin}</b>${LL('營收、毛利與匯率數據', 'Revenue, margin and FX data points')}<span class="k-s">${LL(`另有每日股價 ${nStock} 筆`, `plus ${nStock} daily stock closes`)}</span></div></div>
        <p class="note method">${t('sample_note')}</p></section>
      ${aboutOutro(LL)}`;
    await overview({ extras, intro: aboutIntro(LL) });
    const rail = document.getElementById('team-rail');
    document.querySelectorAll('[data-team]').forEach(b => { b.onclick = () => rail.scrollBy({ left: +b.dataset.team * (rail.querySelector('.team-card')?.offsetWidth + 18 || 300), behavior: 'smooth' }); });
  }

  // ---------------- ASUS's value net: one standard for "how close is this news to ASUS" ----------------
  // Closeness comes from the latest value-net snapshot (B02): a company with an evidenced tie to ASUS is "close".
  let TIES = null;
  async function loadTies() {
    if (TIES) return TIES;
    const m = new Map();
    try {
      const { env } = await relEnv(IDX.as_of, null);
      for (const r of env.records || []) {
        const a = r.at_as_of; if (!a || a.observation_status === 'unsupported') continue;
        const o = r.party_a === 'asus' ? r.party_b : r.party_b === 'asus' ? r.party_a : null; if (!o) continue;
        const x = m.get(o) || { coop: false, comp: false, n: 0 };
        x.coop ||= a.cooperation_state === 'supported'; x.comp ||= a.competition_state === 'supported'; x.n++;
        m.set(o, x);
      }
    } catch { /* no value net available: every company counts as "other" */ }
    return (TIES = m);
  }
  const tieWord = x => x.coop && x.comp ? (I18N.lang === 'en' ? 'partner & rival' : '合作＋競爭') : x.coop ? (I18N.lang === 'en' ? 'partner' : '合作') : (I18N.lang === 'en' ? 'rival' : '競爭');
  const tiesOrdered = () => [...(TIES || new Map())].sort((a, b) => (+(b[1].coop && b[1].comp) - +(a[1].coop && a[1].comp)) || b[1].n - a[1].n);
  function tierOf(e) {
    const ps = [...(e.actors || []), ...(e.targets || [])].filter(p => p !== 'asus');
    const close = ps.find(p => TIES?.has(p));
    if (close) return { tier: 'close', who: close };
    if (ps.length || ['competitor', 'complementor', 'supplier', 'customer'].includes(e.primary_role)) return { tier: 'other' };
    if (e.primary_role === 'asus' || (e.actors || []).includes('asus')) return { tier: 'asus' };
    return { tier: 'env' };
  }
  function tierTag(e) {
    if (!TIES) return '';
    const x = tierOf(e);
    const zhen = { close: ['價值網緊密', 'Close in value net'], other: ['其他業者', 'Other companies'], env: ['產業大環境', 'Wider environment'], asus: ['華碩自己', 'ASUS itself'] }[x.tier];
    const lab = zhen[I18N.lang === 'en' ? 1 : 0];
    return `<span class="tag${x.tier === 'close' ? ' on' : ''}">${esc(lab)}${x.who ? `${I18N.lang === 'en' ? ': ' : '：'}${esc(pname(x.who))}（${esc(tieWord(TIES.get(x.who)))}）` : ''}</span>`;
  }

  // ---------------- TODAY'S INTEL (W02) ----------------
  // 今日情報: three plain single-choice rows (how much / whose news / when), the rest under "more filters".
  async function intel() {
    const [ev] = await Promise.all([D.file('events/all.json'), loadTies()]);
    const evMap = new Map(ev.evidence_refs.map(r => [r.evidence_id, r]));
    const s = state.intel;
    const LL = (zh, en) => (I18N.lang === 'en' ? en : zh);
    // Only two choices on this page (Owner 12/9): how close to ASUS, and when. No other filters.
    Object.assign(s, { roles: [], actor: '', cat: '', q: '' });
    if (!['1', '7', '30'].includes(s.span)) s.span = '7';
    if (s.span !== 'custom') { s.to = IDX.as_of; s.from = addDays(IDX.as_of, -(+s.span - 1)); }
    // One standard only: how close the company in the news is to ASUS in ASUS's value net.
    const LEVELS = [['close', LL('價值網緊密', 'Close to ASUS'), ['close']], ['close_other', LL('緊密＋其他業者', 'Close + other companies'), ['close', 'other']], ['all', LL('全部', 'Everything'), ['close', 'other', 'env', 'asus']]];
    const level = LEVELS.some(x => x[0] === s.tier) ? s.tier : 'close';
    const tiers = LEVELS.find(x => x[0] === level)[2];
    const SPANS = [['1', LL('今天', 'Today')], ['7', LL('近 7 天', 'Last 7 days')], ['30', LL('近 30 天', 'Last 30 days')]];
    const f = { roles: s.roles, actors: s.actor ? [s.actor] : [], categories: s.cat ? [s.cat] : [], from: s.from, to: s.to, q: s.q };
    const rows = D.groupStories(D.filterEvents(ev.records, f).filter(e => tiers.includes(tierOf(e).tier)).slice().sort((x, y) => String(y.stat_date).localeCompare(String(x.stat_date))));
    const seg = (key, opts, cur, label, hint) => `<div class="seg-row"><span class="seg-l">${esc(label)}</span><div class="seg" role="radiogroup" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === cur}" class="${v === cur ? 'on' : ''}" data-seg="${key}" data-v="${v}">${esc(l)}</button>`).join('')}</div>${hint ? `<span class="seg-h">${hint}</span>` : ''}</div>`;
    const summary = `${LL('共', '')} <b>${rows.length}</b> ${LL('則', 'items')}：${esc(SPANS.find(x => x[0] === s.span)[1])} · ${esc(LEVELS.find(x => x[0] === level)[1])}`;
    // group by day
    const days = [...new Set(rows.map(e => e.stat_date || ''))];
    const STK = ['asus', 'acer', 'msi', 'intel', 'amd', 'qualcomm', 'microsoft', 'nvidia'];
    const stk = (await Promise.all(STK.map(p => D.file(`metrics/stock_close/${p}.json`).catch(() => null)))).map((f, i) => {
      const r = f?.records?.[0], pts = r?.points || []; if (pts.length < 2) return null;
      const a = pts.at(-1), b = pts.at(-2);
      return { id: STK[i], sym: String(r.metric_definition || '').split(/\s/)[0], close: a.value, chg: (a.value / b.value - 1) * 100, day: a.period_end, unit: r.unit };
    }).filter(Boolean);
    main.innerHTML = `<section class="sec"><div class="page-hd"><h1>${t('nav_intel')} <span class="dot">·</span> ${esc(IDX.as_of)}</h1><p class="meta">${t('data_through')} ${esc(IDX.as_of)} · ${siteUpd()}</p></div>
      ${stk.length ? `${secHd(LL('追蹤企業股價', 'Tracked share prices'), LL('收盤價，不代表 PC 業務', 'closing price, not PC business'))}<div class="stock-row">${stk.map(x => `<div class="stock"><div class="stock-n"><b>${esc(pname(x.id))}</b><span>${esc(x.sym)}</span></div><div class="stock-p"><strong>${fmtN(x.close, 2)}</strong><span class="${x.chg > 0 ? 'up' : x.chg < 0 ? 'down' : ''}">${x.chg > 0 ? '+' : ''}${x.chg.toFixed(2)}%</span></div><div class="stock-d">${LL('收盤日', 'Close')}${col()}${esc(x.day)}</div></div>`).join('')}</div>` : ''}
      <div class="panel noprint intel-f">
        ${seg('level', LEVELS.map(x => [x[0], x[1]]), level, LL('和華碩多近', 'How close to ASUS'))}
        ${seg('span', SPANS, s.span, LL('時間', 'When'), '')}
      </div>
      <p class="intel-sum">${summary}</p>
      <div id="intel-list">${rows.length ? days.map(d => `<h3 class="day">${esc(d || t('no_date'))}</h3>${rows.filter(e => (e.stat_date || '') === d).map(e => eventRow(e, evMap)).join('')}`).join('') : `<p class="empty">${collected(s.from, s.to, await D.file('coverage.json')) ? t('zero') : t('not_collected')}</p>`}</div>
      <p class="note method">${t('count_note')}</p></section>`;
    main.querySelectorAll('[data-seg]').forEach(b => b.onclick = () => {
      const v = b.dataset.v;
      if (b.dataset.seg === 'level') s.tier = v;
      else s.span = v;
      intel();
    });
  }

  // ---------------- RESEARCH (W03, B01–B07) ----------------
  function nearestPoint(date) { const pts = (IDX.all_points || IDX.points).filter(p => p <= date); return pts.length ? pts[pts.length - 1] : null; }
  async function relEnv(as_of, compare_to) {
    if (D.api()) return { env: await D.q('relationships', { as_of, compare_to }), note: '' };
    const p = nearestPoint(as_of) || IDX.points[0];
    const r = IDX.relationships.find(x => x.as_of === p && x.compare_to === (compare_to || null)) || IDX.relationships.find(x => x.as_of === p);
    return { env: await D.file(r.file), note: p !== as_of ? (I18N.lang === 'en' ? `Showing the nearest exported point: ${p}` : `顯示最接近的時點${col()}${p}`) : '' };
  }
  async function pointFile(kind, as_of) { const p = D.api() ? null : (nearestPoint(as_of) || IDX.points[0]); return D.api() ? D.q(kind === 'parts' ? 'game_changes' : 'factors', { as_of }) : D.file(`${kind}/${p}.json`); }

  // ---------------- RESEARCH: dashboard first, then one facet at a time (Insight First, Progressive Disclosure) ----------------
  const EN = () => I18N.lang === 'en';
  const SEP = () => (EN() ? ', ' : '、'), SEMI = () => (EN() ? '; ' : '；');
  const L = (zh, en) => (EN() ? en : zh);
  const FACETS = [
    ['actions', 'b01', ['誰在 AI PC 上最積極？各家的行動重心如何隨時間移動？', 'Who is most active in AI PC, and how does each company\'s focus shift over time?']],
    ['valuenet', 'b02', ['華碩與平台、晶片、品牌對手的合作與競爭關係如何演變？', 'How do ASUS\'s cooperation and competition ties with platforms, chips and rival brands evolve?']],
    ['mcrs', 'b03', ['華碩與宏碁、微星在 AI PC 產品與資源上有多相似？', 'How similar are ASUS, Acer and MSI in AI PC products and resources?']],
    ['amc', 'b04', ['誰先出手、誰跟進？跟進花了多久？', 'Who moved first, who followed, and how long did it take?']],
    ['parts', 'b05', ['AI PC 的遊戲規則在什麼時候、被誰改變？', 'When, and by whom, were the rules of the AI PC game changed?']],
    ['value', 'b06', ['競合事件之後，營收與市值有什麼變化？', 'What happened to revenue and market value after coopetition events?']],
    ['pestel', 'b07', ['哪些外部環境因素正在影響 AI PC 競合？', 'Which external factors are shaping AI PC coopetition?']],
  ];
  const FOCUS = ['asus', 'acer', 'msi', 'lenovo', 'microsoft', 'intel', 'amd', 'qualcomm', 'nvidia'];
  const PARTS_ACT = { P: ['參與者', 'Players'], A: ['附加價值', 'Added value'], R: ['規則', 'Rules'], T: ['戰術', 'Tactics'], S: ['範圍', 'Scope'] };
  const lastN = (d, n) => addDays(d, -n);
  const yearsOf = () => IDX.years.map(String);
  // Dashboard cards open their detail in place on the home page (Owner 12/10), not on a separate page.
  const facetHref = k => `#/home?f=${k}`;
  async function loadCore() {
    const [ev, amc, cov, reps] = await Promise.all([D.file('events/all.json'), D.file('amc/all.json'), D.file('coverage.json'), D.file('reports/index.json')]);
    const parts = await pointFile('parts', IDX.as_of);
    return { ev, amc, cov, reps, parts };
  }
  const datedChanges = parts => parts.records.filter(r => r.effective_date || /^\d{4}-\d{2}-\d{2}/.test(String(r.observed_at || ''))).map(r => ({ ...r, date: String(r.effective_date || r.observed_at).slice(0, 10) })).sort((a, b) => b.date.localeCompare(a.date));
  const actorsOf = e => [...new Set([...(e.actors || []), ...(e.targets || [])])];
  // Collection changed in 2026-11 (daily news feed); earlier years are curated historical evidence. Counts across that line are not like-for-like.
  const SAMPLE_NOTE = () => L('2023–2025 為人工回補的歷史證據，2026-11 起加入每日新聞收集；跨期比較的是「已收錄的行動」，不是實際行動總量。', '2023–2025 is curated historical evidence; daily news collection started in 2026-11. Cross-period comparisons show recorded actions, not total activity.');

  // Every facet page: findings first (lead), one main chart, everything else under "see more".
  const lead = (items, scope) => `<section class="lead" aria-label="${L('重點', 'Key points')}"><h3>${L('重點', 'Key points')}</h3><ul>${items.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>${scope ? `<p class="scope">${scope}</p>` : ''}</section>`;
  // Charts that matter are shown directly; only long lists stay under "see more".
  const shown = (_title, html) => html;
  const more = (title, html, open = false) => `<details class="panel more"${open ? ' open' : ''}><summary>${L('看更多', 'See more')}${col()}${esc(title)}</summary>${html}</details>`;
  // Charts drawn inside a closed <details> have no size until opened.
  const bindMore = host => host.querySelectorAll('details.more').forEach(d => d.addEventListener('toggle', () => d.querySelectorAll('.chart').forEach(c => echarts.getInstanceByDom(c)?.resize())));
  const B = x => `<b>${x}</b>`;

  async function research() {
    const sub = state.rsub;
    if (!sub || !FACETS.some(f => f[0] === sub)) return researchIndex();
    const f = FACETS.find(x => x[0] === sub);
    main.innerHTML = `<section class="sec"><div class="crumbs noprint"><a class="link" href="#/home">← ${L('回競合儀表板', 'Back to dashboard')}</a></div>
      <div class="sec-hd"><h2>${t(f[1])}</h2><span class="meta">${t('data_through')} ${esc(IDX.as_of)}</span></div>
      <div id="facet"></div></section>`;
    const host = main.querySelector('#facet');
    await ({ actions: fActions, valuenet: fValueNet, mcrs: fMcrs, amc: fAmc, parts: fParts, value: fValue, pestel: fPestel })[sub](host);
    bindMore(host);
  }

  // ---------- overview ----------
  // ---------- overview: executive dashboard ----------
  // Each card answers one question an ASUS executive asks, compares ASUS with peers on facts only (no scores),
  // and names the framework it comes from. Calculation rules: SPEC 附錄 B.12.
  const PEERS = ['asus', 'acer', 'msi'];
  const PLATFORMS = ['intel', 'amd', 'qualcomm', 'nvidia', 'microsoft'];
  const fmtN = (v, d = 1) => (v == null ? '—' : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString());
  const sgn = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${fmtN(v)}`);
  // Latest period where every peer has a value, so the comparison is like-for-like.
  function commonLatest(env, ids, upTo) {
    const by = Object.fromEntries(ids.map(p => [p, new Map((env?.records.find(s => s.participant_id === p)?.points || []).filter(x => x.value != null && (!upTo || x.period_end <= upTo)).map(x => [x.period_end.slice(0, 7), x.value]))]));
    const periods = [...by[ids[0]].keys()].filter(k => ids.every(p => by[p].has(k))).sort();
    const last = periods.at(-1), prev = periods.at(-2);
    return last ? { period: last, prevPeriod: prev, v: Object.fromEntries(ids.map(p => [p, by[p].get(last)])), pv: Object.fromEntries(ids.map(p => [p, prev ? by[p].get(prev) : null])), hist: periods.slice(-12).map(k => [k, Object.fromEntries(ids.map(p => [p, by[p].get(k)]))]) } : null;
  }
  const rankWord = (v, ids, key = 'asus') => {
    const vals = ids.map(p => v[p]).filter(x => x != null); if (vals.length < 2 || v[key] == null) return '';
    const r = vals.filter(x => x > v[key]).length;
    const tie = ids.filter(p => p !== key && v[p] === v[key]).map(pname);
    if (tie.length) return r === 0 ? L(`與${tie.join(SEP())}並列最高`, `tied highest with ${tie.join(', ')}`) : L(`與${tie.join(SEP())}並列`, `tied with ${tie.join(', ')}`);
    return r === 0 ? L(`${vals.length} 家中最高`, `highest of ${vals.length}`) : r === vals.length - 1 ? L(`${vals.length} 家中最低`, `lowest of ${vals.length}`) : L(`${vals.length} 家中第 ${r + 1}`, `#${r + 1} of ${vals.length}`);
  };
  // "對華碩的意涵": fixed rules over the same numbers (no AI, no scores); worded as considerations. SPEC 附錄 B.13.
  const IMP = x => (x ? `<span class="imp"><b>${L('對華碩的意涵', 'For ASUS')}</b>${col()}${x}</span>` : '');
  const names = ps => ps.map(pname).join(SEP());
  const IMPL = {
    yoy: v => { const ahead = PEERS.filter(p => p !== 'asus' && v[p] > v.asus); return ahead.length ? L(`營收成長落後${names(ahead)}。月營收只有全公司總數，看不出是哪個事業拖累，要對照季報或法說會的產品別營收才能判斷。`, `Revenue growth trails ${names(ahead)}. Monthly revenue is company-wide only; check the product mix in quarterly results or investor calls to see why.`) : L('月營收只有全公司總數，看不出成長是否來自 AI PC，加碼前宜對照季報或法說會的產品別營收。', 'Monthly revenue is company-wide only, so it does not show whether growth comes from AI PCs; check the product mix in quarterly results before doubling down.'); },
    gm: v => { const ahead = PEERS.filter(p => p !== 'asus' && v[p] > v.asus); return ahead.length ? L(`毛利率低於${names(ahead)}；若要靠降價衝量，獲利空間比對手小。`, `Gross margin is below ${names(ahead)}; cutting price for volume leaves less profit room than rivals have.`) : L('毛利率領先同業，有空間用價格搶市占，或守住高價定位。', 'Margin leads peers: room to compete on price or hold a premium position.'); },
    stock: (chg, yoy) => { const vals = PEERS.map(p => chg[p]).filter(x => x != null); if (chg.asus == null) return ''; if (chg.asus <= Math.min(...vals)) return yoy && yoy.asus >= Math.max(...PEERS.map(p => yoy[p] ?? -Infinity)) ? L('營收成長最強，股價卻跌最多；股價也受大盤影響，原因要另外了解市場的看法。', 'Strongest growth but the weakest share price; prices also move with the market, so the reason needs separate checking.') : L('股價表現落後同業，值得了解市場的疑慮在哪。', 'Share price trails peers; worth understanding the market\'s concern.'); return chg.asus >= Math.max(...vals) ? L('市場評價優於同業。', 'The market rates ASUS above peers.') : L('股價表現居中。', 'Share price is mid-pack.'); },
    acts: (n, rival) => (n[rival] > n.asus ? L(`${pname(rival)}出手比華碩多，值得看它集中在哪一類動作。`, `${pname(rival)} moved more than ASUS; check what kind of moves.`) : L('華碩出手最多；下一步是讓這些動作變成看得出的差異，而不是比件數。', 'ASUS moves most; the next step is turning moves into visible differentiation, not counts.')),
    lane: (aw, both) => (aw ? (both * 2 >= aw ? L(`${aw} 週裡有 ${both} 週對手同週推產品，發表時間拉不開差距；差異要靠規格、價格或通路，也可以挑對手較少出手的時段。`, `Rivals launched in the same week in ${both} of ${aw} weeks, so timing gives no head start; differentiate on specs, price or channel, or pick quieter windows.`) : L(`${aw} 週裡只有 ${both} 週和對手撞期，華碩推產品的時間多半和對手錯開。`, `Only ${both} of ${aw} launch weeks overlapped with rivals; ASUS launches mostly fall in different weeks from rivals.`)) : ''),
    ties: both => (both.length ? L(`${names(both)}同時是夥伴也是對手：平台合作照做，但要保留自己的差異化（例如自家 AI 軟體與服務）。`, `${names(both)} is both partner and rival: keep cooperating on the platform while protecting ASUS's own differentiation (e.g. its AI software).`) : L('主要平台都是合作關係；維持多平台可降低對單一供應商的依賴。', 'Key platforms are all partners; staying multi-platform limits dependence on any one supplier.')),
    rules: ch => { const c = {}; ch.forEach(x => (x.actor_ids || []).filter(a => a !== 'asus').forEach(a => c[a] = (c[a] || 0) + 1)); const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]); return top.length ? L(`規則改變中最常出現的是${names(top)}；華碩宜及早拿到新平台資訊，搶首波產品。`, `${names(top)} appear most often in rule changes; get early platform access to be in the first wave.`) : ''; },
    amc: minLag => (minLag != null && minLag <= 7 ? L('平台發表後，最快當週就有品牌推出搭載機種；華碩宜與平台商同步發表，避免首波落後。', 'The fastest brand ships a model in the platform launch week; launch in step with platform vendors to avoid trailing.') : L('平台發表後，品牌推出搭載機種通常要數週以上。', 'Brands usually take weeks to ship models after a platform launch.')),
    pestel: d => (d ? (d === 'E' ? L('經濟面變化最多，留意對成本與定價的影響。', 'Economic factors move most; watch cost and pricing.') : L(`${t('dim_' + d)}面變化最多，留意對成本、定價或需求的影響。`, `${t('dim_' + d)} factors move most; watch cost, pricing or demand.`)) : ''),
  };
  // Owner 12/10: state ASUS relative to the peer average (Acer & MSI) so overall PC-cycle noise is filtered out.
  // Peer average = simple mean of the peers that have a number for the same period (n shown); percentage points.
  const REL = (v, w) => { const ps = PEERS.filter(p => p !== 'asus' && v[p] != null); if (v.asus == null || !ps.length) return ''; const avg = ps.reduce((a, p) => a + v[p], 0) / ps.length, d = v.asus - avg, up = d >= 0; return L(`${w[0]}${up ? w[1] : w[2]}同業（${names(ps)}）平均 ${fmtN(Math.abs(d))} 個百分點。`, `${w[3]} ${fmtN(Math.abs(d))} pt ${up ? 'above' : 'below'} the peer (${names(ps)}) average. `); };
  for (const [k, w] of [['yoy', ['營收年增率', '高於', '低於', 'Revenue YoY is']], ['gm', ['毛利率', '高於', '低於', 'Gross margin is']], ['stock', ['股價漲幅', '領先', '落後', 'Share-price change is']]]) { const f = IMPL[k]; IMPL[k] = (v, ...a) => { const r = f(v, ...a); return r ? REL(v, w) + r : r; }; }
  // V3-17: plain-language map from each theory to the charts that use it (shown on request only).
  const LENSES = () => [
    [L('Value Net 價值網', 'Value Net'), L('把華碩身邊的公司分成顧客、供應商、競爭者、互補者，看誰在合作、誰在競爭，以及關係怎麼變。', 'Places the companies around ASUS as customers, suppliers, competitors and complementors, and tracks who cooperates, who competes and how that changes.'), L('價值網、新平台誰先上', 'Value net, first on new platforms')],
    [L('PARTS 賽局', 'PARTS'), L('從參與者、附加價值、規則、戰術、範圍五個面向，看 AI PC 的競爭規則何時改變。', 'Looks at players, added value, rules, tactics and scope to see when the rules of AI PC competition change.'), L('遊戲規則', 'Rules of the game')],
    [L('MCRS 市場共同性 × 資源相似性', 'MCRS'), L('看各品牌賣的價位與用的資源（晶片、算力）有多重疊；越重疊，正面競爭越激烈。', 'How much brands overlap in price points and resources (chips, NPU); more overlap means more head-on rivalry.'), L('AI PC 佈局、價格帶、平台押注', 'AI PC line-up, price bands, platform bets')],
    [L('AMC 競爭動態', 'AMC'), L('看誰先出手、誰跟進、隔多久；出手越快、越常，對手越難反應。', 'Who moves first, who follows and how fast; faster and more frequent moves are harder to answer.'), L('對手動作、企業行動熱力圖、新平台首發速度', 'Rival moves, company-action heatmap, launch speed')],
    [L('PESTEL 總體環境', 'PESTEL'), L('政治、經濟、社會、科技、環境、法律六個外部面向的變化，影響成本、定價與需求。', 'Political, economic, social, technological, environmental and legal shifts that affect cost, pricing and demand.'), L('外部環境', 'External forces')],
    [L('經營績效', 'Operating results'), L('公開財報與股價：營收年增率、毛利率、股價漲跌，與宏碁、微星平均相比。', 'Public filings and share prices: revenue growth, gross margin and share price versus the Acer/MSI average.'), L('營收動能、獲利能力、市場評價', 'Revenue, profitability, market view')],
  ];

  // Monthly report as an executive BI page (Owner 12/10: charts, not walls of text). Built only from the report's
  // validated structured result; every line under a chart is a fixed rule over those numbers. Full text stays one click away.
  const PST = { observed_change: ['觀測到變化', 'Changed', '--rose'], last_known: ['沿用前期', 'Carried over', '--mute'], no_new_observation: ['本期無新觀測', 'Nothing new', '--line'], insufficient: ['證據不足', 'Insufficient', '--violet'] };
  const OBS = { observed: ['已觀測', 'observed'], possible: ['可能', 'possible'], unknown: ['未知', 'unknown'] };
  const CHG = { increased: ['上升', 'up'], decreased: ['下降', 'down'], no_observed_change: ['持平', 'no change'], unknown: ['無法比較', 'n/a'] };
  const HST = { tracking: ['追蹤中', 'Tracking', '--blue'], confirmed: ['已證實', 'Confirmed', '--teal'], refuted: ['已推翻', 'Refuted', '--rose'], closed_insufficient: ['證據不足結案', 'Closed: insufficient', '--mute'], withdrawn: ['撤回', 'Withdrawn', '--line'] };
  const FEAS = { supported: ['有證據支持', 'supported'], inferred: ['推論', 'inferred'], unknown: ['待驗證', 'unverified'] };
  const lw = (m, k) => (m[k] ? m[k][EN() ? 1 : 0] : k);
  // Value net in the classic Brandenburger–Nalebuff layout (as on the course site): customers on top, competitors left,
  // complementors right, suppliers below, ASUS in the middle. Each box lists who had evidence this month and how.
  function vnBoxes(nodes, edges, dimsOf) {
    const ROLE = { customer: ['顧客', 'Customers'], competitor: ['競爭者', 'Competitors'], complementor: ['互補者', 'Complementors'], supplier: ['供應商', 'Suppliers'] };
    const by = { customer: [], competitor: [], complementor: [], supplier: [] };
    for (const n of nodes) { if (n.id === 'asus') continue; const r = (n.roles || []).find(x => by[x]) || 'complementor'; by[r].push(n.id); }
    const edgeOf = id => edges.find(e => e.a === id || e.b === id);
    const item = id => { const e = edgeOf(id), dims = e ? dimsOf(e) : [], dashed = !e || e.line !== 'observed', comp = e && e.competition === 'observed', coop = e && (e.cooperation === 'observed' || e.dependence === 'observed');
      return `<div class="vn-item ${comp && !coop ? 'c' : comp ? 'cc' : 'p'}${dashed ? ' dashed' : ''}"><b>${esc(pname(id))}</b><span>${esc(dims.join(L('＋', ' + ')) || L('研究標記待確認', 'to be confirmed'))}</span></div>`; };
    const cell = r => `<div class="vn-cell vn-${r}"><h5>${esc(L(...ROLE[r]))}</h5>${by[r].length ? by[r].map(item).join('') : `<p class="vn-none">${L('本期未記錄', 'none recorded')}</p>`}</div>`;
    return `<div class="vn-box">${cell('customer')}${cell('competitor')}<div class="vn-core"><span>ASUS</span></div>${cell('complementor')}${cell('supplier')}</div>
      <p class="vn-legend"><span class="lg p"></span>${L('合作', 'cooperate')}<span class="lg c"></span>${L('競爭', 'compete')}<span class="lg cc"></span>${L('合作＋競爭', 'both')}<span class="lg d"></span>${L('虛線＝研究推論，待確認', 'dashed = inferred, to confirm')}</p>`;
  }
  async function reportDash(r) {
    const R = r.result || {}, res = R.result || {}, ch = R.charts || {}, d = res.deep || {}, md = EN() && r.en_markdown ? r.en_markdown : r.zh_markdown || '';
    const tx = (o, k) => (EN() ? o?.[k.replace(/_zh$/, '_en')] || o?.[k] : o?.[k]) || '';
    const monthEnd = `${r.month}-${String(new Date(+r.month.slice(0, 4), +r.month.slice(5, 7), 0).getDate()).padStart(2, '0')}`;
    const facNames = await D.file(`factors/${monthEnd}.json`).then(f => Object.fromEntries(f.records.map(x => [x.factor_id, EN() ? x.name_en : x.name_zh]))).catch(() => ({}));
    const edges = ch.value_net?.edges || [], events = ch.timeline?.data || [], pest = res.pestel || [], hyps = res.hypotheses || [];
    const changed = pest.filter(p => p.state === 'observed_change');
    const hc = {}; hyps.forEach(h => { hc[h.status] = (hc[h.status] || 0) + 1; });
    const rev = (ch.revenue?.data || []).filter(x => x.yoy_pct != null);
    const tile = (n, lab, sub) => `<div class="stat"><b>${n}</b>${esc(lab)}${sub ? `<span class="dsub">${esc(sub)}</span>` : ''}</div>`;
    const imp = s => (s ? `<p class="rimp">${esc(s)}</p>` : '');
    const box = (id, title, body, s) => `<div class="rbox"><h4>${esc(title)}</h4>${body}${imp(s)}</div>`;
    // value net
    const dimsOf = e => ['competition', 'cooperation', 'dependence'].filter(k => e[k] === 'observed').map(k => ({ competition: L('競爭', 'compete'), cooperation: L('合作', 'cooperate'), dependence: L('依賴', 'depend') })[k]);
    const cmpPrev = e => (Object.values(e.change || {}).some(v => v && v !== 'unknown') ? Object.entries(e.change).filter(([, v]) => v !== 'unknown').map(([k, v]) => `${({ competition: L('競爭', 'competition'), cooperation: L('合作', 'cooperation'), dependence: L('依賴', 'dependence') })[k]}${L('', ' ')}${lw(CHG, v)}`).join(L('、', ', ')) : L('無前期可比', 'no comparable baseline'));
    const vnImp = edges.length ? edges.map(e => `${pname(e.b === 'asus' ? e.a : e.b)}${col()}${dimsOf(e).join(L('＋', ' + ')) || L('關係未證實', 'unverified')}${L('（', ' (')}${L('對照前期', 'vs previous')}${col()}${cmpPrev(e)}${L('）', ')')}`).join(L('；', '; ')) : '';
    // revenue
    const asusRev = rev.find(x => x.actor_id === 'asus'), peers = rev.filter(x => ['acer', 'msi'].includes(x.actor_id));
    const avg = peers.length ? peers.reduce((s, x) => s + x.yoy_pct, 0) / peers.length : null;
    const revImp = asusRev && avg != null ? L(`華碩 ${asusRev.month} 營收年增 ${asusRev.yoy_pct}%，比宏碁、微星平均${asusRev.yoy_pct >= avg ? '高' : '低'} ${Math.abs(asusRev.yoy_pct - avg).toFixed(1)} 個百分點（公司整體營收，非 PC 單項）。`, `ASUS ${asusRev.month} revenue ${asusRev.yoy_pct}% YoY, ${Math.abs(asusRev.yoy_pct - avg).toFixed(1)} pp ${asusRev.yoy_pct >= avg ? 'above' : 'below'} the Acer/MSI average (company-wide, not PC only).`) : '';
    // MCRS
    const mr = d.market_resource?.status === 'analyzed' ? d.market_resource : null;
    const mrOver = mr ? mr.dimensions.filter(x => x.value === 'overlap').length : 0;
    const amc = d.amc?.status === 'analyzed' ? d.amc : null;
    const opts = d.options || [];
    const html = `<div class="rdash">
      <div class="lead rhead"><p class="eyebrow">${L('本月結論', 'This month')}</p><h3>${esc(tx(d.answer, 'headline_zh'))}</h3>
        <p class="dsub">${L('研究問題', 'Question')}${col()}${esc(tx(res.selected_question, 'question_zh'))}</p></div>
      <div class="grid4">${tile(events.length, L('本月重要事件', 'Key events'), ch.timeline?.undated_count ? L(`${ch.timeline.undated_count} 件日期未知`, `${ch.timeline.undated_count} undated`) : '')}${tile(edges.length, L('價值網關係有新證據', 'Value-net ties with evidence'), edges.map(e => pname(e.b === 'asus' ? e.a : e.b)).join(SEP()))}${tile(`${changed.length}/${pest.length}`, L('外部因素有變化', 'External factors moving'), changed.map(p => facNames[p.factor_id] || p.factor_id).join(SEP()))}${tile(hc.tracking || 0, L('預期追蹤中', 'Expectations tracked'), hyps.length ? L(`共 ${hyps.length} 項`, `${hyps.length} total`) : '')}</div>
      <div class="rgrid">
        ${box('vn', L('價值網：本月誰跟華碩有關', 'Value net this month'), vnBoxes(ch.value_net?.nodes || [], edges, dimsOf), vnImp)}
        ${box('tl', L('重要行動時間軸', 'Key actions'), `<ol class="rtl">${events.map(e => `<li><span class="rd">${esc(e.date || L('日期未知', 'date unknown'))}</span><span class="rt">${esc(EN() ? e.topic_en || e.topic_zh : e.topic_zh)}</span><span class="dsub">${e.actors.map(a => esc(pname(a))).join(SEP())} · ${esc(lw({ announced: ['已宣布', 'announced'], occurred: ['已發生', 'occurred'], planned: ['計畫中', 'planned'] }, e.status))}</span></li>`).join('')}</ol>`, events.some(e => e.actors.includes('asus')) ? L(`${events.filter(e => e.actors.includes('asus')).length} / ${events.length} 件華碩直接參與。`, `ASUS is directly involved in ${events.filter(e => e.actors.includes('asus')).length} of ${events.length}.`) : '')}
        ${rev.length ? box('rev', L('營收年增率：華碩 vs 宏碁、微星', 'Revenue YoY: ASUS vs Acer, MSI'), `<div class="chart rchart" id="rd-rev"></div>`, revImp) : ''}
        ${box('pe', L('外部環境燈號（PESTEL）', 'External signals (PESTEL)'), `<div class="rpest">${pest.map(p => `<span class="pt" style="--c:var(${(PST[p.state] || PST.insufficient)[2]})" title="${esc(lw(PST, p.state))}">${esc(facNames[p.factor_id] || p.factor_id)}<i>${esc(lw(PST, p.state))}</i></span>`).join('')}</div>`, changed.length ? L(`本月有變化：${changed.map(p => facNames[p.factor_id] || p.factor_id).join(SEP())}；其餘沿用前期或本月無新資料。`, `Moving this month: ${changed.map(p => facNames[p.factor_id] || p.factor_id).join(', ')}.`) : L('本月沒有外部因素出現有證據的變化。', 'No evidenced external change this month.'))}
        ${mr ? box('mr', L(`與${pname(mr.party_b)}的重疊程度（MCRS）`, `Overlap with ${pname(mr.party_b)} (MCRS)`), `<div class="rpest">${mr.dimensions.map(x => `<span class="pt" style="--c:var(${x.value === 'overlap' ? '--rose' : '--teal'})">${esc(dimWord(x.axis, x.dimension))}<i>${x.value === 'overlap' ? L('重疊', 'overlap') : L('差異', 'difference')}</i></span>`).join('')}</div>`, L(`${mr.dimensions.length} 個面向中 ${mrOver} 個重疊${mrOver > mr.dimensions.length / 2 ? '，正面競爭程度高' : ''}。`, `${mrOver} of ${mr.dimensions.length} dimensions overlap.`)) : ''}
        ${amc ? box('amc', L(`${pname(amc.responder_id)}會不會反擊（AMC）`, `Will ${pname(amc.responder_id)} respond (AMC)`), `<div class="ramc">${[['awareness', L('察覺', 'Awareness')], ['motivation', L('動機', 'Motivation')], ['capability', L('能力', 'Capability')]].map(([k, lab]) => `<span class="pt" style="--c:var(${amc[k] === 'supported' ? '--rose' : amc[k] === 'inferred' ? '--violet' : '--line'})">${esc(lab)}<i>${esc(lw(FEAS, amc[k]))}</i></span>`).join('')}</div>`, [['awareness'], ['motivation'], ['capability']].every(([k]) => amc[k] !== 'unknown') ? L('察覺、動機、能力三項都有證據或推論，對手有條件回應。', 'Awareness, motivation and capability all present: a response is possible.') : L('三項條件未齊，回應可能性待觀察。', 'Not all three conditions are present.')) : ''}
        ${opts.length ? box('op', L('華碩可考慮的選項', 'Options for ASUS'), `<ul class="ropt">${opts.map(o => `<li><span class="st ${o.feasibility === 'supported' ? 't' : ''}">${esc(lw(FEAS, o.feasibility))}</span> ${esc(tx(o, 'option_zh'))}</li>`).join('')}</ul>`, L(`${opts.filter(o => o.feasibility === 'supported').length} / ${opts.length} 個選項有證據支持。`, `${opts.filter(o => o.feasibility === 'supported').length} of ${opts.length} options are supported by evidence.`)) : ''}
        ${hyps.length ? box('hy', L('過去預期驗證狀況', 'Earlier expectations'), `<div class="chart rchart s" id="rd-hy"></div>`, L(`${hyps.length} 項預期中，${hc.tracking || 0} 項仍在追蹤、${hc.confirmed || 0} 項證實、${hc.refuted || 0} 項推翻。`, `${hyps.length} expectations: ${hc.tracking || 0} tracking, ${hc.confirmed || 0} confirmed, ${hc.refuted || 0} refuted.`)) : ''}
      </div>
      <button class="link" id="rd-full" type="button">${L('看完整報告文字（研究員用）', 'Full report text (for researchers)')}</button></div>`;
    const mount = el => {
      const rv = el.querySelector('#rd-rev');
      if (rv) C.mount(rv, { animation: false, tooltip: { trigger: 'axis', valueFormatter: v => `${v}%` }, grid: { left: 60, right: 70, top: 20, bottom: 30 }, xAxis: { type: 'value', axisLabel: { formatter: '{value}%' } }, yAxis: { type: 'category', inverse: true, data: rev.map(x => pname(x.actor_id)) },
        series: [{ type: 'bar', barMaxWidth: 26, data: rev.map(x => ({ value: x.yoy_pct, itemStyle: { color: C.css(x.actor_id === 'asus' ? '--blue' : '--mute') } })), label: { show: true, position: 'right', formatter: '{c}%' },
          markLine: avg != null ? { symbol: 'none', lineStyle: { type: 'dashed', color: C.css('--mute') }, label: { position: 'start', formatter: L('宏碁、微星平均', 'Acer/MSI avg') }, data: [{ xAxis: +avg.toFixed(2) }] } : undefined }] });
      const hy = el.querySelector('#rd-hy');
      if (hy) { const ks = Object.keys(HST).filter(k => hc[k]); C.mount(hy, { animation: false, tooltip: {}, grid: { left: 10, right: 10, top: 10, bottom: 30 }, legend: { bottom: 0, textStyle: { color: C.css('--mute') } }, xAxis: { type: 'value', show: false, max: hyps.length }, yAxis: { type: 'category', data: [''], show: false },
        series: ks.map(k => ({ type: 'bar', stack: 'h', name: lw(HST, k), data: [hc[k]], barWidth: 28, itemStyle: { color: C.css(HST[k][2]) }, label: { show: true } })) }); }
      el.querySelector('#rd-full').onclick = () => openDrawer(`${t('reports')} · ${r.month}`, renderReport(md));
    };
    return { html, mount };
  }

  // Monthly report Markdown → readable HTML for the public site: no raw Markdown marks, no R1–R5 column,
  // research enums in plain words, long feed URLs shown as a short "來源" link (Owner 12/10).
  const REP_WORDS = { zh: { announced: '已宣布', occurred: '已發生', planned: '計畫中', overlap: '重疊', difference: '差異', supported: '有證據', inferred: '推論', unknown: '未知', possible: '可能', explicit: '明確', strong: '強', moderate: '中等', weak: '弱', global: '全球', 'market/geography': '市場：地區', 'market/product': '市場：產品', 'market/customer': '市場：顧客', 'market/price_band': '市場：價格帶', 'resource/platform_technology': '資源：平台技術', 'resource/brand': '資源：品牌', 'resource/product_capability': '資源：產品能力', 'resource/channel': '資源：通路', 'resource/supply_chain': '資源：供應鏈', 'market/channel': '市場：通路', 'display/chassis': '螢幕／機構', 'brand/thermal': '品牌／散熱', not_stated: '未說明', order_unknown: '先後未知', events_not_identified: '未辨識出事件', product_scope: '產品範疇' },
    en: { 'market/geography': 'market: geography', 'market/product': 'market: product', 'market/customer': 'market: customer', 'market/price_band': 'market: price band', 'resource/platform_technology': 'resource: platform technology', 'resource/brand': 'resource: brand', 'resource/product_capability': 'resource: product capability', 'resource/channel': 'resource: channel', 'resource/supply_chain': 'resource: supply chain', 'market/channel': 'market: channel', 'R5 cleared': '"evidence this period" cleared', not_stated: 'not stated', order_unknown: 'order unknown', events_not_identified: 'events not identified', product_scope: 'product scope' } };
  // MCRS axis/dimension in plain words; unknown dimensions still never show a raw code
  const DIMW = { product_capability: ['產品能力', 'product capability'], channel: ['通路', 'channel'], supply_chain: ['供應鏈', 'supply chain'], brand: ['品牌', 'brand'], platform_technology: ['平台技術', 'platform technology'], geography: ['地區', 'geography'], product: ['產品', 'product'], customer: ['顧客', 'customer'], price_band: ['價格帶', 'price band'] };
  function dimWord(axis, dim) { const W = REP_WORDS[EN() ? 'en' : 'zh'], k = `${axis}/${dim}`; if (W[k]) return W[k]; const a = axis === 'market' ? L('市場', 'market') : axis === 'resource' ? L('資源', 'resource') : String(axis || '').replace(/_/g, ' '); const d = DIMW[dim] ? DIMW[dim][EN() ? 1 : 0] : String(dim || '').replace(/_/g, ' '); return `${a}${col()}${d}`; }
  function renderReport(md) {
    const W = REP_WORDS[EN() ? 'en' : 'zh'], keys = Object.keys(W).sort((a, b) => b.length - a.length);
    const wre = new RegExp(`(^|[^A-Za-z_/])(${keys.map(k => k.replace(/[/]/g, '\\/')).join('|')})(?![A-Za-z_/])`, 'g');
    const inline = raw => raw.split(/(<https?:\/\/[^>\s]+>)/).map(seg => {
      const u = seg.match(/^<(https?:\/\/[^>\s]+)>$/); if (u) return ` <a href="${esc(u[1])}" target="_blank" rel="noopener">${L('來源', 'source')}</a>`;
      return esc(seg.replace(wre, (m, pre, k) => pre + W[k])).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[(C\d+(?:,\s*C\d+)*)\]/g, (m, c) => `<sup class="cite">${c.replace(/,\s*/g, '、')}</sup>`);
    }).join('');
    const lines = md.replace(/[，,]\s*(快照|snapshot)\s*snap:[\w:.-]+/g, '').replace(/（v\d+，新研究規則）|\s*\(v\d+, new research rules\)/g, '').split('\n'), out = []; let i = 0;
    while (i < lines.length) {
      const ln = lines[i];
      if (/^\|/.test(ln)) {
        const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = rows.filter(r => !/^\|[\s|:-]+\|$/.test(r)).map(r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
        const drop = new Set(cells[0].map((h, j) => (/R1\s*[–-]\s*R5/.test(h) ? j : -1)).filter(j => j >= 0));
        const keep = row => row.filter((_, j) => !drop.has(j));
        out.push(`<div class="scroll"><table class="mx rep"><tr>${keep(cells[0]).map(h => `<th>${inline(h)}</th>`).join('')}</tr>${cells.slice(1).map(r => `<tr>${keep(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table></div>`);
        continue;
      }
      if (/^\s*[-*] /.test(ln) || /^\d+\. /.test(ln)) {
        const ol = /^\d+\. /.test(ln), items = [];
        while (i < lines.length && (/^\s*[-*] /.test(lines[i]) || /^\d+\. /.test(lines[i]))) {
          const sub = /^\s+[-*] /.test(lines[i]), txt = inline(lines[i].replace(/^\s*(?:[-*]|\d+\.) /, ''));
          if (sub && items.length) items[items.length - 1].sub.push(txt); else items.push({ txt, sub: [] });
          i++;
        }
        out.push(`<${ol ? 'ol' : 'ul'}>${items.map(it => `<li>${it.txt}${it.sub.length ? `<ul>${it.sub.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</li>`).join('')}</${ol ? 'ol' : 'ul'}>`);
        continue;
      }
      const h = ln.match(/^(#{1,3}) (.*)/);
      if (h) out.push(h[1].length === 1 ? `<h4 class="rep-t">${inline(h[2])}</h4>` : h[1].length === 2 ? `<h4>${inline(h[2])}</h4>` : `<h5>${inline(h[2])}</h5>`);
      else if (/^> /.test(ln)) out.push(`<p class="note">${inline(ln.slice(2))}</p>`);
      else if (ln.trim()) out.push(`<p>${inline(ln)}</p>`);
      i++;
    }
    return `<div class="report">${out.join('')}</div>`;
  }
  // Glossary behind the ? on 競合研究 (Owner 12/17): textbook definitions of the frameworks only; no project examples.
  const GLOSSARY = () => [
    [L('競合（Coopetition）', 'Coopetition'), L('企業之間同時存在合作與競爭：一起把市場的餅做大時合作，分餅時競爭。', 'Firms cooperate and compete at the same time: they cooperate to make the pie bigger and compete to divide it.'), []],
    [L('價值網（Value Net）', 'Value Net'), L('Brandenburger 與 Nalebuff 在《競合策略》提出。以一家公司為中心，把和它有關的參與者分成四種角色；同一家公司可以同時扮演好幾種角色。', 'From Brandenburger and Nalebuff\'s "Co-opetition". With one firm at the centre, the players around it take four roles; one player can hold several roles at once.'), [
      [L('顧客（Customers）', 'Customers'), L('購買公司產品或服務的人或企業。', 'People or firms who buy the company\'s products or services.')],
      [L('供應商（Suppliers）', 'Suppliers'), L('提供公司所需資源的對象，例如零件、原料、人力與技術。', 'Those who provide the resources the company needs, such as parts, materials, labour and technology.')],
      [L('競爭者（Competitors）', 'Competitors'), L('顧客擁有它的產品時，會降低對你產品的評價；或供應商供應給它時，會較不願意供應給你。', 'A player is a competitor if customers value your product less when they have its product, or if suppliers find it less attractive to supply you when they also supply it.')],
      [L('互補者（Complementors）', 'Complementors'), L('顧客擁有它的產品時，會提高對你產品的評價；或供應商供應給它時，也更願意供應給你。', 'A player is a complementor if customers value your product more when they have its product, or if suppliers find it more attractive to supply you when they also supply it.')],
    ]],
    [L('PARTS', 'PARTS'), L('同樣出自《競合策略》，是改變賽局的五個要素；改變其中任何一項，賽局就跟著改變。', 'Also from "Co-opetition": the five elements of a game. Changing any one of them changes the game.'), [
      [L('P 參與者（Players）', 'P – Players'), L('賽局中有哪些參與者。加入或引進新參與者，會改變賽局。', 'Who is in the game. Entering, or bringing in new players, changes it.')],
      [L('A 附加價值（Added value）', 'A – Added value'), L('有你參與時的整體價值，減去沒有你時的整體價值。附加價值越高，議價力越強。', 'The value of the game with you in it minus its value without you. The more added value, the more bargaining power.')],
      [L('R 規則（Rules）', 'R – Rules'), L('賽局進行的規則，例如產業標準、合約條款、法規與慣例。', 'How the game is played, such as industry standards, contract terms, laws and customs.')],
      [L('T 戰術（Tactics）', 'T – Tactics'), L('用來改變其他參與者認知與預期的行動，例如發出訊號、承諾或刻意保持模糊。', 'Actions that shape other players\' perceptions and expectations, such as signalling, commitments or deliberate ambiguity.')],
      [L('S 範圍（Scope）', 'S – Scope'), L('賽局的邊界。可以把不同賽局連結起來，或切割開來。', 'The boundaries of the game. Games can be linked together or separated.')],
    ]],
    [L('MCRS 競爭者分析', 'MCRS competitor analysis'), L('陳明哲提出。用兩個面向判斷兩家公司的競爭程度：兩者都高，就是最直接的對手，也最可能互相出招。', 'By Ming-Jer Chen. Two dimensions judge how directly two firms compete: when both are high, they are the most direct rivals and the likeliest to act against each other.'), [
      [L('MC 市場共同性（Market Commonality）', 'MC – Market Commonality'), L('兩家公司在同一市場中重疊的程度，例如重疊的產品線、價位、客群與地區，以及這些市場對各自的重要性。', 'How much two firms overlap in the same markets, such as products, price ranges, customers and regions, and how important those markets are to each.')],
      [L('RS 資源相似性（Resource Similarity）', 'RS – Resource Similarity'), L('兩家公司擁有的資源在種類與數量上相似的程度，例如技術、通路、供應鏈與品牌。', 'How similar two firms\' resources are in type and amount, such as technology, channels, supply chain and brand.')],
    ]],
    [L('競爭動態（Competitive Dynamics）', 'Competitive dynamics'), L('陳明哲的競爭動態理論：把競爭看成一來一往的行動與回應。', 'Ming-Jer Chen\'s competitive dynamics: competition seen as a series of actions and responses.'), [
      [L('競爭行動（Competitive Action）', 'Competitive Action'), L('企業為了提升或防守市場地位而採取的具體、可觀察的行動，例如推出新產品、降價、結盟。', 'A specific, observable move a firm makes to improve or defend its position, such as a product launch, a price cut or an alliance.')],
      [L('競爭回應（Competitive Response）', 'Competitive Response'), L('對手針對某個競爭行動所做的反擊或跟進；看的是會不會回應、多快回應、怎麼回應。', 'A rival\'s counter-move or follow-up to a competitive action: whether, how fast and how it responds.')],
    ]],
    [L('AMC', 'AMC'), L('同樣出自競爭動態理論。一家公司出招後，對手必須三個條件都具備才會回應。', 'Also from competitive dynamics. After one firm acts, a rival responds only if all three conditions hold.'), [
      [L('A 察覺（Awareness）', 'A – Awareness'), L('對手是否注意到這個行動。', 'Whether the rival notices the action.')],
      [L('M 動機（Motivation）', 'M – Motivation'), L('對手是否有理由回應，例如這個行動威脅到它重要的市場。', 'Whether the rival has a reason to respond, e.g. the action threatens a market that matters to it.')],
      [L('C 能力（Capability）', 'C – Capability'), L('對手是否有足夠的資源與能力回應。', 'Whether the rival has the resources and ability to respond.')],
    ]],
    [L('價值創造與價值取得', 'Value creation and capture'), L('用來判斷一個策略最後帶來什麼結果。', 'Used to judge what a strategy finally delivers.'), [
      [L('價值創造（Value Creation）', 'Value Creation'), L('讓整塊餅變大：顧客願意付的價格與提供成本之間的差距變大。', 'Making the pie bigger: widening the gap between what customers will pay and what it costs to supply.')],
      [L('價值取得（Value Capture）', 'Value Capture'), L('在做大的餅中，自己實際分到多少，通常反映在價格、利潤與毛利率。', 'How much of the pie a firm actually keeps, usually seen in prices, profits and margins.')],
      [L('取捨（Trade-offs）', 'Trade-offs'), L('選擇做某件事，就必須放棄另一些選項；策略的本質在於選擇不做什麼。', 'Choosing one thing means giving up others; strategy is about choosing what not to do.')],
    ]],
    [L('PESTEL 總體環境分析', 'PESTEL analysis'), L('分析影響整個產業的六種外部因素。', 'Six kinds of outside forces that affect a whole industry.'), [
      [L('P 政治（Political）', 'P – Political'), L('政府政策、關稅、貿易與出口管制。', 'Government policy, tariffs, trade and export controls.')],
      [L('E 經濟（Economic）', 'E – Economic'), L('景氣、匯率、利率、原物料與零件價格。', 'Business cycle, exchange and interest rates, material and component prices.')],
      [L('S 社會（Social）', 'S – Social'), L('人口結構、生活與工作型態、消費習慣。', 'Demographics, lifestyles, ways of working, buying habits.')],
      [L('T 科技（Technological）', 'T – Technological'), L('新技術、研發與技術標準的變化。', 'New technology, R&D and changing technical standards.')],
      [L('E 環境（Environmental）', 'E – Environmental'), L('氣候、能源、碳排與回收要求。', 'Climate, energy, carbon and recycling requirements.')],
      [L('L 法律（Legal）', 'L – Legal'), L('法規，例如隱私、資安、反壟斷與消費者保護。', 'Law, such as privacy, security, antitrust and consumer protection.')],
    ]],
  ];
  const glossaryHtml = () => GLOSSARY().map(([h, intro, items]) => `<h4 class="gl-h">${esc(h)}</h4>${intro ? `<p class="gl-intro">${esc(intro)}</p>` : ''}${items.length ? `<dl class="lens">${items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}`).join('');
  async function researchIndex() {
    main.innerHTML = `<section class="sec"><div class="page-hd gl-wrap"><button type="button" class="gl-btn noprint" id="gl-open" aria-label="${L('名詞與理論說明', 'Glossary and frameworks')}" title="${L('名詞與理論說明', 'Glossary and frameworks')}">?</button><h1>${t('nav_research')}</h1><p class="meta">${L('每月研究結論；只公開經負責人核准的月報', 'Monthly findings; only owner-approved reports are public')} · ${t('data_through')} ${esc(IDX.as_of)}</p></div>
      <div id="r-reports"></div></section>`;
    main.querySelector('#gl-open').onclick = () => openDrawer(L('名詞與理論說明', 'Glossary and frameworks'), glossaryHtml());
    await reportsBlock(state.research.view === 'month' ? state.research : { view: 'cum' });
  }
  async function overview({ extras = '', intro = '' } = {}) {
    const { ev, parts, reps } = await loadCore();
    const recs = ev.records, asOf = IDX.as_of;
    const [yoyEnv, gmEnv, stocks, prod, npu, rel, fac] = await Promise.all([
      D.file('metrics/revenue_monthly_yoy_pct.json').catch(() => null), D.file('metrics/gross_margin_pct.json').catch(() => null),
      Promise.all(PEERS.map(p => D.file(`metrics/stock_close/${p}.json`).catch(() => null))),
      D.file('products/all.json').catch(() => null), D.file('products/platform_npu.json').catch(() => null), relEnv(asOf), pointFile('factors', asOf)]);
    const changes = datedChanges(parts);
    const rep = reps.records[0];
    const cards = [];
    const peerLine = (v, fmt) => PEERS.filter(p => p !== 'asus').map(p => `${esc(pname(p))} ${fmt(v[p])}`).join(' · ');
    // V3-17: performance cards draw the peer (Acer, MSI) average as a baseline
    const peerBase = v => { const ps = PEERS.filter(p => p !== 'asus' && v[p] != null); return ps.length ? ps.reduce((a, p) => a + v[p], 0) / ps.length : null; };
    const withBase = (o, base, unit = '') => (base == null ? o : { ...o, series: [{ ...o.series[0], markLine: { silent: true, symbol: 'none', lineStyle: { type: 'dashed', color: C.css('--mute') }, label: { show: false }, data: [{ yAxis: base }] } }] });
    const bars = (ids, vals, unit = '') => ({ tooltip: { show: false }, xAxis: { type: 'category', data: ids.map(pname), axisLabel: { fontSize: 11, color: C.css('--mute') }, axisLine: { show: false }, axisTick: { show: false } }, yAxis: { type: 'value', show: false },
      series: [{ type: 'bar', barMaxWidth: 26, data: ids.map((p, i) => ({ value: vals[i], itemStyle: { color: C.css(p === 'asus' ? '--blue' : '--line'), borderRadius: 4 } })), label: { show: true, position: 'top', fontSize: 11, color: C.css('--ink'), formatter: x => `${fmtN(x.value)}${unit}` } }] });

    // 1 Revenue momentum (monthly YoY, same month for all three)
    const yoy = commonLatest(yoyEnv, PEERS);
    if (yoy) cards.push({ k: 'value', m: 'revenue_monthly_yoy_pct', q: L('營收動能', 'Revenue momentum'), big: `${sgn(yoy.v.asus)}%`, sub: L(`月營收年增率 · ${yoy.period}`, `Monthly revenue YoY · ${yoy.period}`), cmp: `${peerLine(yoy.v, x => `${sgn(x)}%`)} · ${L('虛線＝同業平均', 'dashed = peer avg')} ${sgn(peerBase(yoy.v))}%`, rank: rankWord(yoy.v, PEERS), imp: IMPL.yoy(yoy.v), chart: withBase(bars(PEERS, PEERS.map(p => yoy.v[p]), '%'), peerBase(yoy.v), '%'), src: L('經營績效（公開財報）', 'Operating results (filings)') });
    // 2 Profitability (latest common quarter gross margin, change vs prior quarter)
    const gm = commonLatest(gmEnv, PEERS);
    if (gm) cards.push({ k: 'value', m: 'gross_margin_pct', q: L('獲利能力', 'Profitability'), big: `${fmtN(gm.v.asus)}%`, sub: L(`毛利率 · ${gm.period}，較上季 ${sgn(gm.pv.asus == null ? null : gm.v.asus - gm.pv.asus)} 個百分點`, `Gross margin · ${gm.period}, ${sgn(gm.pv.asus == null ? null : gm.v.asus - gm.pv.asus)} pt vs prior quarter`), cmp: `${peerLine(gm.v, x => `${fmtN(x)}%`)} · ${L('虛線＝同業平均', 'dashed = peer avg')} ${fmtN(peerBase(gm.v))}%`, rank: rankWord(gm.v, PEERS), imp: IMPL.gm(gm.v), chart: withBase(bars(PEERS, PEERS.map(p => gm.v[p]), '%'), peerBase(gm.v), '%'), src: L('經營績效（公開財報）', 'Operating results (filings)') });
    // 3 Market view (3-month share price change)
    // Owner 12/15: three period rules. Events = one shared window (EV_DAYS); financials = latest period vs peers
    // (share price = latest close vs 12 months earlier); structure = cumulative to date. Every card states its period.
    // Owner 12/15 period rules: financials = monthly (latest published month, not waiting for our report; share price
    // over the last month; gross margin only exists per quarter); news events = this quarter to date (reset 1/1, 4/1,
    // 7/1, 10/1); everything else = this year to date (reset 1/1). Companies are compared within the same period.
    const yr = asOf.slice(0, 4), qStart = `${yr}-${String(Math.floor((+asOf.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`, yStart = `${yr}-01-01`;
    const fromEv = qStart, evLbl = L('本季累計', 'quarter to date'), yearAgo = yStart;
    const mStart = `${asOf.slice(0, 7)}-01`, from = lastN(mStart, 1); // last close before the month = month-to-date base
    const per = (a, b) => `${a}～${b}`;
    // Owner 12/15: periods read like "2026 年 11 月" / "2026 Q3"; the current month, quarter or year is a new period
    // that restarts from zero and is marked 累計中 until it ends.
    const qOf = ym => `${ym.slice(0, 4)} Q${Math.ceil(+ym.slice(5, 7) / 3)}`;
    const mOf = ym => (EN() ? `${ym.slice(0, 7)}` : `${ym.slice(0, 4)} 年 ${+ym.slice(5, 7)} 月`);
    const run = L('（累計中）', ' (to date)');
    const chg = Object.fromEntries(PEERS.map((p, i) => { const pts = (stocks[i]?.records[0]?.points || []).filter(x => x.value != null); const a = pts.filter(x => x.period_end <= from).at(-1), b = pts.at(-1); return [p, a && b ? (b.value / a.value - 1) * 100 : null]; }));
    if (chg.asus != null) cards.push({ k: 'value', m: 'stock_close', q: L('市場評價', 'Market view'), big: `${sgn(chg.asus)}%`, per: `${mOf(asOf)}${run}`, sub: L('本月股價漲跌', 'Share price, month to date'), cmp: `${peerLine(chg, x => `${sgn(x)}%`)} · ${L('虛線＝同業平均', 'dashed = peer avg')} ${sgn(peerBase(chg))}%`, rank: rankWord(chg, PEERS), imp: IMPL.stock(chg, yoy?.v), chart: withBase(bars(PEERS, PEERS.map(p => chg[p]), '%'), peerBase(chg), '%'), src: L('經營績效（股價）', 'Operating results (share price)') });
    // 4 Rival moves (company actions, last 90 days)
    const ACT = ['asus', 'acer', 'msi', 'lenovo'];
    const acts = recs.filter(e => e.event_nature === 'company_action' && (e.stat_date || '') >= fromEv && !NOT_ACTION.test(`${e.topic_zh || ''} ${e.topic_en || ''}`));
    const actN = Object.fromEntries(ACT.map(p => [p, acts.filter(e => (e.actors || []).includes(p)).length]));
    const topRival = ACT.filter(p => p !== 'asus').sort((a, b) => actN[b] - actN[a])[0];
    cards.push({ k: 'actions', q: L('對手動作', 'Rival moves'), big: `${actN.asus}`, per: `${qOf(asOf)}${run}`, sub: L('華碩 AI PC 行動（件）', 'ASUS AI PC actions'), cmp: ACT.filter(p => p !== 'asus').map(p => `${esc(pname(p))} ${actN[p]}`).join(' · '), imp: IMPL.acts(actN, topRival), rank: actN[topRival] > actN.asus ? L(`${pname(topRival)}出手比華碩多`, `${pname(topRival)} moved more than ASUS`) : L('華碩出手最多', 'ASUS moved most'), chart: bars(ACT, ACT.map(p => actN[p])), src: L('AMC 競爭動態', 'AMC competitive dynamics') });
    // 5 AI PC share + price bands (SPEC B.17; Taiwan models, one row per model; n shown, n<3 not compared)
    // 6 First to market on each new platform + platform mix (#10 folded in)
    const R17 = prod ? b17Rows(prod) : [];
    // year to date; when this year's Taiwan models are not built yet, the latest full year is shown and labelled so
    const yrN = y => R17.filter(r => r.inScope && r.pid === 'asus' && String(r.launch || '').startsWith(y)).length;
    const y17 = yrN(yr) >= MIN_N ? yr : [...new Set(R17.map(r => String(r.launch || '').slice(0, 4)).filter(Boolean))].sort().reverse().find(y => yrN(y) >= MIN_N) || yr;
    const per17 = y17 === yr ? `${L(`${yr} 年`, yr)}${run}` : L(`${y17} 年（${yr} 年機型資料建置中）`, `${y17} (${yr} models being built)`);
    const S17 = R17.length ? b17Stats(R17.filter(r => String(r.launch || '').startsWith(y17))) : null;
    // #6 exception: a new chip platform appears once or twice a year, so first-to-market counts every platform so far
    const S17all = R17.length ? b17Stats(R17) : null, perAll = L('2024 年起累計（新平台一年只有一兩個）', 'since 2024 (one or two new platforms a year)');
    if (S17 && S17.ins.length) {
      const bb = S17.brand, nTxt = p => bb[p].n >= MIN_N ? pctTxt(bb[p].share) : L('資料建置中', 'being built');
      cards.push({ k: 'mcrs', per: per17, q: L('AI PC 佈局', 'AI PC line-up'), big: bb.asus.n >= MIN_N ? pctTxt(bb.asus.share) : '–', sub: L('華碩 AI PC 中 Copilot+ 機種的佔比', 'Copilot+ share of ASUS AI PC models'),
        cmp: B17B.filter(p => p !== 'asus').map(p => `${esc(pname(p))} ${nTxt(p)}`).join(' · '), rank: '', imp: IMPL.b17share(S17),
        chart: bars(B17B, B17B.map(p => (bb[p].n >= MIN_N ? Math.round(bb[p].share) : null)), '%'), src: L('MCRS 市場共同性與資源相似性', 'MCRS market commonality & resource similarity') });
      const comp = S17all.plats.filter(p => p.comparable), first = comp.filter(p => p.cell.asus.rel === 0);
      cards.push({ k: 'mcrs', m: 'b17_first', per: perAll, who: '', q: L('新平台誰先上', 'First on new platforms'), big: comp.length ? `${first.length}/${comp.length}` : '–', sub: L('可比較的新平台中，華碩最快在台上市的平台數', 'comparable new platforms where ASUS was fastest to launch in Taiwan'),
        cmp: comp.map(p => `${esc(p.name)} ${L(`華碩第 ${p.cell.asus.d0} 天`, `ASUS day ${p.cell.asus.d0}`)}${p.cell.asus.rel === 0 ? L('（最快）', ' (fastest)') : L(`（晚 ${p.cell.asus.rel} 天）`, ` (+${p.cell.asus.rel} d)`)}`).join(' · ') || L('資料建置中', 'being built'),
        rank: '', imp: IMPL.b17lag(S17all), src: L('Value Net 價值網＋AMC 行動與回應', 'Value Net + AMC action–response') });
    }
    // 9 (shown after #6) Value Net: ASUS's chip-platform partners that rivals also use (B.15 rule; rival use = B.17 Taiwan models)
    const rr = rel.env.records;
    const tie = p => { const r = rr.find(x => [x.party_a, x.party_b].includes(p) && [x.party_a, x.party_b].includes('asus')); const s = r?.at_as_of; if (!s) return null; const co = s.cooperation_state === 'supported', cp = s.competition_state === 'supported'; return co && cp ? 'both' : co ? 'coop' : cp ? 'comp' : null; };
    const CHIPS = ['intel', 'amd', 'qualcomm'], partners = CHIPS.filter(p => ['coop', 'both'].includes(tie(p)));
    const rivalsOn = v => (S17 ? B17B.filter(b => b !== 'asus' && S17.brand[b].vend[v].n > 0) : []);
    const shared = partners.filter(v => rivalsOn(v).length), bothT = PLATFORMS.filter(p => tie(p) === 'both');
    if (partners.length) cards.push({ k: 'valuenet', per: per17, who: '', q: L('價值網', 'Value net'), big: `${shared.length}/${partners.length}`, sub: L('華碩的晶片平台夥伴中，對手也在用的家數', 'ASUS chip partners that rivals also use'),
      cmp: partners.map(v => `${esc(pname(v))}${col()}${rivalsOn(v).length ? esc(names(rivalsOn(v))) : L('對手未見', 'no rival')}`).join(' · '),
      rank: bothT.length ? L(`留意：${names(bothT)}同時是夥伴與對手`, `Watch: ${names(bothT)} both partner and rival`) : '',
      imp: (shared.length === partners.length ? L('對手用的是同一批晶片夥伴，平台本身拉不開差距，值得檢查設計、軟體與上市速度上的差異。', 'Rivals use the same chip partners, so the platform is not a differentiator; design, software and launch speed are. ') : L(`${names(partners.filter(v => !shared.includes(v)))}目前只見華碩採用，是可經營的差異。`, `Only ASUS is seen on ${names(partners.filter(v => !shared.includes(v)))}, a difference worth building on. `)) + (bothT.length ? IMPL.ties(bothT) : ''),
      chart: bars(partners, partners.map(v => rivalsOn(v).length)), src: L('Value Net 價值網', 'Value Net') });
    // 7 Rule changes (PARTS, last 180 days)
    const from365 = yearAgo, recentCh = changes.filter(c => c.date >= from365);
    const dimsN = Object.keys(PARTS_ACT).map(d => [d, recentCh.filter(c => c.parts_dimension === d).length]);
    cards.push({ k: 'parts', who: '', q: L('規則改變', 'Rule changes'), big: `${recentCh.length}`, per: `${L(`${yr} 年`, yr)}${run}`, sub: L('產業賽局轉折（次）', 'Game changes'), imp: IMPL.rules(changes.filter(c => c.date >= from365).length ? changes.filter(c => c.date >= from365) : changes), cmp: changes[0] ? `${recentCh.length ? L('最近', 'Latest') : L('今年尚無；上一次', 'None this year; last')} ${esc(changes[0].date)}${col()}${esc(clean(changes[0].current_state).slice(0, 40))}…` : '', rank: '', nochart: !recentCh.length,
      chart: { tooltip: { show: false }, xAxis: { type: 'category', data: dimsN.map(([d]) => PARTS_ACT[d][EN() ? 1 : 0]), axisLabel: { fontSize: 10, color: C.css('--mute') }, axisLine: { show: false }, axisTick: { show: false } }, yAxis: { type: 'value', show: false }, series: [{ type: 'bar', barMaxWidth: 22, data: dimsN.map(([, n]) => n), itemStyle: { color: C.css('--violet'), borderRadius: 4 }, label: { show: true, position: 'top', fontSize: 11 } }] }, src: L('PARTS 賽局理論', 'PARTS game theory') });
    // 8 External forces (PESTEL, last 90 days)
    const pg = pestelItems(recs, changes, fac).map(g => ({ ...g, recent: g.items.filter(i => String(i.date || '') >= fromEv) })).filter(g => g.recent.length).sort((a, b) => b.recent.length - a.recent.length);
    cards.push({ k: 'pestel', who: '', q: L('外部環境', 'External forces'), big: `${pg.length}/6`, per: `${qOf(asOf)}${run}`, sub: L('有變化的外部面向', 'dimensions moving'), cmp: pg.slice(0, 3).map(g => `${esc(t('dim_' + g.d))} ${g.recent.length}`).join(' · ') || L('期間內無新觀察', 'nothing new in this period'), rank: pg[0] ? `${L('最近', 'Latest')}${col()}${esc(String(I18N.D(pg[0].recent[0].text)).slice(0, 36))}` : '', imp: IMPL.pestel(pg[0]?.d), src: L('PESTEL 總體環境', 'PESTEL') });

    // Owner 12/15: the badge is the card's accumulation cycle: 每月更新 = counts restart on the 1st of each month (the past
    // month stays in the database), 每季 = restart on 1/1, 4/1, 7/1, 10/1, 每年 = restart on 1/1. Numbers are recomputed
    // at every 08:17 / 19:23 update. Rows: financials, events, structure.
    const CAD = { m: L('每月更新', 'Monthly'), q: L('每季更新', 'Quarterly'), y: L('每年更新', 'Yearly'), c: L('累計不歸零', 'Cumulative') };
    const cadOf = c => c.m === 'stock_close' || c.m === 'revenue_monthly_yoy_pct' ? 'm' : c.m === 'gross_margin_pct' || c.k === 'actions' || c.k === 'pestel' ? 'q' : c.m === 'b17_first' ? 'c' : 'y';
    const ORDER = ['stock_close', 'revenue_monthly_yoy_pct', 'gross_margin_pct', 'actions', 'pestel', 'parts', 'valuenet', 'mcrs', 'b17_first'];
    const ordOf = c => ORDER.indexOf(c.m && ORDER.includes(c.m) ? c.m : c.k);
    cards.forEach(c => {
      c.cad = cadOf(c);
      c.per ||= c.m === 'revenue_monthly_yoy_pct' ? (yoy?.period ? mOf(yoy.period) : '') : c.m === 'gross_margin_pct' ? (gm?.period ? qOf(gm.period) : '') : `${L(`${yr} 年`, yr)}${run}`;
    });
    cards.sort((a, b) => ordOf(a) - ordOf(b));
    main.innerHTML = `${intro}<section class="sec">
      ${secHd(L('華碩現在的位置', 'Where ASUS stands now'), L('華碩 AI PC 競合儀表板｜點選卡片看趨勢', 'ASUS AI PC coopetition dashboard · click a card'), `<button class="link lens-btn" id="ov-lens" type="button">${L('分析視角說明', 'Analysis lenses')}</button>`)}
      <p class="meta ov-meta">${t('data_through')} ${esc(asOf)} · ${L('華碩對照宏碁、微星', 'ASUS vs Acer and MSI')}</p>
      <p class="meta ov-cad">${L('第一排財務、第二排事件、第三排結構。右上角是累計週期：「每月更新」＝每月 1 日重新累積，上個月的數字保留在資料庫；每季、每年同理。數字每天 08:17、19:23 重算。', 'Rows: financials, events, structure. The badge is the accumulation cycle: Monthly restarts on the 1st (past months stay in the database); quarterly and yearly likewise. Numbers are recomputed at 08:17 and 19:23 Taipei.')}</p>
      <div class="dash">${cards.map((c, i) => `<a class="dcard${state.rsub === c.k ? ' on' : ''}" href="${state.rsub === c.k ? '#/home' : `${facetHref(c.k)}${c.m ? `&metric=${c.m}` : ''}`}" aria-expanded="${state.rsub === c.k}"><span class="dq">${esc(c.q)}<span class="dcad cad-${c.cad}">${esc(CAD[c.cad])}</span></span><span class="dbig">${c.who === '' ? '' : esc(pname('asus')) + ' '}<b>${c.big}</b></span><span class="dsub">${c.sub}</span><span class="dper">${L('資料期間', 'Period')}${col()}${esc(c.per)}</span>${c.rank ? `<span class="drank">${esc(c.rank)}</span>` : ''}${c.chart && !c.nochart ? `<div class="mini" id="dm-${i}" aria-hidden="true"></div>` : ''}<span class="dcmp">${c.cmp}</span>${c.imp ? `<span class="dimp">${esc(c.imp)}</span>` : ''}<span class="dsrc">${L('依據', 'Basis')}${col()}${esc(c.src)}</span></a>`).join('')}</div>
      
      <a class="facet agentcard" href="#/research"><b>${t('reports')}</b><span>${L('每月研究結論與圖表在「競合研究」。', 'Monthly findings and charts are under Coopetition Research.')}</span><span class="go">${L('看月報 →', 'Open →')}</span></a></section>${extras}`;
    const fsub = state.rsub && FACETS.find(f => f[0] === state.rsub);
    if (fsub) {
      // Full-screen sheet over the dashboard with a close button top-left (Owner 12/10); the URL stays on home.
      main.insertAdjacentHTML('beforeend', `<a class="hscrim noprint" href="#/home" aria-label="${L('收起', 'Close')}"></a><aside class="hfacet" id="home-facet" role="dialog" aria-modal="true" aria-labelledby="hf-h"><div class="hf-hd"><a class="hf-x noprint" id="hf-x" href="#/home" aria-label="${L('關閉，回儀表板', 'Close, back to dashboard')}">×</a><h2 id="hf-h">${t(fsub[1])}</h2><span></span></div><div id="facet"></div></aside>`);
      document.body.classList.add('hf-open');
      const host = main.querySelector('#facet');
      await ({ actions: fActions, valuenet: fValueNet, mcrs: fMcrs, amc: fAmc, parts: fParts, value: fValue, pestel: fPestel })[fsub[0]](host);
      bindMore(host);
      main.querySelector('#hf-x').focus({ preventScroll: true });
    }
    main.querySelector('#ov-lens').onclick = () => openDrawer(L('分析視角說明', 'Analysis lenses'), `<dl class="lens">${LENSES().map(([th, what, cards]) => `<dt>${esc(th)}</dt><dd>${esc(what)}</dd><dd class="lc">${L('對應', 'Used in')}${col()}${esc(cards)}</dd>`).join('')}</dl>`);
    cards.forEach((c, i) => c.chart && !c.nochart && C.mount(main.querySelector(`#dm-${i}`), { animation: false, grid: { left: 2, right: 2, top: 18, bottom: 20 }, ...c.chart }));
  }
  function clean(x) { return String(I18N.D(String(x || '').replace(/\*\*/g, '').replace(/^#+\s*/, '').trim()) || ''); }
  function turnCard(c, i) {
    return `<div class="turn"><div class="d"><span class="tag">${esc(PARTS_ACT[c.parts_dimension]?.[EN() ? 1 : 0] || c.parts_dimension)}</span> ${esc(c.date)} · ${esc(lbl(c.status))}</div>
      <div class="t">${esc(clean(c.current_state))}</div>${(c.actor_ids || []).length ? `<div class="d">${c.actor_ids.map(a => esc(pname(a))).join(SEP())}${c.actor_ids.includes('asus') ? ` <span class="st t">${L('華碩直接相關', 'involves ASUS')}</span>` : ''}</div>` : ''}
      <button class="link" data-turn="${esc(c.change_id)}">${t('evidence')}</button></div>`;
  }
  function bindTurns(el, env) { el.querySelectorAll('[data-turn]').forEach(b => b.onclick = () => { const r = env.records.find(x => x.change_id === b.dataset.turn); openDrawer(PARTS_ACT[r.parts_dimension]?.[EN() ? 1 : 0] || '', evidenceHtml(refsFor(r.evidence_ids, env))); }); }

  // ---------- facet: company actions (cross-company × cross-period) ----------
  // Leaks, spotted listings, reviews and benchmarks are reports about a product, not something the company did.
  const NOT_ACTION = /曝光|評測|開箱|實測|跑分|Geekbench|leak|spotted|review|hands-on|benchmark|tested|listing/i;
  async function fActions(host) {
    const s = state.fa ||= { gran: 'year', cat: '', comps: ['asus', 'acer', 'msi', 'lenovo'], actionsOnly: true, mode: 'share', sel: null };
    const ev = await D.file('events/all.json'); const evMap = new Map(ev.evidence_refs.map(r => [r.evidence_id, r]));
    const ttl = e => `${e.topic_zh || ''} ${e.topic_en || ''}`;
    const keyOf = d => s.gran === 'year' ? d.slice(0, 4) : s.gran === 'quarter' ? `${d.slice(0, 4)}Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1}` : d.slice(0, 7);
    const base = ev.records.filter(e => e.stat_date && (!s.actionsOnly || e.event_nature === 'company_action'));
    const noise = s.actionsOnly ? base.filter(e => NOT_ACTION.test(ttl(e))) : [];
    const acts = base.filter(e => !noise.includes(e));
    const rows = acts.filter(e => !s.cat || (e.action_category || 'non_action') === s.cat);
    const periods = [...new Set(rows.map(e => keyOf(e.stat_date)))].sort();
    const cell = (p, k) => rows.filter(e => keyOf(e.stat_date) === k && actorsOf(e).includes(p));
    const perTotal = Object.fromEntries(periods.map(k => [k, rows.filter(e => keyOf(e.stat_date) === k && s.comps.some(p => actorsOf(e).includes(p))).length]));
    const val = (p, k) => { const n = cell(p, k).length; return s.mode === 'share' ? (perTotal[k] ? Math.round(n / perTotal[k] * 100) : 0) : n; };
    const data = []; s.comps.forEach((p, i) => periods.forEach((k, j) => data.push([j, i, val(p, k)])));
    const tot = p => rows.filter(e => actorsOf(e).includes(p)).length;
    const mix = p => CATS.map(c => acts.filter(e => actorsOf(e).includes(p) && (e.action_category || 'non_action') === c).length);

    // ---- findings, computed from the same rows ----
    const from30 = new Date(Date.parse(IDX.as_of) - 29 * 864e5).toISOString().slice(0, 10);
    const recent = FOCUS.map(p => [p, acts.filter(e => e.stat_date >= from30 && actorsOf(e).includes(p)).length]).filter(x => x[1]).sort((x, y) => y[1] - x[1]).slice(0, 5);
    const focusOf = p => { const m = mix(p), n = m.reduce((x, y) => x + y, 0); if (!n) return null; const i = m.indexOf(Math.max(...m.slice(0, 4))); return { cat: CATS[i], pct: Math.round(m[i] / n * 100), n }; };
    const latest = acts.filter(e => actorsOf(e).includes('asus')).sort((x, y) => y.stat_date.localeCompare(x.stat_date)).slice(0, 3);
    const title = e => pick(e.topic_zh, e.topic_en, { machineEn: e.origin === 'role1_v2' }).text;
    const maxR = recent[0]?.[1] || 1;

    const fo = p => focusOf(p);
    host.innerHTML = lead([
      recent.length ? `${L('近 30 天最活躍', 'Most active in the last 30 days')}（${esc(from30)}–${esc(IDX.as_of)}）${col()}${recent.slice(0, 4).map(([p, n]) => `${B(esc(pname(p)))} ${n} ${L('則', '')}`).join(SEP())}` : '',
      `${L('各家重心', 'Where each focuses')}${col()}${['asus', 'acer', 'msi'].map(p => { const f = fo(p); return f ? `${esc(pname(p))} ${esc(t('c_' + f.cat))} ${B(f.pct + '%')}` : ''; }).filter(Boolean).join(SEMI())}`,
      latest.length ? `${L('華碩最新行動', 'Latest ASUS actions')}${col()}${latest.map(e => `<button class="link" data-fa-ev="${esc(e.event_id)}">${esc(e.stat_date.slice(5))} ${esc(title(e))}</button>`).join(SEP())}` : '',
    ], `${L('企業', 'Companies')}${col()}${FOCUS.map(p => esc(pname(p))).join(SEP())} · ${L('期間', 'Period')}${col()}2023-01 – ${esc(IDX.as_of)} · ${L('「企業行動」只算公司自己做的事（推新品、調價、合作、投資），不含財報、預測、環境新聞、新品曝光與評測。', '“Actions” are things the company did (launches, pricing, partnerships, investment); results, forecasts, environment news, leaks and reviews are excluded.')}`)
      + `<p class="howto-line">${L('怎麼看：一列一家公司、一欄一段時間；數字是該期收錄的行動中這家佔幾成（2023–2025 為回補的重點事件、2026-11 起為每日新聞，所以跨年看佔比）。點格子看那家公司那段期間的行動。', 'How to read: one row per company, one column per period; numbers are each company\'s share of that period\'s recorded actions (2023–2025 backfilled, daily news from 2026-11, so compare shares). Click a cell for the list.')}</p>
      <div class="filters noprint">${chipGroup('gran', [['year', L('年', 'Year')], ['quarter', L('季', 'Quarter')], ['month', L('月', 'Month')]], [s.gran], L('時間', 'Period'))}</div>
      ${(() => {
        const LANE = ['asus', 'acer', 'msi', 'lenovo', 'intel', 'qualcomm', 'nvidia', 'microsoft'];
        // the window follows the 年／季／月 chips (Owner 12/16): this year, this quarter or this month, to date
        const y0 = IDX.as_of.slice(0, 4), q0 = Math.floor((+IDX.as_of.slice(5, 7) - 1) / 3);
        const from90 = s.gran === 'year' ? `${y0}-01-01` : s.gran === 'quarter' ? `${y0}-${String(q0 * 3 + 1).padStart(2, '0')}-01` : `${IDX.as_of.slice(0, 7)}-01`;
        const winZ = s.gran === 'year' ? `今年（${y0} 年，累計中）` : s.gran === 'quarter' ? `本季（${y0} Q${q0 + 1}，累計中）` : `本月（${y0} 年 ${+IDX.as_of.slice(5, 7)} 月，累計中）`;
        const winE = s.gran === 'year' ? `this year (${y0}, to date)` : s.gran === 'quarter' ? `this quarter (${y0} Q${q0 + 1}, to date)` : `this month (${IDX.as_of.slice(0, 7)}, to date)`;
        const rec = acts.filter(e => e.stat_date >= from90 && e.stat_date <= IDX.as_of);
        const wk = d => { const t0 = Date.parse(d); return Math.floor((t0 / 864e5 + 3) / 7); };
        const launchW = p => new Set(rec.filter(e => (e.actors || []).includes(p) && e.action_category === 'product_tech').map(e => wk(e.stat_date)));
        const aw = launchW('asus'), rw = new Set(['acer', 'msi', 'lenovo'].flatMap(p => [...launchW(p)]));
        const both = [...aw].filter(w => rw.has(w)).length;
        state.faLane = { LANE, rec, from: from90 };
        return panel('fa-lane', L(`同期對照：${winZ}各家在做什麼`, `Side by side: what each company did ${winE}`), `<span>${L('一點一件行動，顏色是行動類別；點一下看內容', 'One dot per action, coloured by category; click for details')}</span>`,
          `<p class="take">${aw.size ? L(`華碩有 ${aw.size} 週推出產品，其中 ${both} 週宏碁、微星或聯想也在同一週推產品；各家幾乎同時出手，但來源沒有說誰在回應誰，所以只能說「同時」，不能說「跟進」。`, `ASUS launched products in ${aw.size} weeks; in ${both} of them Acer, MSI or Lenovo launched in the same week. They move at the same time, but no source says who responded to whom.`) : L(`${winZ}華碩沒有產品類行動。`, `No ASUS product actions ${winE}.`)}</p>
           ${IMP(esc(IMPL.lane(aw.size, both)))}
           <div class="chart" id="fa-lc" tabindex="0" role="img" aria-label="${L(`${winZ}各企業行動時間軸`, `Company actions, ${winE}`)}" style="height:${46 * LANE.length + 80}px"></div>
           <details class="sr-text"><summary>${t('text_eq')}</summary>${LANE.map(p => `<p>${esc(pname(p))}${col()}${rec.filter(e => (e.actors || []).includes(p)).length}</p>`).join('')}</details>`);
      })()}
      ${panel('fa-heat', s.mode === 'share' ? L('誰最積極：各期行動佔比（%）', 'Who is most active: share of actions per period (%)') : L('企業 × 時間：已收錄行動數', 'Company × period: recorded actions'), `<span>${L('點格子看該企業該期的行動清單', 'Click a cell for the list')}</span>`, `<div class="chart" id="fa-hc" tabindex="0" role="img" aria-label="${L('企業 × 時間行動熱力圖', 'Company × period heatmap')}" style="height:${Math.max(260, 46 * s.comps.length + 70)}px"></div><div id="fa-list" aria-live="polite"><p class="note">${L('↑ 點任一格，這裡會列出該公司該期的行動與來源。', '↑ Click any cell to list that company\'s actions and sources here.')}</p></div><details class="sr-text"><summary>${t('text_eq')}</summary><div class="scroll"><table class="mx"><tr><th>${t('company')}</th>${periods.map(k => `<th>${k}</th>`).join('')}<th>Σ</th></tr>${s.comps.map(p => `<tr><td>${esc(pname(p))}</td>${periods.map(k => `<td>${cell(p, k).length}${s.mode === 'share' ? ` (${val(p, k)}%)` : ''}</td>`).join('')}<td>${tot(p)}</td></tr>`).join('')}</table></div></details>`)}
      ${shown(L('各家把力氣放在哪裡', 'Where each company puts its effort'), panel('fa-mix', L('行動組合：各企業把力氣放在哪裡', 'Action mix: where each company puts its effort'), `<span>${L('占該企業已收錄行動的比例', 'share of each company\'s recorded actions')}</span>`, `<div class="chart" id="fa-mc" tabindex="0" role="img" aria-label="${L('各企業行動組合比例', 'Action mix by company')}" style="height:${Math.max(240, 36 * s.comps.length + 80)}px"></div><details class="sr-text"><summary>${t('text_eq')}</summary><table class="mx"><tr><th>${t('company')}</th>${CATS.map(c => `<th>${t('c_' + c)}</th>`).join('')}</tr>${s.comps.map(p => `<tr><td>${esc(pname(p))}</td>${mix(p).map(n => `<td>${n}</td>`).join('')}</tr>`).join('')}</table></details>`), state.research.deep)}`;
    host.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { const v = b.dataset.v; if (b.dataset.chip === 'gran') s.gran = v; else if (b.dataset.chip === 'mode') s.mode = v; else s.comps = s.comps.includes(v) ? s.comps.filter(x => x !== v) : [...s.comps, v]; fActions(host); });
    host.querySelectorAll('[data-fa-ev]').forEach(b => b.onclick = () => { const e = ev.records.find(x => x.event_id === b.dataset.faEv); openDrawer(title(e), evidenceHtml((e.evidence_ids || []).map(i => evMap.get(i)).filter(Boolean))); });
    const showList = (comp, k, scroll) => { const list = cell(comp, k); const el = host.querySelector('#fa-list');
      const shown = list.slice().sort((x, y) => y.stat_date.localeCompare(x.stat_date)).slice(0, 8);
      el.innerHTML = `<h4>${esc(pname(comp))} · ${esc(k)} · ${list.length} ${L('則', 'items')}${list.length > 8 ? `（${L('顯示最新 8 則', 'latest 8 shown')}）` : ''}</h4>${shown.map(e => eventRow(e, evMap)).join('') || `<p class="empty">${t('zero')}</p>`}${list.length > 8 ? `<button class="link" id="fa-all">${L(`顯示全部 ${list.length} 則`, `Show all ${list.length}`)}</button>` : ''}`;
      const all = el.querySelector('#fa-all'); if (all) all.onclick = () => { all.outerHTML = list.slice().sort((x, y) => y.stat_date.localeCompare(x.stat_date)).slice(8).map(e => eventRow(e, evMap)).join(''); };
      if (scroll) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
    bindMore(host);
    if (!s.comps.length || !periods.length) return;
    const hc = C.mount(host.querySelector('#fa-hc'), { aria: { enabled: true, decal: { show: false } },
      tooltip: { formatter: p => `${esc(pname(s.comps[p.value[1]]))} · ${esc(periods[p.value[0]])}${col()}${cell(s.comps[p.value[1]], periods[p.value[0]]).length} ${L('則', 'items')}${s.mode === 'share' ? `（${p.value[2]}%）` : ''}` }, grid: { left: 90, right: 20, top: 10, bottom: 60 },
      xAxis: { type: 'category', data: periods, ...C.axis() }, yAxis: { type: 'category', data: s.comps.map(pname), inverse: true, ...C.axis() },
      visualMap: { min: 0, max: Math.max(1, ...data.map(d => d[2])), orient: 'horizontal', left: 'center', bottom: 0, itemHeight: 120, inRange: { color: [C.css('--panel'), C.css('--blue')] }, textStyle: { color: C.css('--mute') } },
      series: [{ type: 'heatmap', data, itemStyle: { borderColor: C.css('--line'), borderWidth: 1 }, label: { show: true, formatter: p => p.value[2] ? `${p.value[2]}${s.mode === 'share' ? '%' : ''}` : '' } }] });
    hc.on('click', p => showList(s.comps[p.value[1]], periods[p.value[0]], true));
    { const { LANE, rec, from: laneFrom } = state.faLane; const lc = host.querySelector('#fa-lc');
      if (lc) { const ch = C.mount(lc, { tooltip: { formatter: p => `${esc(p.data.d)} ${esc(pname(p.data.p))}<br>${esc(p.data.txt)}` }, legend: { bottom: 0, textStyle: { color: C.css('--mute') } }, grid: { left: 70, right: 20, top: 10, bottom: 50 },
        xAxis: { type: 'time', min: laneFrom, max: IDX.as_of, ...C.axis() }, yAxis: { type: 'category', data: LANE.map(pname), inverse: true, ...C.axis() },
        series: CATS.filter(c => c !== 'non_action').map(c => ({ name: t('c_' + c), type: 'scatter', symbolSize: 12, data: rec.filter(e => (e.action_category || 'other_unknown') === c).flatMap(e => (e.actors || []).filter(p => LANE.includes(p)).map(p => ({ value: [e.stat_date, pname(p)], d: e.stat_date, p, txt: title(e), id: e.event_id }))) })) });
        ch.on('click', p => { const e = ev.records.find(x => x.event_id === p.data.id); if (e) openDrawer(title(e), evidenceHtml((e.evidence_ids || []).map(i => evMap.get(i)).filter(Boolean))); }); } }

    C.mount(host.querySelector('#fa-mc'), { tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: v => `${v}%` }, legend: { bottom: 0, textStyle: { color: C.css('--mute') } }, grid: { left: 90, right: 20, top: 10, bottom: 50 },
      xAxis: { type: 'value', max: 100, ...C.axis() }, yAxis: { type: 'category', data: s.comps.map(pname), inverse: true, ...C.axis() },
      series: CATS.filter(c => c !== 'non_action').map(c => ({ name: t('c_' + c), type: 'bar', stack: 'm', data: s.comps.map(p => { const m = mix(p), n = m.reduce((a, b) => a + b, 0); return n ? Math.round(m[CATS.indexOf(c)] / n * 100) : 0; }) })) });
  }

  async function periodView(host) {
    const s = state.research;
    const months = []; for (let y = 2023, m = 1; `${y}-${String(m).padStart(2, '0')}` <= IDX.as_of.slice(0, 7); m === 12 ? (y++, m = 1) : m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
    s.month ||= months[months.length - 1]; if (!months.includes(s.month)) months.push(s.month);
    s.b ||= IDX.as_of.slice(0, 4); s.a ||= String(+s.b - 1); if (s.comp === undefined) s.comp = 'asus';
    const yo = v => IDX.years.map(y => `<option ${String(y) === String(v) ? 'selected' : ''}>${y}</option>`).join('');
    const tabs = host.querySelector('#fa-tabs');
    tabs.innerHTML = `<div class="sub noprint" role="tablist">${[['month', 'view_month'], ['cum', 'view_cum'], ['cmp', 'view_cmp']].map(([k, l]) => `<button role="tab" class="chip ${s.view === k ? 'on' : ''}" aria-selected="${s.view === k}" data-view="${k}">${t(l)}</button>`).join('')}
      ${s.view === 'month' ? `<select id="r-month" aria-label="${t('view_month')}">${[...months].reverse().map(m => `<option ${m === s.month ? 'selected' : ''}>${m}</option>`).join('')}</select>` : ''}
      ${s.view === 'cmp' ? `<label>${t('period_a')} <select id="r-a">${yo(s.a)}</select></label><label>${t('period_b')} <select id="r-b">${yo(s.b)}</select></label>` : ''}
      <label>${L('企業', 'Company')} <select id="r-comp"><option value="">${L('全部企業合計', 'All companies combined')}</option>${FOCUS.map(p => `<option value="${p}" ${s.comp === p ? 'selected' : ''}>${esc(pname(p))}</option>`).join('')}</select></label></div>`;
    tabs.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { s.view = b.dataset.view; periodView(host); });
    const mm = tabs.querySelector('#r-month'); if (mm) mm.onchange = () => { s.month = mm.value; periodView(host); };
    tabs.querySelector('#r-comp').onchange = e => { s.comp = e.target.value || null; periodView(host); };
    const ra = tabs.querySelector('#r-a'); if (ra) { ra.onchange = () => { s.a = ra.value; periodView(host); }; tabs.querySelector('#r-b').onchange = e => { s.b = e.target.value; periodView(host); }; }
    const cap = d => (d > IDX.as_of ? IDX.as_of : d);
    if (s.view === 'cmp') await b01Compare([`${s.a}-01-01`, cap(`${s.a}-12-31`)], [`${s.b}-01-01`, cap(`${s.b}-12-31`)]);
    else if (s.view === 'month') await b01(`${s.month}-01`, cap(monthEnd(s.month)));
    else await b01('2023-01-01', IDX.as_of);
  }
  async function reportsBlock(s) {
    const el = main.querySelector('#r-reports');
    const pub = await D.file('reports/index.json');
    const pubMonths = [...new Set(pub.records.map(r => r.month))].sort().reverse();
    // Default: the latest published report; the year/month pickers switch to any month (Owner 12/10).
    const month = s.view === 'month' ? s.month : pubMonths[0] || null;
    const has = month ? pub.records.find(r => r.month === month) : null;
    const yNow = (IDX.as_of || '').slice(0, 4), years = [...new Set([...yearsOf(), ...pubMonths.map(m => m.slice(0, 4))])].filter(y => y <= yNow).sort().reverse();
    const [selY, selM] = (month || `${yNow}-01`).split('-');
    const maxM = selY === yNow ? +IDX.as_of.slice(5, 7) : 12;
    const picker = `<div class="filters noprint" id="rp"><select id="rp-y" aria-label="${L('年份', 'Year')}">${years.map(y => `<option ${y === selY ? 'selected' : ''}>${y}</option>`).join('')}</select>
      <select id="rp-m" aria-label="${L('月份', 'Month')}">${Array.from({ length: maxM }, (_, i) => String(i + 1).padStart(2, '0')).reverse().map(m => `<option value="${m}" ${m === selM ? 'selected' : ''}>${EN() ? m : `${+m} 月`}${pubMonths.includes(`${selY}-${m}`) ? L('（已發布）', ' (published)') : ''}</option>`).join('')}</select>
      ${pubMonths.length ? `<span class="meta">${L('已發布', 'Published')}${col()}${pubMonths.join(SEP())}</span>` : ''}</div>`;
    let html;
    let rd = null;
    if (has) { const full = await D.file(`reports/${has.month}.json`); const r = full.records[0]; rd = await reportDash(r); html = `${picker}<p><b>${esc(r.month)}</b></p>${rd.html}`; }
    else html = `${picker}<p class="empty">${month ? `${esc(month)}${col()}${t('unpublished')}${I18N.lang === 'en' ? '. ' : '。'}${t('month_unpub')}` : t('no_report_pub')}</p>`;
    el.innerHTML = panel('reports', t('reports'), '', html);
    if (rd) rd.mount(el);
    const goMonth = () => { const y = el.querySelector('#rp-y').value; let m = el.querySelector('#rp-m').value; if (y === yNow && +m > +IDX.as_of.slice(5, 7)) m = IDX.as_of.slice(5, 7); location.hash = `#/research?view=month&month=${y}-${m}`; };
    el.querySelector('#rp-y').onchange = goMonth; el.querySelector('#rp-m').onchange = goMonth;
  }

  // ---------- facet: dynamic value net (evolution over time) ----------
  async function fValueNet(host) {
    const pts = IDX.points;
    const yearEnds = [...new Set([...yearsOf().slice(0, -1).map(y => `${y}-12-31`), IDX.as_of])].filter(p => p <= IDX.as_of);
    const snaps = await Promise.all(yearEnds.map(p => relEnv(p).then(x => x.env)));
    const partners = [...new Set(snaps.flatMap(e => e.records.map(other)))];
    const stOf = (e, p) => { const r = e.records.find(x => other(x) === p); if (!r) return null; const a = r.at_as_of; return { coop: a.cooperation_state === 'supported', comp: a.competition_state === 'supported', ev: a.observation_status === 'evidenced' }; };
    const sym = v => !v ? `<span class="unk">—</span>` : v.coop && v.comp ? `<span class="rel both">${L('合作＋競爭', 'both')}</span>` : v.comp ? `<span class="rel comp">${L('競爭', 'compete')}</span>` : v.coop ? `<span class="rel coop">${L('合作', 'cooperate')}</span>` : `<span class="unk">${L('未知', 'unknown')}</span>`;
    const changedRows = partners.filter(p => new Set(snaps.map(e => JSON.stringify(stOf(e, p)))).size > 1);
    const word = v => !v ? L('未收錄', 'not recorded') : v.coop && v.comp ? L('合作＋競爭', 'both') : v.comp ? L('競爭', 'compete') : v.coop ? L('合作', 'cooperate') : L('未知', 'unknown');
    const chgTxt = changedRows.slice(0, 4).map(p => { const st = snaps.map(e => stOf(e, p)); const i0 = st.findIndex(Boolean); return `${B(esc(pname(p)))}${col()}${esc(word(st[i0]))}（${esc(i0 >= 0 ? (yearEnds[i0] === IDX.as_of ? L('目前', 'now') : yearEnds[i0].slice(0, 4)) : '')}）→ ${esc(word(st.at(-1)))}（${L('目前', 'now')}）`; });
    const bothNow = partners.filter(p => { const v = stOf(snaps.at(-1), p); return v?.coop && v?.comp; });
    host.innerHTML = lead([
      `${L('以華碩為中心，共', 'ASUS-centred: ')} ${B(partners.length)} ${L('個合作或競爭對象；其中', 'partners; ')} ${B(changedRows.length)} ${L('個在 2023 至今關係有變化', 'changed since 2023')}`,
      chgTxt.length ? `${L('有變化的關係', 'Changed ties')}${col()}${chgTxt.join(SEMI())}` : '',
      bothNow.length ? `${L('目前同時是合作夥伴也是對手', 'Both partner and rival now')}${col()}${bothNow.map(p => esc(pname(p))).join(SEP())}` : '',
      IMP(esc(IMPL.ties(bothNow))),
    ], `${L('期間', 'Period')}${col()}${yearEnds.map(p => p === IDX.as_of ? L('目前', 'now') : p.slice(0, 4)).join(' → ')} · ${L('只算有來源的關係；沿用前期的關係不當新證據。', 'Only sourced ties count; carried-over ties are not new evidence.')}`)
      + `<div class="sr-only">` + panel('vn-evo', L('關係演變：每年年底的狀態', 'How ties evolved: state at each year end'), `<span>${L('以華碩為中心；先列出有變化的關係', 'ASUS-centred; changed ties first')}</span>`,
      `<div class="scroll"><table class="mx evo"><tr><th>${t('company')}</th>${yearEnds.map(p => `<th>${esc(p === IDX.as_of ? L('目前', 'now') : p.slice(0, 4))}</th>`).join('')}</tr>
       ${[...changedRows, ...partners.filter(p => !changedRows.includes(p))].map(p => `<tr class="${changedRows.includes(p) ? 'chg' : ''}"><td>${esc(pname(p))}${changedRows.includes(p) ? ` <span class="badge">${L('有變化', 'changed')}</span>` : ''}</td>${snaps.map(e => `<td>${sym(stOf(e, p))}</td>`).join('')}</tr>`).join('')}</table></div>
       <p class="note method">${L('實線／有來源才算已確認；沿用前期或候選的關係仍顯示但不視為新證據。', 'Only evidenced ties count as confirmed; carried-over or candidate ties are shown but are not new evidence.')}</p>`) + `</div>` + shown(L('關係網路圖（可選兩個時點比較）', 'Network graph (compare two points)'), `<div id="r-b02"></div>`);
    main.querySelector('#facet').dataset.ready = '1';
    const iNow = pts.indexOf(IDX.as_of);
    await b02(IDX.as_of);
  }

  // ---------- facet: market commonality × resource similarity (brand-level comparison) ----------
  function productRows(env, ref) {
    const plat = (ref?.platforms || []).slice().sort((x, y) => y.match.length - x.match.length);
    const num = s => { const m = String(s || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)/); return m ? +m[1] : null; };
    return env.records.flatMap(p => Object.entries(p.models).map(([model, a0]) => {
      // Historical backfill records platform / npu_tops / list_price; fold them into the comparison columns.
      const a = { ...a0, cpu: a0.cpu || a0.platform, npu: a0.npu || (a0.npu_tops ? { ...a0.npu_tops, value: `${a0.npu_tops.value} TOPS` } : undefined), price: a0.price || a0.list_price };
      for (const k of ['platform', 'npu_tops', 'list_price']) delete a[k];
      const cpu = a.cpu?.value || '';
      const platform = /snapdragon|qualcomm/i.test(cpu) ? 'qualcomm' : /ryzen|amd/i.test(cpu) ? 'amd' : /intel|core/i.test(cpu) ? 'intel' : null;
      let tops = num(String(a.npu?.value || '').match(/(\d+)\s*(?:NPU\s*)?TOPS/i)?.[1]), topsRef = null;
      // No model-level NPU figure: fall back to the chip vendor's published spec for that exact processor (labelled in the UI).
      if (!tops && cpu && !/／|\//.test(cpu)) { const hit = plat.find(x => cpu.toLowerCase().includes(x.match.toLowerCase())); if (hit) { tops = hit.tops; topsRef = hit; } }
      const price = a.price?.currency === 'TWD' ? num(a.price.value) : null;
      // A series price range is shown as a range (its low end is used only for plotting).
      const rng = a.price?.currency === 'TWD' ? String(a.price.value).replace(/,/g, '').match(/(\d{4,})\s*[-–～~]\s*(?:NT\$)?(\d{4,})/) : null;
      const priceTxt = price == null ? null : rng ? `NT$${(+rng[1]).toLocaleString()}–${(+rng[2]).toLocaleString()}` : `NT$${price.toLocaleString()}`;
      const known = ['cpu', 'npu', 'memory', 'storage', 'os', 'price', 'label'].filter(x => a[x]?.value).length;
      const copilot = a0.copilot_plus?.value === 'yes' || /copilot\+/i.test(`${a.label?.value || ''} ${a.os?.value || ''}`);
      const any = Object.values(a)[0] || {};
      return { pid: p.participant_id, model, a, platform, tops, topsRef, price, priceTxt, known, copilot, date: a0.launch_tw?.value || any.valid_from || null, b17: !!a0.b17_scope };
    })).filter((r, _, all) => r.b17 || !all.some(x => x.b17 && x.pid === r.pid && (() => { const no = x.model.split(' ').pop(); return /\d/.test(no) && r.model.replace(/\s/g, '').includes(no.replace(/\s/g, '')); })()));
  }
  // ---------- SPEC B.17: Taiwan AI PC models (one row per model) → #5 price bands, #6 first-to-market ----------
  const B17B = ['asus', 'acer', 'msi', 'lenovo'];
  const BANDS_ = () => [['L', L('主流入門（<3.2 萬）', 'Entry (<NT$32k)')], ['M', L('中階主力（3.2–5 萬）', 'Mid (NT$32–50k)')], ['H', L('高階旗艦（≥5 萬）', 'Premium (≥NT$50k)')]];
  const MIN_N = 3, THIN = () => L('樣本數不足（n<3），暫不進行同業比較', 'Sample too small (n<3); no peer comparison');
  // Launch dates that count for first-to-market: an actual launch / pre-order / on-sale / press-release date, never a review date.
  const LAUNCH_OK = new Set(['press_release', 'preorder', 'onsale', 'media_onsale', 'media_launch', 'media_planned_onsale', 'media_preorder', 'official_article', 'official_article_month']);
  function b17Rows(env) {
    return env.records.flatMap(p => Object.entries(p.models).filter(([, a]) => a.b17_scope).map(([model, a]) => {
      const price = a.list_price?.currency === 'TWD' ? +a.list_price.value : null, ceil = a.price_ceiling ? +a.price_ceiling.value : null;
      const pv = price ?? (ceil != null && ceil < 32000 ? ceil : null);
      return { pid: p.participant_id, model, a, inScope: a.b17_scope.value === 'in_scope', fam: a.platform_family?.value || null, famName: a.platform_family?.unit || null, vendor: a.platform?.unit || null,
        copilot: a.copilot_plus?.value === 'yes', price, ceil, band: pv == null ? null : pv < 32000 ? 'L' : pv < 50000 ? 'M' : 'H', launch: a.launch_tw?.value || null, basis: a.launch_tw?.unit || null, day0: a.platform_day0?.value || null };
    }));
  }
  function b17Stats(rows) {
    const ins = rows.filter(r => r.inScope);
    const brand = Object.fromEntries(B17B.map(b => { const r = ins.filter(x => x.pid === b), priced = r.filter(x => x.band);
      return [b, { n: r.length, cop: r.filter(x => x.copilot).length, share: r.length ? r.filter(x => x.copilot).length / r.length * 100 : null, priced: priced.length,
        band: Object.fromEntries(BANDS_().map(([k]) => { const n = priced.filter(x => x.band === k).length; return [k, { n, pct: priced.length ? n / priced.length * 100 : null }]; })),
        vend: Object.fromEntries(['intel', 'amd', 'qualcomm'].map(v => { const n = r.filter(x => x.vendor === v).length; return [v, { n, pct: r.length ? n / r.length * 100 : null }]; })) }]; }));
    // #6: per platform, each brand's first Taiwan launch; lag = days after the earliest brand. n = that brand's models on the platform.
    const fams = [...new Set(rows.map(r => r.fam).filter(Boolean))];
    const plats = fams.map(f => {
      const cell = Object.fromEntries(B17B.map(b => { const r = rows.filter(x => x.pid === b && x.fam === f); const d = r.filter(x => x.launch && LAUNCH_OK.has(x.basis)).map(x => x.launch).sort()[0] || null; return [b, { n: r.length, first: d }]; }));
      const firsts = B17B.map(b => cell[b].first).filter(Boolean).sort(), t0 = firsts[0] || null;
      const day0 = rows.find(r => r.fam === f && r.day0)?.day0 || null;
      for (const b of B17B) cell[b].d0 = cell[b].first && day0 ? Math.round((Date.parse(cell[b].first) - Date.parse(day0)) / 864e5) : null;
      for (const b of B17B) cell[b].lag = cell[b].first && t0 ? Math.round((Date.parse(cell[b].first) - Date.parse(t0)) / 864e5) : null;
      // comparable only among brands whose cell has n >= 3 (B.17 guard)
      const ok = B17B.filter(b => cell[b].n >= MIN_N && cell[b].first);
      const okFirst = ok.map(b => cell[b].first).sort()[0] || null;
      for (const b of B17B) cell[b].rel = ok.includes(b) && ok.length >= 2 ? Math.round((Date.parse(cell[b].first) - Date.parse(okFirst)) / 864e5) : null;
      return { fam: f, name: rows.find(r => r.fam === f).famName || f, t0, day0, cell, comparable: ok.length >= 2 && ok.includes('asus') };
    }).sort((x, y) => String(x.day0 || x.t0).localeCompare(String(y.day0 || y.t0)));
    return { ins, brand, plats };
  }
  // B.17 grids. Public pages (showN=false) hide n= and engineering wording (V3-17); /desk research view shows n=.
  function b17Grids(S17, showN) {
    const bb = S17.brand;
    const thin = () => (showN ? THIN() : L('資料建置中，暫不比較', 'Data being built; not compared'));
    const nTag = n => (showN ? `<span>n=${n}</span>` : '');
    const cellHtml = (n, pct, me) => `<div class="bx${me ? ' me' : ''}${n < MIN_N ? ' thin' : ''}" style="--a:${n < MIN_N || pct == null ? 0 : Math.min(.45, pct / 150).toFixed(2)}"><b>${n < MIN_N ? '' : pctTxt(pct)}</b>${nTag(n)}${n < MIN_N ? `<em>${esc(thin())}</em>` : ''}</div>`;
    const grid = (cols, rowsHtml, label) => `<div class="bgrid" tabindex="0" role="group" aria-label="${esc(label)}" style="--c:${cols.length}"><div class="bh"></div>${cols.map(c => `<div class="bh">${c}</div>`).join('')}${rowsHtml}</div>`;
    const heads = B17B.map(b => esc(pname(b)));
    const bandGrid = grid(heads, BANDS_().map(([k, nm]) => `<div class="br">${esc(nm)}</div>${B17B.map(b => cellHtml(bb[b].band[k].n, bb[b].band[k].pct, b === 'asus')).join('')}`).join('')
      + `<div class="br">Copilot+</div>${B17B.map(b => cellHtml(bb[b].n, bb[b].share, b === 'asus')).join('')}`, L('各品牌 AI PC 價格帶與 Copilot+ 佔比', 'AI PC price bands and Copilot+ share by brand'));
    const lagCell = (c, me) => !c.n ? `<div class="bx none${me ? ' me' : ''}"><span>${L('未推出', 'none')}</span></div>`
      : c.n < MIN_N ? `<div class="bx thin${me ? ' me' : ''}"><span>${esc(c.first || '')}</span>${nTag(c.n)}<em>${esc(thin())}</em></div>`
      : `<div class="bx${me ? ' me' : ''}" style="--a:${c.rel === 0 ? .35 : 0}"><b>${c.d0 == null ? '' : L(`第 ${c.d0} 天`, `Day ${c.d0}`)}</b><span>${esc(c.first || '')}${c.rel === 0 ? L(' · 最快', ' · fastest') : ''}</span>${nTag(c.n)}</div>`;
    const lagGrid = grid(heads, S17.plats.map(p => `<div class="br">${esc(p.name)}<span class="d0">${L('發表日', 'Announced')} ${esc(p.day0 || '–')}</span></div>${B17B.map(b => lagCell(p.cell[b], b === 'asus')).join('')}`).join(''), L('各新平台在台首發速度', 'Taiwan launch speed per new platform'));
    const mixGrid = grid(heads, [['intel', 'Intel'], ['amd', 'AMD'], ['qualcomm', 'Qualcomm']].map(([v, nm]) => `<div class="br">${nm}</div>${B17B.map(b => cellHtml(bb[b].vend[v].n, bb[b].vend[v].pct, b === 'asus')).join('')}`).join(''), L('各品牌 AI PC 晶片平台組合', 'AI PC platform mix by brand'));
    return { bandGrid, lagGrid, mixGrid };
  }
  const pctTxt = v => v == null ? '–' : `${Math.round(v)}%`;
  // Owner 12/10 wording: ASUS vs peer average in percentage points; peers only where their own cell has n >= 3.
  const peerAvg = (get, ok) => { const ps = B17B.filter(p => p !== 'asus' && ok(p)); return ps.length ? { avg: ps.reduce((a, p) => a + get(p), 0) / ps.length, ps } : null; };
  const PUBTHIN = () => L('資料建置中，暫不比較。', 'Data being built; not compared.');
  IMPL.b17share = S => { if (S.brand.asus.n < MIN_N) return PUBTHIN(); const pa = peerAvg(p => S.brand[p].share, p => S.brand[p].n >= MIN_N); if (!pa) return PUBTHIN(); const d = S.brand.asus.share - pa.avg;
    return L(`Copilot+ 機種佔比${d >= 0 ? '高於' : '低於'}同業（${names(pa.ps)}）平均 ${fmtN(Math.abs(d))} 個百分點。`, `Copilot+ share is ${fmtN(Math.abs(d))} pt ${d >= 0 ? 'above' : 'below'} the peer (${names(pa.ps)}) average. `)
      + (() => { const gaps = BANDS_().map(([k, nm]) => { const a = S.brand.asus.band[k]; if (a.n < MIN_N) return null; const q = peerAvg(p => S.brand[p].band[k].pct, p => S.brand[p].band[k].n >= MIN_N); return q ? { nm, d: a.pct - q.avg, ps: q.ps } : null; }).filter(Boolean).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
        const top = BANDS_().map(([k, nm]) => [nm, S.brand.asus.band[k].pct]).sort((x, y) => y[1] - x[1])[0];
        const g = gaps[0]; return !g ? L('價格帶資料建置中，暫不比較分布。', 'Price-band data being built; not compared.') : Math.abs(g.d) >= 10 ? L(`「${g.nm}」機種佔比${g.d < 0 ? '低於' : '高於'}同業（${names(g.ps)}）平均 ${fmtN(Math.abs(g.d))} 個百分點；華碩機種最多落在「${top[0]}」（${pctTxt(top[1])}）。`, `Share in "${g.nm}" is ${fmtN(Math.abs(g.d))} pt ${g.d < 0 ? 'below' : 'above'} the peer (${names(g.ps)}) average; most ASUS models sit in "${top[0]}" (${pctTxt(top[1])}).`) : L('可比較的價格帶裡，機種分布與同業平均差距都在 10 個百分點內。', 'In comparable bands the mix is within 10 pt of the peer average.'); })(); };
  const firstWord = p => { const c = p.cell.asus, fast = B17B.filter(b => b !== 'asus' && p.cell[b].rel === 0); const d = c.d0 != null ? L(`第 ${c.d0} 天上市`, `day ${c.d0}`) : ''; return c.rel === 0 ? (fast.length ? L(`華碩${d}，與${names(fast)}並列最快`, `ASUS ${d}, tied fastest with ${names(fast)}`) : L(`華碩${d}，最快`, `ASUS ${d}, fastest`)) : L(`華碩${d}，比最快的品牌晚 ${c.rel} 天`, `ASUS ${d}, ${c.rel} d after the fastest`); };
  IMPL.b17lag = S => { const c = S.plats.filter(p => p.comparable); if (!c.length) return PUBTHIN(); const late = c.filter(p => p.cell.asus.rel > 0);
    return late.length ? L(`在${late.map(p => p.name).join(SEP())}，華碩比最快的品牌晚 ${late.map(p => p.cell.asus.rel).join(SEP())} 天在台上市；新平台宜與晶片商同步發表。`, `On ${late.map(p => p.name).join(', ')} ASUS launched ${late.map(p => p.cell.asus.rel).join(', ')} days after the fastest brand; launch in step with chip vendors.`)
      : L(`可比較的 ${c.length} 個新平台，華碩都是最快在台上市的品牌之一；其他平台資料建置中，暫不比較。`, `On all ${c.length} comparable platforms ASUS was among the fastest to launch in Taiwan; other platforms are still being built.`); };
  async function fMcrs(host) {
    const env = D.api() ? await D.q('products', {}) : await D.file('products/all.json');
    const S17 = b17Stats(b17Rows(env)), bb = S17.brand;
    const { bandGrid, lagGrid, mixGrid } = b17Grids(S17, false);
    const comp = S17.plats.filter(p => p.comparable);
    const main3 = B17B.map(b => { const v = bb[b].vend, k = Object.keys(v).sort((x, y) => v[y].n - v[x].n)[0]; return [b, k]; });
    host.innerHTML = lead([
      `${L('Copilot+ 機種佔比', 'Copilot+ share')}${col()}${B17B.map(b => `${esc(pname(b))} ${bb[b].n >= MIN_N ? B(pctTxt(bb[b].share)) : L('資料建置中', 'being built')}`).join(SEP())}`,
      `${L('新平台首發', 'First on new platforms')}${col()}${comp.length ? comp.map(p => `${esc(p.name)} ${B(esc(firstWord(p)))}`).join(SEMI()) : L('資料建置中，暫不比較', 'Data being built; not compared')}`,
      `${L('平台押注', 'Platform bets')}${col()}${main3.map(([b, k]) => `${esc(pname(b))}${L('以', ' mainly ')}${B({ intel: 'Intel', amd: 'AMD', qualcomm: 'Qualcomm' }[k])}${L('為主', '')}`).join(SEMI())}`,
      IMP(esc(IMPL.b17share(S17))), IMP(esc(IMPL.b17lag(S17))),
    ])
      + panel('mc-band', L('AI PC 價格帶：各品牌機種落在哪個價位', 'Price bands: where each brand\'s AI PCs sit'), `<span>${L('格內為該品牌 AI PC 機種的佔比', 'Share of each brand\'s AI PC models')}</span>`, bandGrid)
      + panel('mc-first', L('新平台首發速度：晶片商發表後第幾天在台上市', 'Launch speed: days from chip announcement to Taiwan launch'), `<span>${L('第 0 天＝晶片商正式發表日', 'Day 0 = chip vendor announcement')}</span>`, lagGrid)
      + panel('mc-mix', L('平台押注：各品牌 AI PC 用誰的晶片', 'Platform bets: whose silicon each brand uses'), `<span>${L('格內為該品牌 AI PC 機種的佔比', 'Share of each brand\'s AI PC models')}</span>`, mixGrid);
    // the 「新平台誰先上」 card opens this page at the launch-speed panel
    if (/[?&]metric=b17_first\b/.test(location.hash)) setTimeout(() => host.querySelector('#mc-first')?.scrollIntoView({ block: 'start' }), 300);
  }

  // Per-model comparison table (analyst view on the market page).
  function modelTable(wrap, rows, env) {
    const host = wrap;
    const full = rows.filter(r => r.platform && (r.price || r.tops));
    wrap.innerHTML = `<section class="panel"><h3>${L('機種比較表', 'Model comparison table')}（${L('可比較', 'comparable')} ${full.length} ${L('款；共收錄', 'of')} ${rows.length}）</h3><label class="noprint"><input type="checkbox" id="mc-all"> ${L('包含資料不完整的機種', 'Include incomplete models')}</label><div id="mc-table"></div></section>`;
    const U = `<span class="unk">${t('unknown')}</span>`;
    const renderTable = all => { const list = (all ? rows : full).slice().sort((x, y) => (x.pid + (x.date || '')).localeCompare(y.pid + (y.date || '')));
      host.querySelector('#mc-table').innerHTML = `<div class="scroll"><table class="mx"><tr><th>${t('company')}</th><th>${t('h_model')}</th><th>${t('h_date')}</th><th>${L('平台', 'Platform')}</th><th>NPU</th><th>${L('台灣售價', 'Taiwan price')}</th><th>Copilot+</th><th></th></tr>
        ${list.map((r, i) => `<tr><td>${esc(pname(r.pid))}</td><td>${esc(r.model)}</td><td>${esc(r.date || '')}</td><td>${r.a.cpu?.value ? esc(r.a.cpu.value) : U}</td><td>${r.tops ? (r.topsRef ? `<a href="${esc(r.topsRef.url)}" target="_blank" rel="noopener" title="${esc(L('機種資料未載明，依晶片商官方規格：', 'Not stated for the model; chip vendor spec: ') + r.topsRef.basis)}">${r.tops} TOPS*</a>` : `${r.tops} TOPS`) : U}</td><td>${r.price ? esc(r.priceTxt) : U}</td><td>${r.copilot ? '✓' : ''}</td><td><button class="link" data-mt="${i}">${t('evidence')}</button></td></tr>`).join('')}</table></div>${list.some(r => r.topsRef) ? `<p class="muted">* ${L('機種資料未載明 NPU，依晶片商官方規格填入（點數字看來源）。', 'NPU not stated for the model; filled from the chip vendor spec (click for source).')}</p>` : ''}`;
      host.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => { const r = list[+b.dataset.mt]; openDrawer(`${pname(r.pid)} ${r.model}`, evidenceHtml(refsFor([...new Set(Object.values(r.a).filter(Boolean).flatMap(x => x.evidence_ids || []))], env))); }); };
    host.querySelector('#mc-all').onchange = e => renderTable(e.target.checked);
    renderTable(false);
  }

  // ---------- facet: AMC ----------
  async function fAmc(host) {
    const env = D.api() ? await D.q('action_responses', { from: '2023-01-01', to: IDX.as_of }) : await D.file('amc/all.json');
    const rows = env.records.flatMap(g => g.responses.map(r => ({ g, r, lag: r.response_event?.stat_date && g.action_event?.stat_date ? Math.round((Date.parse(r.response_event.stat_date) - Date.parse(g.action_event.stat_date)) / 864e5) : null })));
    const datedR = rows.filter(x => x.lag != null).sort((a, b) => a.lag - b.lag);
    const whoA = e => pname(e?.actors?.[0] || e?.targets?.[0] || e?.mentioned?.[0] || 'unknown');
    const ex = x => `${esc(x.g.action_event?.stat_date || '')} ${esc(clean(pick(x.g.action_event?.topic_zh, x.g.action_event?.topic_en).text).replace(/[，。,].*$/, ''))} → ${B(esc(whoA(x.r.response_event)))}${whoA(x.r.response_event) === whoA(x.g.action_event) ? L('自己落地', ' delivered') : L('跟進', ' followed')}，${L('隔', 'after')} ${B(x.lag)} ${L('天', 'days')}`;
    const amcLead = lead([
      `${L('共', '')} ${B(rows.length)} ${L('組「先手 → 跟進」；', 'first-move → follow pairs; ')}${datedR.length ? `${L('間隔', 'lag')} ${datedR[0].lag}–${datedR.at(-1).lag} ${L('天', 'days')}` : ''}`,
      datedR[0] ? `${L('最快', 'Fastest')}${col()}${ex(datedR[0])}` : '',
      datedR.length > 1 ? `${L('最慢', 'Slowest')}${col()}${ex(datedR.at(-1))}` : '',
      L('目前全部標為「可能關聯」：來源沒有明說是回應，先後發生不等於回應。', 'All are “possible”: no source states a response, and sequence is not response.'),
      IMP(esc(IMPL.amc(datedR[0]?.lag))),
    ], `${L('期間', 'Period')}${col()}2023 – ${esc(IDX.as_of)}`);
    host.innerHTML = amcLead + panel('amc-tl', L('行動 → 回應時間軸（2023 至今）', 'Action → response timeline (2023 to date)'), `<span>${L('每列是一組：先手行動、誰回應、隔了多久', 'Each row: first move, who responded, and the lag')}</span>`,
      `<p class="note method">${L('先後發生不代表回應；只有來源明示才標為明確回應，其餘標為可能關聯並列出替代解釋。', 'Sequence is not response; only source-stated links are explicit, others are possible and list alternatives.')}</p>
       ${rows.length ? `<div class="chart" id="amc-c" tabindex="0" role="img" aria-label="${L('行動與回應時間軸', 'Action–response timeline')}" style="height:${Math.max(240, rows.length * 44 + 80)}px"></div>` : `<p class="empty">${L('尚未記錄行動與回應。', 'No action–response links recorded.')}</p>`}
       <details class="sr-text"><summary>${t('text_eq')}</summary>${rows.map(({ g, r, lag }, i) => `<div>${i + 1}. ${esc(g.action_event?.stat_date || '')} → ${esc(r.response_event?.stat_date || '')}${lag != null ? ` (${lag})` : ''}</div>`).join('')}</details>
       ${more(L('每一組的行動、回應與替代解釋', 'Each pair with alternatives'), `<div class="pairs">${rows.map(({ g, r, lag }, i) => `<div class="pair"><div class="d"><b>${i + 1}.</b> ${esc(g.action_event?.stat_date || t('no_date'))} → ${esc(r.response_event?.stat_date || t('no_date'))}${lag != null ? ` · <b>${lag} ${L('天', 'days')}</b>` : ''} · ${r.status === 'explicit' ? t('explicit') : r.status === 'possible' ? t('possible') : t('unknown')}</div>
         <div><span class="tag">${L('行動', 'Action')}</span> ${esc(pick(g.action_event?.topic_zh, g.action_event?.topic_en).text)}</div>
         <div><span class="tag">${L('回應', 'Response')}</span> ${esc(r.response_event ? pick(r.response_event.topic_zh, r.response_event.topic_en).text : t('unknown'))}</div>
         ${r.alternatives ? `<div class="note">${L('替代解釋', 'Alternatives')}${col()}${esc(r.alternatives)}</div>` : ''}<button class="link" data-amc2="${i}">${t('evidence')}</button></div>`).join('')}</div>`)}`);
    host.querySelectorAll('[data-amc2]').forEach(b => b.onclick = () => { const { g, r } = rows[+b.dataset.amc2]; openDrawer(t('b04'), evidenceHtml(refsFor([...(g.action_event?.evidence_ids || []), ...(r.evidence_ids || []), ...(r.response_event?.evidence_ids || [])], env))); });
    const dated = rows.filter(x => x.lag != null);
    if (!dated.length) return;
    const who = e => e.actors?.[0] || e.targets?.[0] || e.mentioned?.[0] || 'unknown';
    const cats = dated.map((x, i) => `${i + 1}. ${pname(who(x.g.action_event))} → ${pname(who(x.r.response_event))}`);
    C.mount(host.querySelector('#amc-c'), { tooltip: { formatter: p => esc(p.data.tip || '') }, grid: { left: 150, right: 30, top: 10, bottom: 30 },
      xAxis: { type: 'time', ...C.axis() }, yAxis: { type: 'category', data: cats, inverse: true, ...C.axis() },
      series: [{ type: 'custom', renderItem: (params, api) => { const y = api.coord([api.value(0), api.value(2)])[1], x0 = api.coord([api.value(0), 0])[0], x1 = api.coord([api.value(1), 0])[0];
        return { type: 'group', children: [{ type: 'line', shape: { x1: x0, y1: y, x2: x1, y2: y }, style: { stroke: C.css('--mute'), lineWidth: 2, lineDash: dated[params.dataIndex].r.status === 'explicit' ? null : [4, 4] } },
          { type: 'circle', shape: { cx: x0, cy: y, r: 7 }, style: { fill: C.css('--blue') } }, { type: 'circle', shape: { cx: x1, cy: y, r: 7 }, style: { fill: C.css('--rose') } }] }; },
        data: dated.map((x, i) => ({ value: [x.g.action_event.stat_date, x.r.response_event.stat_date, i], tip: `${x.g.action_event.stat_date} → ${x.r.response_event.stat_date} · ${x.lag} ${L('天', 'days')}` })), encode: { x: [0, 1], y: 2 } }] });
  }

  // ---------- facet: PARTS turning points ----------
  async function fParts(host) {
    const env = await pointFile('parts', IDX.as_of);
    const ch = datedChanges(env).sort((a, b) => a.date.localeCompare(b.date));
    const dims = ['P', 'A', 'R', 'T', 'S'];
    const byDim = dims.map(d => [d, ch.filter(c => c.parts_dimension === d).length]).filter(x => x[1]);
    const recent3 = [...ch].reverse().slice(0, 3);
    const ptLead = lead([
      `${L('2023 至今共', 'Since 2023: ')} ${B(ch.length)} ${L('個有日期、有來源的賽局轉折', 'dated, sourced turning points')}${col()}${byDim.map(([d, n]) => `${esc(PARTS_ACT[d][EN() ? 1 : 0])} ${n}`).join(SEP())}`,
      ...recent3.map(c => `${esc(c.date)}【${esc(PARTS_ACT[c.parts_dimension][EN() ? 1 : 0])}】${esc(clean(c.current_state))}${(c.actor_ids || []).length ? `（${c.actor_ids.map(a => esc(pname(a))).join(SEP())}）` : ''}`),
      IMP(esc(IMPL.rules(ch))),
    ], L('PARTS：參與者、附加價值、規則、戰術、範圍。舊研究稿裡的研究問題不算轉折。', 'PARTS: players, added value, rules, tactics, scope. Research questions from old drafts are not counted.'));
    host.innerHTML = ptLead + panel('pt-tl', L('轉折時間軸', 'Turning-point timeline'), `<span>${L('點圓點看該次轉折與來源', 'Click a dot for the change and its sources')}</span>`,
      `<div class="chart" id="pt-c" tabindex="0" role="img" aria-label="${L('賽局轉折時間軸', 'Turning-point timeline')}" style="height:280px"></div><details class="sr-text"><summary>${t('text_eq')}</summary>${ch.map(c => `<div>${esc(c.date)} · ${esc(PARTS_ACT[c.parts_dimension][EN() ? 1 : 0])}${col()}${esc(clean(c.current_state))}</div>`).join('')}</details><p class="note">${L('「新觀察」表示缺前期基準，只代表首次看到，不代表已證實的規則改變。', '"New observation" means no prior baseline: first seen, not a proven rule change.')}</p>`)
      + more(L(`全部 ${ch.length} 個轉折與證據`, `All ${ch.length} turning points with evidence`), `<div class="turns timeline">${[...ch].reverse().map(c => turnCard(c)).join('')}</div>`);
    bindTurns(host, env);
    if (!ch.length) return;
    C.mount(host.querySelector('#pt-c'), { tooltip: { formatter: p => `${esc(p.data.date)}<br>${esc(p.data.txt)}` }, grid: { left: 80, right: 30, top: 10, bottom: 30 },
      xAxis: { type: 'time', ...C.axis() }, yAxis: { type: 'category', data: dims.map(d => PARTS_ACT[d][EN() ? 1 : 0]), ...C.axis() },
      series: [{ type: 'scatter', symbolSize: d => 18, data: ch.map(c => ({ value: [c.date, PARTS_ACT[c.parts_dimension][EN() ? 1 : 0]], date: c.date, txt: clean(c.current_state), itemStyle: { color: C.css(c.status === 'supported_change' ? '--violet' : '--mute') } })) }] });
  }

  // ---------- facet: value & operating results, with event markers ----------
  async function fValue(host) {
    const parts = await pointFile('parts', IDX.as_of);
    const ch = datedChanges(parts);
    // One metric per entry card; the lead states the latest like-for-like comparison for that metric.
    const VM = ['revenue_monthly_yoy_pct', 'gross_margin_pct', 'stock_close'];
    if (!VM.includes(state.metric)) state.metric = 'revenue_monthly_yoy_pct';
    state.mparts = [...PEERS];
    const m = state.metric;
    // The lead follows the chart's time range (Owner 12/16): latest value and latest turning point INSIDE the range.
    // Called once for the full range, then again whenever the slider moves (b06 → state.onZoom).
    const st = m === 'stock_close' ? await Promise.all(PEERS.map(p => D.file(`metrics/stock_close/${p}.json`).catch(() => null))) : null;
    const env = m === 'stock_close' ? null : await D.file(`metrics/${m}.json`).catch(() => null);
    const yEnv = m === 'stock_close' ? await D.file('metrics/revenue_monthly_yoy_pct.json').catch(() => null) : null;
    const leadHtml = (lo, hi) => {
      const full = !lo && !hi; let headline = ''; state.fvImp = '';
      const inR = d => (!lo || d >= lo) && (!hi || d <= hi);
      if (m === 'stock_close') {
        const from = full ? lastN(`${IDX.as_of.slice(0, 7)}-01`, 1) : null;
        const chg = Object.fromEntries(PEERS.map((p, i) => { const pts = (st[i]?.records[0]?.points || []).filter(x => x.value != null);
          const b = pts.filter(x => inR(x.period_end)).at(-1); const a = full ? pts.filter(x => x.period_end <= from).at(-1) : pts.filter(x => inR(x.period_end))[0];
          return [p, a && b && a !== b ? (b.value / a.value - 1) * 100 : null]; }));
        headline = `${full ? L('本月股價漲跌', 'Share price, month to date') : L(`圖表區間股價漲跌（${lo}～${hi}）`, `Share price over the chart range (${lo} to ${hi})`)}${col()}` + PEERS.filter(p => chg[p] != null).map(p => `${esc(pname(p))} ${B(sgn(chg[p]) + '%')}`).join(SEMI());
        const yc = commonLatest(yEnv, PEERS, hi);
        state.fvImp = IMPL.stock(chg, yc?.v);
      } else {
        const c = commonLatest(env, PEERS, hi);
        if (c) state.fvImp = m === 'gross_margin_pct' ? IMPL.gm(c.v) : IMPL.yoy(c.v);
        const lab = m === 'gross_margin_pct' ? (full ? L('最新季毛利率', 'Latest quarterly gross margin') : L('圖表範圍內最新季毛利率', 'Latest quarterly gross margin in the chart range')) : (full ? L('最新月營收年增率', 'Latest monthly revenue YoY') : L('圖表範圍內最新月營收年增率', 'Latest monthly revenue YoY in the chart range'));
        if (c) headline = `${lab}（${esc(c.period)}）${col()}${PEERS.map(p => `${esc(pname(p))} ${B((m === 'gross_margin_pct' ? fmtN(c.v[p]) : sgn(c.v[p])) + '%')}`).join(SEMI())}`;
      }
      const chR = ch.filter(c => inR(c.date));
      return lead([
        headline,
        IMP(esc(state.fvImp || '')),
        chR[0] ? `${L('圖上紫色虛線是賽局轉折的日期', 'Purple dashed lines mark turning-point dates')}${full ? L('，最近一次', '; latest') : L('，圖表範圍內最近一次', '; latest in the chart range')}${col()}${esc(chR[0].date)} ${esc(clean(chR[0].current_state))}` : (ch[0] ? L('圖表範圍內沒有賽局轉折。', 'No turning point in the chart range.') : ''),
      ], L('來源：公開資訊觀測站、證交所、股價。', 'Sources: MOPS, TWSE, stock prices.'));
    };
    host.innerHTML = `<div id="fv-lead">${leadHtml()}</div><div id="r-b06"></div>`;
    state.onZoom = (lo, hi, whole) => { const el = host.querySelector('#fv-lead'); if (el) el.innerHTML = whole ? leadHtml() : leadHtml(lo, hi); };
    state.markers = ch;
    await b06('#r-b06');
  }

  // ---------- facet: PESTEL ----------
  function pestelItems(recs, changes, fac) {
    const RULES = { P: /出口管制|BIS|關稅|tariff|export control|政府|補貼/i, E: /DRAM|記憶體|價格|匯率|漲|需求|出貨|PC 市場|shipment/i, S: /換機|企業|消費者|教育|遠距|Windows 10/i, T: /NPU|TOPS|Copilot|Snapdragon|Core Ultra|Ryzen AI|模型|GPU/i, En: /環保|能源|碳|ESG|回收|energy|carbon/i, L: /法規|法律|專利|反壟斷|隱私|regulation|antitrust|privacy|lawsuit/i };
    const ext = recs.filter(e => ['environment', 'external_forecast'].includes(e.event_nature));
    return ['P', 'E', 'S', 'T', 'En', 'L'].map(d => {
      const items = [
        ...changes.filter(c => RULES[d].test(c.current_state)).map(c => ({ date: c.date, text: c.current_state, kind: 'change', id: c.change_id })),
        ...ext.filter(e => RULES[d].test(`${e.topic_zh || ''} ${e.topic_en || ''}`)).map(e => ({ date: e.stat_date, text: pick(e.topic_zh, e.topic_en).text, kind: 'event', id: e.event_id, e })),
      ].sort((a, b) => String(b.date).localeCompare(String(a.date)));
      return { d, items, factors: fac.records.filter(f => f.dimension === d) };
    });
  }
  async function fPestel(host) {
    const [ev, parts, fac] = await Promise.all([D.file('events/all.json'), pointFile('parts', IDX.as_of), pointFile('factors', IDX.as_of)]);
    const evMap = new Map(ev.evidence_refs.map(r => [r.evidence_id, r]));
    const groups = pestelItems(ev.records, datedChanges(parts), fac);
    const withItems = groups.filter(g => g.items.length), without = groups.filter(g => !g.items.length);
    host.innerHTML = lead([
      `${B(withItems.length + '/6')} ${L('個面向有來源支持的觀察', 'dimensions have sourced observations')}${without.length ? `；${L('尚無來源', 'none yet')}${col()}${without.map(g => esc(t('dim_' + g.d))).join(SEP())}` : ''}`,
      ...withItems.slice(0, 4).map(g => `${B(esc(t('dim_' + g.d)))}${col()}${esc(g.items[0].date || '')} ${esc(String(I18N.D(g.items[0].text)).slice(0, 50))}`),
      IMP(esc(IMPL.pestel([...withItems].sort((a, b) => b.items.filter(x => String(x.date || '') >= lastN(IDX.as_of, 90)).length - a.items.filter(x => String(x.date || '') >= lastN(IDX.as_of, 90)).length)[0]?.d))),
    ], L('只列有日期、有來源的觀察；同時發生不等於因果。', 'Dated, sourced observations only; co-occurrence is not causation.')) + `<p class="note method">${L('每個面向列出有日期、有來源的觀察；沒有來源的面向直接標示「尚無有來源的觀察」，不以推測補上。', 'Each dimension lists dated, sourced observations; dimensions without sources say so instead of guessing.')}</p>
      <div class="pestel">${groups.map(g => `<div class="card"><b>${t('dim_' + g.d)}</b>
        ${g.items.length ? g.items.slice(0, 4).map(it => `<div class="ev"><div class="d">${esc(it.date || t('no_date'))} · ${it.kind === 'change' ? L('賽局轉折', 'turning point') : L('外部事件', 'external event')}</div><div>${esc(it.text)}</div>${it.kind === 'change' ? `<button class="link" data-turn="${esc(it.id)}">${t('evidence')}</button>` : `<button class="link" data-pev="${esc(it.id)}">${t('evidence')}</button>`}</div>`).join('') : `<p class="empty" style="padding:14px">${L('尚無有來源的觀察', 'No sourced observation yet')}</p>`}
        ${g.factors.length ? `<details><summary>${L('固定監測因素', 'Monitored factors')}（${g.factors.length}）</summary>${g.factors.map(f => `<div class="d">${esc(pick(f.name_zh, f.name_en).text)} · ${t('fs_' + (f.version === 0 ? 'insufficient' : f.state))}</div>`).join('')}</details>` : ''}</div>`).join('')}</div>`;
    bindTurns(host, parts);
    host.querySelectorAll('[data-pev]').forEach(b => b.onclick = () => { const e = ev.records.find(x => x.event_id === b.dataset.pev); openDrawer(pick(e.topic_zh, e.topic_en).text, evidenceHtml((e.evidence_ids || []).map(i => evMap.get(i)).filter(Boolean))); });
  }

  // B01 企業行動
  async function b01(from, to) {
    const env = await D.file('events/all.json'); const cov = await D.file('coverage.json');
    const evMap = new Map(env.evidence_refs.map(r => [r.evidence_id, r]));
    const comp = state.research.comp || null;
    const rows = D.filterEvents(env.records, { from, to, actors: comp ? [comp] : [] });
    const agg = D.aggregate(rows);
    const months = Object.keys(agg.by_month).sort();
    const el = main.querySelector('#r-b01');
    const tableRows = months.map(m => `<tr><td>${m}</td>${CATS.map(c => `<td>${agg.by_month[m][c] || 0}</td>`).join('')}</tr>`).join('');
    el.innerHTML = panel('b01', `${comp ? pname(comp) : L('全部企業合計', 'All companies')}${col()}${L('各類行動', 'actions by category')}`, metaLine({ range: `${from} – ${to}`, unit: I18N.lang === 'en' ? 'unique events' : '唯一事件數', scope: I18N.lang === 'en' ? 'observed sample' : '觀測樣本', env }),
      `<p class="note method">${t('count_note')}</p>${rows.length ? `<div class="chart" id="b01c" tabindex="0" role="img" aria-label="${t('b01')}"></div>` : `<p class="empty">${collected(from, to, cov) ? t('zero') : t('not_collected')}</p>`}
       <p class="meta" id="b01-total" data-total="${agg.total}">${agg.total} ${t('events_n')}</p>
       <details class="sr-text"><summary>${t('text_eq')}</summary><div class="scroll"><table class="mx"><tr><th>${t('view_month')}</th>${CATS.map(c => `<th>${t('c_' + c)}</th>`).join('')}</tr>${tableRows}</table></div></details>
       <div id="b01-list" aria-live="polite"></div>`);
    if (!rows.length) return;
    const chart = C.mount(el.querySelector('#b01c'), {
      tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: months, ...C.axis() }, yAxis: { type: 'value', minInterval: 1, ...C.axis() },
      series: CATS.map(c => ({ name: t('c_' + c), type: 'bar', stack: 'a', barMaxWidth: 56, data: months.map(m => agg.by_month[m][c] || 0), emphasis: { focus: 'series' } })),
    });
    const showList = (m, c) => {
      const list = rows.filter(e => (!m || (e.stat_date || '').startsWith(m)) && (!c || (e.action_category || 'non_action') === c));
      el.querySelector('#b01-list').innerHTML = `<h4>${esc(m || '')} ${c ? t('c_' + c) : ''} · ${list.length}</h4>${list.map(e => eventRow(e, evMap)).join('')}`;
    };
    chart.on('click', p => showList(p.name, CATS[p.seriesIndex]));
    el.querySelector('#b01c').addEventListener('keydown', e => { if (e.key === 'Enter') showList(null, null); });
  }
  async function b01Compare(A, B) {
    const env = await D.file('events/all.json');
    const comp = state.research.comp || null, act = comp ? [comp] : [];
    const ya = A[0].slice(0, 4), yb = B[0].slice(0, 4);
    const ra = D.aggregate(D.filterEvents(env.records, { from: A[0], to: A[1], actors: act })), rb = D.aggregate(D.filterEvents(env.records, { from: B[0], to: B[1], actors: act }));
    const el = main.querySelector('#r-b01');
    el.innerHTML = panel('b01', `${comp ? pname(comp) : L('全部企業合計', 'All companies')}${col()}${L(`各類行動 ${ya} vs ${yb}`, `actions by category, ${ya} vs ${yb}`)}`, metaLine({ range: `${A[0]}–${A[1]} vs ${B[0]}–${B[1]}`, unit: I18N.lang === 'en' ? 'unique events' : '唯一事件數', env }),
      `<p class="note method">${t('count_note')} ${t('sample_note')}</p><div class="chart" id="b01c" tabindex="0" role="img" aria-label="${t('b01')}"></div>
       <details class="sr-text" open><summary>${t('text_eq')}</summary><table class="mx"><tr><th></th><th>${esc(A[0].slice(0, 4))}</th><th>${esc(B[0].slice(0, 4))}</th></tr>${CATS.map(c => `<tr><td>${t('c_' + c)}</td><td>${ra.by_category[c] || 0}</td><td>${rb.by_category[c] || 0}</td></tr>`).join('')}<tr><th>Σ</th><th>${ra.total}</th><th>${rb.total}</th></tr></table></details>`);
    C.mount(el.querySelector('#b01c'), { tooltip: { trigger: 'axis' }, legend: { top: 0, textStyle: { color: C.css('--mute') } }, grid: { left: 40, right: 16, top: 36, bottom: 8, containLabel: true }, xAxis: { type: 'category', data: CATS.map(c => t('c_' + c)), ...C.axis(), axisLabel: { interval: 0, rotate: 0, fontSize: 12, width: 90, overflow: 'break', color: C.css('--mute') } }, yAxis: { type: 'value', minInterval: 1, ...C.axis() },
      series: [{ name: ya === yb ? `A ${ya}` : ya, type: 'bar', barMaxWidth: 36, itemStyle: { color: C.css('--line') }, data: CATS.map(c => ra.by_category[c] || 0) }, { name: ya === yb ? `B ${yb}` : yb, type: 'bar', barMaxWidth: 36, itemStyle: { color: C.css('--blue') }, data: CATS.map(c => rb.by_category[c] || 0) }] });
  }

  // B02 動態價值網
  // B02 動態價值網: ASUS in the centre, Value Net members around it, ties between members, stepped through time.
  const VN_POS = { customer: [0, -1], supplier: [0, 1], competitor: [-1, 0], complementor: [1, 0] };
  async function vnSteps() {
    const steps = IDX.points.slice();
    const snaps = await Promise.all(steps.map((p, i) => relEnv(p, i ? steps[i - 1] : null).then(x => x.env)));
    const members = [...new Set(snaps.flatMap(e => e.records.map(other)))];
    // Member–member ties, sourced only: brand × chip platform from dated product records; partnership events and turning points naming two members.
    const prod = await D.file('products/all.json').catch(() => null);
    const prow = prod ? productRows(prod, await D.file('products/platform_npu.json').catch(() => null)) : [];
    const ev = await D.file('events/all.json');
    const parts = datedChanges(await pointFile('parts', IDX.as_of));
    const mt = [];
    const add = (a, b, date, why, ids) => { if (a === b || !members.includes(a) || !members.includes(b) || !date) return; const k = [a, b].sort().join('|'); const ex = mt.find(x => x.k === k); if (!ex || date < ex.date) { if (ex) mt.splice(mt.indexOf(ex), 1); mt.push({ k, a, b, date, why, ids }); } };
    for (const r of prow) if (r.pid !== 'asus' && r.platform && r.date) add(r.pid, r.platform, r.date, L(`${pname(r.pid)}採用${pname(r.platform)}平台（${r.model}）`, `${pname(r.pid)} uses ${pname(r.platform)} (${r.model})`), []);
    for (const e of ev.records) if (e.action_category === 'partnership_platform' && e.stat_date) { const ps = [...new Set([...(e.actors || []), ...(e.targets || [])])].filter(p => p !== 'asus' && members.includes(p)); for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) add(ps[i], ps[j], e.stat_date, pick(e.topic_zh, e.topic_en).text, e.evidence_ids || []); }
    for (const c of parts) { const ps = (c.actor_ids || []).filter(p => p !== 'asus' && members.includes(p)); for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) add(ps[i], ps[j], c.date, clean(c.current_state), c.evidence_ids || []); }
    return { steps, snaps, members, mt, ev };
  }
  const tieOf = r => { if (!r) return null; const a = r.at_as_of; const co = a.cooperation_state === 'supported', cp = a.competition_state === 'supported'; return co && cp ? 'both' : cp ? 'comp' : co ? 'coop' : 'unk'; };
  async function b02(as_of) {
    const el = main.querySelector('#r-b02');
    const V = state.vn ||= await vnSteps();
    const { steps, snaps, members, mt } = V;
    let i = steps.indexOf(as_of); if (i < 0) i = steps.length - 1;
    const env = snaps[i], prev = i ? snaps[i - 1] : null, recs = env.records;
    const at = steps[i], before = i ? steps[i - 1] : null;
    const TW = { coop: L('合作', 'cooperate'), comp: L('競爭', 'compete'), both: L('合作＋競爭', 'both'), unk: L('未知', 'unknown') };
    const byO = (e, o) => e?.records.find(r => other(r) === o);
    const newA = [], chgA = [], goneA = [];
    for (const o of members) { const n = tieOf(byO(env, o)), p = tieOf(byO(prev, o)); if (!prev) continue; if (n && n !== 'unk' && (!p || p === 'unk')) newA.push([o, n]); else if (n && p && n !== p && p !== 'unk' && n !== 'unk') chgA.push([o, p, n]); else if (p && p !== 'unk' && (!n || n === 'unk')) goneA.push(o); }
    const mNow = mt.filter(x => x.date <= at), mNew = before ? mt.filter(x => x.date <= at && x.date > before) : [];
    const lbl0 = ps => ps.map(pname).join(SEP());
    const what = !prev ? L(`起點：華碩與 ${recs.filter(r => tieOf(r) !== 'unk').length} 個成員有關係，成員之間 ${mNow.length} 條`, `Start: ASUS has ${recs.length} ties; ${mNow.length} member–member ties`)
      : [newA.length ? L(`華碩新增：${newA.map(([o, n]) => `${pname(o)}（${TW[n]}）`).join(SEP())}`, `New ASUS ties: ${newA.map(([o]) => pname(o)).join(', ')}`) : '',
         chgA.length ? L(`改變：${chgA.map(([o, p, n]) => `${pname(o)} ${TW[p]}→${TW[n]}`).join(SEP())}`, `Changed: ${chgA.map(([o]) => pname(o)).join(', ')}`) : '',
         goneA.length ? L(`不再有證據：${lbl0(goneA)}`, `No longer evidenced: ${lbl0(goneA)}`) : '',
         mNew.length ? L(`成員之間新增：${mNew.map(x => `${pname(x.a)}–${pname(x.b)}`).join(SEP())}`, `New member ties: ${mNew.map(x => `${pname(x.a)}–${pname(x.b)}`).join(', ')}`) : ''].filter(Boolean).join(SEMI()) || L('這段期間沒有變化', 'No change in this period');
    const rivals = ['acer', 'msi'];
    const asusSup = recs.filter(r => ['coop', 'both'].includes(tieOf(r))).map(other);
    const rivalOn = mNow.filter(x => (rivals.includes(x.a) && asusSup.includes(x.b)) || (rivals.includes(x.b) && asusSup.includes(x.a)));
    const rivalGain = mNew.filter(x => (rivals.includes(x.a) && asusSup.includes(x.b)) || (rivals.includes(x.b) && asusSup.includes(x.a)));
    const imp = !prev ? (rivalOn.length ? L(`起點就看得到：對手也用華碩的平台夥伴（${rivalOn.map(x => `${pname(x.a)}–${pname(x.b)}`).join(SEP())}），平台本身不是差異，要靠產品與上市時機。`, 'From the start rivals share ASUS\'s platform partners; the platform itself is not a differentiator.') : L('起點：華碩與主要平台商合作。', 'Start: ASUS works with the main platform vendors.')) : rivalGain.length ? L(`對手也接上了華碩的平台夥伴（${rivalGain.map(x => `${pname(x.a)}–${pname(x.b)}`).join(SEP())}），華碩在這些平台的先發優勢會縮小，要靠首波機種與差異化。`, 'Rivals joined ASUS\'s platform partners; ASUS\'s head start there narrows.')
      : chgA.some(([, , n]) => n === 'both') ? L(`${lbl0(chgA.filter(([, , n]) => n === 'both').map(x => x[0]))}從夥伴變成也是對手：合作照做，但要保留自家差異化。`, 'A partner also became a rival: keep cooperating, protect differentiation.')
      : newA.some(([, n]) => n === 'coop') ? L(`華碩新增與${lbl0(newA.filter(([, n]) => n === 'coop').map(x => x[0]))}的合作，平台選擇更多，可降低對單一供應商的依賴。`, 'New ASUS partners widen platform choice and reduce single-supplier dependence.')
      : mNew.length ? L('成員之間的連結變多（平台商彼此合作），規則可能被它們一起改寫，華碩宜及早掌握新平台消息。', 'Members are tying up with each other; platform rules may shift together.')
      : L('網絡穩定，沒有需要立即因應的變化。', 'The network is stable.');
    if (!el.querySelector('#b02c')) {
      el.innerHTML = panel('b02', L('動態價值網：華碩與成員、成員彼此的關係', 'Dynamic value net: ASUS, its members and ties between them'), `<span>${L('上＝顧客、下＝供應商、左＝競爭者、右＝互補者；點線或圓點看來源', 'Top customers, bottom suppliers, left competitors, right complementors; click for sources')}</span>`,
      `<div class="filters noprint vn-steps" id="vn-chips"></div><div id="vn-text"></div>
       <div class="chart tall" id="b02c" tabindex="0" role="img" aria-label="${t('b02')}"></div>
       <p class="meta">${L('綠＝合作、紅＝競爭、紫＝兩者；粗線＝這期新增；細灰線＝成員彼此（產品採用平台、合作公告）。顧客端目前沒有有來源的關係。', 'Green cooperate, red compete, purple both; thick = new this step; thin grey = member–member ties. No sourced customer ties yet.')}</p>
       <div id="vn-sr"></div>`);
    }
    el.querySelector('#vn-chips').innerHTML = `<button class="chip" id="vn-play">${state.vnPlay ? L('❚❚ 暫停', '❚❚ Pause') : L('▶ 播放', '▶ Play')}</button>${steps.map((p, k) => `<button class="chip ${k === i ? 'on' : ''}" data-rp="${p}">${p === IDX.as_of ? L('目前', 'Now') : p.slice(0, 4)}</button>`).join('')}`;
    el.querySelector('#vn-text').innerHTML = `<p class="take">${esc(at === IDX.as_of ? L('目前', 'Now') : at.slice(0, 4))}${col()}${esc(what)}</p>${IMP(esc(imp))}`;
    el.querySelector('#vn-sr').innerHTML = `<details class="sr-text"><summary>${t('text_eq')}</summary>${recs.map(r => `<p>${esc(pname(other(r)))}${col()}${esc(TW[tieOf(r)])}</p>`).join('')}${mNow.map(x => `<p>${esc(pname(x.a))}–${esc(pname(x.b))} ${esc(x.date)}</p>`).join('')}</details>`;
    el.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { stopPlay(); b02(b.dataset.rp); });
    el.querySelector('#vn-play').onclick = () => { if (state.vnPlay) { stopPlay(); b02(at); return; } state.vnPlay = true; let k = i === steps.length - 1 ? 0 : i; b02(steps[k]); state.vnTimer = setInterval(() => { k++; if (k >= steps.length || !main.querySelector('#r-b02')) { stopPlay(); if (main.querySelector('#r-b02')) b02(steps.at(-1)); return; } b02(steps[k]); }, 2200); };
    const showRel = r => { const a = r.at_as_of; const o = other(r);
      openDrawer(`${pname('asus')} × ${pname(o)}`, `<p>${esc(a.context_description || r.context_key)}</p><p>${t('coop')}${col()}${stateLbl(a.cooperation_state)} · ${t('comp')}${col()}${stateLbl(a.competition_state)}</p>${evidenceHtml(refsFor(a.evidence_ids, env))}`); };
    // stable layout across steps
    const slot = {}, pos = {};
    // phone/tablet portrait: pull the side columns in and spread rows so labels do not collide
    const nar = (el.querySelector('#b02c')?.clientWidth || 999) < C.NARROW, SX = nar ? 230 : 340, SY = nar ? 250 : 210, OF = nar ? 120 : 110;
    for (const o of members) { const r = snaps.map(e => byO(e, o)).filter(Boolean).at(-1); const roles = r?.at_as_of.roles?.[o] || []; const k = roles.find(x => VN_POS[x] && x !== 'complementor' && x !== 'competitor' && roles.includes('supplier')) ? 'supplier' : roles.find(x => VN_POS[x]) || 'complementor';
      slot[k] = (slot[k] || 0) + 1; const n = slot[k]; const [dx, dy] = VN_POS[k]; const off = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * OF - (n === 1 ? OF : 0); pos[o] = { k, x: dx * SX + (dy ? off : 0), y: dy * SY + (dx ? off * (nar ? 0.9 : 0.7) : 0) }; }
    const COL = { coop: '--teal', comp: '--rose', both: '--violet', unk: '--line' };
    const active = new Set([...recs.filter(r => tieOf(r) !== 'unk').map(other), ...mNow.flatMap(x => [x.a, x.b])]);
    const nodes = [{ id: 'asus', name: pname('asus'), x: 0, y: 0, symbolSize: 60, itemStyle: { color: C.css('--blue') } },
      ...members.map(o => ({ id: o, name: pname(o), x: pos[o].x, y: pos[o].y, symbolSize: 42, itemStyle: { color: C.css({ competitor: '--rose', complementor: '--teal', supplier: '--amber', customer: '--violet' }[pos[o].k]), opacity: active.has(o) ? 1 : 0.25 }, label: { opacity: active.has(o) ? 1 : 0.4 } }))];
    const links = [
      ...recs.map((r, k) => { const s = tieOf(r); const added = newA.some(([o]) => o === other(r)), chg = !added && chgA.some(([o]) => o === other(r)), isNew = added || chg; const SW = { coop: L('合作', 'co-op'), comp: L('競爭', 'compete'), both: L('合作也競爭', 'co-op & compete') }; return { kind: 'asus', source: 'asus', target: other(r), relIdx: k, lineStyle: { color: C.css(COL[s]), width: isNew ? 7 : 3, type: s === 'unk' ? 'dashed' : 'solid', opacity: s === 'unk' ? 0.4 : 0.9, curveness: 0.05 }, label: { show: isNew, formatter: added ? L('新增', 'added') : (SW[s] ? L(`轉為${SW[s]}`, `now ${SW[s]}`) : L('有變化', 'changed')), color: C.css('--ink'), fontWeight: 700 } }; }),
      ...mNow.map(x => ({ kind: 'member', source: x.a, target: x.b, m: x, lineStyle: { color: C.css('--mute'), width: mNew.includes(x) ? 3 : 1.2, type: 'solid', opacity: 0.75, curveness: 0.25 }, label: { show: mNew.includes(x), formatter: L('新增', 'added'), color: C.css('--mute') } })),
    ];
    state.vnClick = p => { if (p.dataType === 'edge') { if (p.data.kind === 'asus') showRel(recs[p.data.relIdx]); else openDrawer(`${pname(p.data.m.a)} × ${pname(p.data.m.b)}`, `<p>${esc(p.data.m.date)} · ${esc(p.data.m.why)}</p>${evidenceHtml(refsFor(p.data.m.ids, V.ev))}`); } else if (p.data.id !== 'asus') { const r = recs.find(x => other(x) === p.data.id); if (r) showRel(r); } };
    state.vnTip = p => p.dataType === 'edge' ? (p.data.kind === 'member' ? `${esc(p.data.m.date)}<br>${esc(p.data.m.why)}` : `${esc(pname(other(recs[p.data.relIdx])))}${col()}${esc(TW[tieOf(recs[p.data.relIdx])])}`) : esc(p.data.name);
    const old = echarts.getInstanceByDom(el.querySelector('#b02c'));
    if (old) { old.setOption({ series: [{ data: nodes, links }] }); return; }
    const ch = C.mount(el.querySelector('#b02c'), { tooltip: { formatter: p => state.vnTip(p) },
      animation: true, animationDurationUpdate: 600, series: [{ type: 'graph', layout: 'none', roam: false, label: { show: true, position: 'bottom', color: C.css('--ink') }, edgeLabel: { show: true, fontSize: 11 }, data: nodes, links, edgeSymbol: ['none', 'none'] }] });
    ch.on('click', p => state.vnClick(p));
  }
  function stopPlay() { if (state.vnTimer) clearInterval(state.vnTimer); state.vnTimer = null; state.vnPlay = false; }
  const other = r => r.party_a === 'asus' ? r.party_b : r.party_a;
  const stateLbl = s => s === 'supported' ? '✓' : s === 'ended' ? (I18N.lang === 'en' ? 'ended' : '已終止') : (I18N.lang === 'en' ? 'unknown' : '未知');

  // B03 市場×資源
  async function b03(opt = {}) {
    const env = opt.env || (D.api() ? await D.q('products', {}) : await D.file('products/all.json'));
    const el = main.querySelector('#r-b03') || main.querySelector('#m-b03');
    const ATTR = ['cpu', 'npu', 'memory', 'storage', 'os', 'price', 'label'];
    const rows = opt.rows || env.records.flatMap(p => Object.entries(p.models).map(([model, a]) => ({ pid: p.participant_id, model, a })));
    el.innerHTML = panel('b03', t('b03'), metaLine({ scope: I18N.lang === 'en' ? 'catalogued AI PC models' : '已收錄的 AI PC 機種', env }),
      `<p class="note method">${t('market_note')}</p>${(env.missing || []).map(m => `<p class="warn">${esc(missTxt(m))}</p>`).join('')}
       ${rows.length ? `<div class="scroll"><table class="mx"><tr><th style="min-width:4em">${t('company')}</th>${['h_model', 'h_market', 'h_date'].map(k => `<th>${t(k)}</th>`).join('')}${ATTR.map(x => `<th>${t('a_' + x)}</th>`).join('')}<th></th></tr>
       ${rows.map((r, i) => { const any = Object.values(r.a)[0] || {}; return `<tr><td>${esc(pname(r.pid))}</td><td>${esc(r.model)}</td><td>${esc(any.market ? lbl(any.market) : t('unknown'))}</td><td>${esc(any.valid_from || t('unknown'))}</td>${ATTR.map(x => r.a[x]?.value ? `<td>${esc(r.a[x].value)}${r.a[x].currency ? ` <span class="badge">${esc(r.a[x].currency)}</span>` : ''}</td>` : `<td class="unk">${t('unknown')}</td>`).join('')}<td><button class="link" data-pr="${i}">${t('evidence')}</button></td></tr>`; }).join('')}</table></div>` : `<p class="empty">${t('not_collected')}</p>`}`);
    el.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { const r = rows[+b.dataset.pr]; openDrawer(`${pname(r.pid)} ${r.model}`, evidenceHtml(refsFor([...new Set(Object.values(r.a).flatMap(x => x.evidence_ids))], env))); });
  }

  // B04 AMC
  async function b04(from, to) {
    const env = D.api() ? await D.q('action_responses', { from, to }) : await D.file('amc/all.json');
    const groups = env.records.filter(g => { const d = g.action_event?.stat_date; return !d || (d >= from && d <= to); });
    const el = main.querySelector('#r-b04');
    const evs = groups.flatMap(g => [g.action_event, ...g.responses.map(r => r.response_event)]).filter(Boolean);
    const dated = evs.filter(e => e.stat_date), undated = evs.filter(e => !e.stat_date);
    const lanes = [...new Set(dated.map(e => (e.actors[0] || e.mentioned?.[0] || 'unknown')))];
    el.innerHTML = panel('b04', t('b04'), metaLine({ range: `${from} – ${to}`, scope: I18N.lang === 'en' ? 'recorded action→response links' : '已記錄的行動→回應關聯', env }),
      `<p class="note">${esc((env.missing || []).map(missTxt).join(' '))} ${I18N.lang === 'en' ? 'Solid = explicit; dashed = possible (inference).' : '實線＝來源明示回應；虛線＝可能關聯（推論）。'}</p>
       ${groups.length ? `<div class="chart" id="b04c" tabindex="0" role="img" aria-label="${t('b04')}"></div>` : `<p class="empty">${I18N.lang === 'en' ? 'No recorded action–response links for this period. Unknown is a valid result.' : '此期間沒有已記錄的行動與回應關聯；「未知」是合法結果。'}</p>`}
       <details class="sr-text"><summary>${t('text_eq')}</summary>${groups.map((g, i) => { const a = g.action_event; return `<div class="ev"><b>${esc(a.stat_date || t('no_date'))}</b> ${esc(pick(a.topic_zh, a.topic_en).text)}<ul>${g.responses.map(r => `<li>${r.status === 'explicit' ? t('explicit') : r.status === 'possible' ? t('possible') : t('unknown')}${col()}${esc(r.response_event ? (r.response_event.stat_date || t('no_date')) + ' ' + pick(r.response_event.topic_zh, r.response_event.topic_en).text : t('unknown'))}${r.alternatives ? `<div class="note">${esc(r.alternatives)}</div>` : ''}</li>`).join('')}</ul><button class="link" data-amc="${i}">${t('evidence')}</button></div>`; }).join('')}</details>
       ${undated.length ? `<p class="meta">${t('no_date')}${col()}${undated.length}</p>` : ''}`);
    el.querySelectorAll('[data-amc]').forEach(b => b.onclick = () => { const g = groups[+b.dataset.amc]; openDrawer(t('b04'), evidenceHtml(refsFor([...g.action_event.evidence_ids || [], ...g.responses.flatMap(r => [...(r.evidence_ids || []), ...(r.response_event?.evidence_ids || [])])], env))); });
    if (!groups.length) return;
    const nodeData = dated.map(e => ({ id: e.event_id, name: pick(e.topic_zh, e.topic_en).text.slice(0, 40), value: [e.stat_date, pname(e.actors[0] || e.mentioned?.[0] || 'unknown')] }));
    const uniq = [...new Map(nodeData.map(n => [n.id, n])).values()];
    const links = groups.flatMap(g => g.responses.filter(r => r.response_event?.stat_date && g.action_event.stat_date).map(r => ({ source: g.action_event.event_id, target: r.response_event.event_id, lineStyle: { type: r.status === 'explicit' ? 'solid' : 'dashed', width: 2, color: r.status === 'explicit' ? C.css('--blue') : C.css('--mute') } })));
    C.mount(el.querySelector('#b04c'), { tooltip: { formatter: p => esc(p.data.name || '') }, xAxis: { type: 'time', ...C.axis() }, yAxis: { type: 'category', data: lanes.map(pname), ...C.axis() },
      series: [{ type: 'graph', coordinateSystem: 'cartesian2d', data: uniq, links, symbolSize: 14, edgeSymbol: ['none', 'arrow'], label: { show: false } }] });
  }

  // B05 PARTS
  async function b05(as_of) {
    const env = await pointFile('parts', as_of);
    const el = main.querySelector('#r-b05');
    const dims = ['P', 'A', 'R', 'T', 'S'];
    const years = [...new Set(env.records.map(r => String(r.effective_date || r.observed_at || '').slice(0, 4)).filter(Boolean))].sort();
    const cell = (d, y) => new Set(env.records.filter(r => r.parts_dimension === d && String(r.effective_date || r.observed_at).startsWith(y)).map(r => r.change_id)).size;
    el.innerHTML = panel('b05', t('b05'), metaLine({ range: `≤ ${env.as_of || as_of}`, unit: I18N.lang === 'en' ? 'distinct changes' : '唯一變化數', env }),
      `<p class="note method">${I18N.lang === 'en' ? 'Counts are observed changes, not importance. A missing prior baseline means a new observation, not a proven rule change.' : '計數是觀測到的變化數，不代表重要性；缺前期基準時只算新觀察，不算已證實的規則變化。'}</p>
       ${env.records.length ? `<div class="chart" id="b05c" tabindex="0" role="img" aria-label="${t('b05')}"></div>
       <div>${env.records.map((r, i) => `<div class="ev"><b>${t('p_' + r.parts_dimension)}</b> · ${esc(r.effective_date || '')} · ${esc(lbl(r.status))}<div>${r.previous_state ? `${esc(clean(r.previous_state))} → ` : ''}${esc(clean(r.current_state))}</div><button class="link" data-gc="${i}">${t('evidence')}</button></div>`).join('')}</div>` : `<p class="empty">${t('not_observed')}</p>`}
       <details class="sr-text"><summary>${t('text_eq')}</summary><table class="mx"><tr><th></th>${years.map(y => `<th>${y}</th>`).join('')}</tr>${dims.map(d => `<tr><td>${t('p_' + d)}</td>${years.map(y => `<td>${cell(d, y)}</td>`).join('')}</tr>`).join('')}</table></details>`);
    el.querySelectorAll('[data-gc]').forEach(b => b.onclick = () => { const r = env.records[+b.dataset.gc]; openDrawer(t('p_' + r.parts_dimension), evidenceHtml(refsFor(r.evidence_ids, env))); });
    if (!env.records.length) return;
    const data = []; dims.forEach((d, i) => years.forEach((y, j) => data.push([j, i, cell(d, y)])));
    C.mount(el.querySelector('#b05c'), { tooltip: {}, xAxis: { type: 'category', data: years, ...C.axis() }, yAxis: { type: 'category', data: dims.map(d => t('p_' + d)), ...C.axis() },
      visualMap: { min: 0, max: Math.max(1, ...data.map(d => d[2])), orient: 'horizontal', left: 'center', bottom: 0, textStyle: { color: C.css('--mute') } },
      series: [{ type: 'heatmap', data, label: { show: true } }] });
  }

  // B06 經營與價值
  async function b06(target) {
    const el = main.querySelector(target || '#r-b06');
    const m = state.metric; const ps = state.mparts;
    let envs;
    if (m === 'stock_close') envs = await Promise.all(ps.map(p => D.api() ? D.q('metrics', { metric_id: m, participants: p }) : D.file(`metrics/stock_close/${p}.json`)));
    else envs = [D.api() ? await D.q('metrics', { metric_id: m, participants: ps }) : await D.file(`metrics/${m}.json`)];
    const series = envs.flatMap(e => e.records).filter(s => !s.participant_id || ps.includes(s.participant_id) || m.startsWith('fx'))
      .sort((a, b) => ps.indexOf(a.participant_id) - ps.indexOf(b.participant_id))
      .map(s => s.unit === 'TWD_thousand' ? { ...s, unit: 'TWD_100m', points: s.points.map(p => ({ ...p, value: p.value == null ? p.value : Math.round(p.value / 1000) / 100 })) } : s);
    const units = [...new Set(series.map(s => s.unit))];
    const opts = ['revenue_monthly_yoy_pct', 'revenue_monthly', 'revenue_quarterly', 'gross_margin_pct', 'stock_close', 'fx_ntd_per_usd'];
    const allP = ['asus', 'acer', 'msi', 'intel', 'amd', 'qualcomm', 'microsoft', 'nvidia'];
    const fixed = target === '#r-b06' && state.rsub === 'value';
    el.innerHTML = panel('b06', fixed ? `${t(m)}${col()}${ps.map(pname).join(L(' vs ', ' vs '))}` : t('b06'), metaLine({ range: series.length ? `${series[0].points[0]?.period_end} – ${series[0].points.at(-1)?.period_end}` : '', unit: units.map(lbl).join(' / '), scope: lbl(series[0]?.business_scope), env: envs[0] }),
      `${fixed ? '' : `<div class="filters noprint">${opts.map(o => `<button class="chip ${o === m ? 'on' : ''}" data-met="${o}">${t(o)}</button>`).join('')}</div>
       ${m.startsWith('fx') ? '' : `<div class="filters noprint">${allP.map(p => `<button class="chip ${ps.includes(p) ? 'on' : ''}" data-mp="${p}" aria-pressed="${ps.includes(p)}">${esc(pname(p))}</button>`).join('')}</div>`}`}
       <p class="note method">${t('consolidated')} ${units.length > 1 ? (I18N.lang === 'en' ? 'Different units/currencies are shown on the same chart for shape only; do not compare levels.' : '不同單位或幣別只比較走勢，不比較水準。') : ''}</p>
       ${[...new Set(envs.flatMap(e => e.missing || []).map(missTxt))].map(x => `<p class="meta method">${esc(x)}</p>`).join('')}
       ${series.length ? `<div class="chart" id="b06c" tabindex="0" role="img" aria-label="${t('b06')}"></div>` : `<p class="empty">${t('not_collected')}</p>`}
       <details class="sr-text"><summary>${t('text_eq')} / ${t('source_list')}</summary>${envs.flatMap(e => e.evidence_refs || []).slice(0, 40).map(s => `<div class="meta">${esc(s.title)} · ${esc(s.publisher || '')} ${s.url ? `<a class="link" href="${esc(s.url)}" target="_blank" rel="noopener">↗</a>` : ''}</div>`).join('')}
       ${series.map(s => `<p><b>${esc((s.participant_id ? pname(s.participant_id) : (I18N.lang === 'en' ? 'market' : '市場')))}</b> (${esc(lbl(s.unit))})${col()}${s.points.slice(-8).map(p => `${p.period_end} ${p.value ?? '—'}`).join(SEMI())}</p>`).join('')}</details>`);
    el.querySelectorAll('[data-met]').forEach(b => b.onclick = () => { state.metric = b.dataset.met; b06(target); });
    el.querySelectorAll('[data-mp]').forEach(b => b.onclick = () => { const p = b.dataset.mp; state.mparts = ps.includes(p) ? ps.filter(x => x !== p) : [...ps, p]; b06(target); });
    if (!series.length) return;
    const yAxes = units.map((u, i) => ({ type: 'value', name: lbl(u), position: i ? 'right' : 'left', scale: true, ...C.axis() }));
    const chart = C.mount(el.querySelector('#b06c'), { tooltip: { trigger: 'axis' }, xAxis: { type: 'time', ...C.axis() }, yAxis: yAxes.length ? yAxes : [{ type: 'value' }],
      dataZoom: [{ type: 'inside' }, { type: 'slider', height: 18, bottom: 4 }],
      series: series.map((s, si) => ({ name: (s.participant_id ? pname(s.participant_id) : (I18N.lang === 'en' ? 'market' : '市場')), type: 'line', showSymbol: m !== 'stock_close' && !m.startsWith('fx'), connectNulls: false, yAxisIndex: Math.max(0, units.indexOf(s.unit)), data: s.points.map(p => [p.period_end, p.value]),
        ...(si === 0 && target === '#r-b06' && state.rsub === 'value' && state.markers?.length ? { markLine: { symbol: 'none', silent: false, label: { show: true, formatter: p => p.data.short, color: C.css('--mute'), fontSize: 10, rotate: 0 }, lineStyle: { color: C.css('--violet'), type: 'dashed', width: 1 },
          tooltip: { formatter: p => esc(p.data.full) }, data: state.markers.map(c => ({ xAxis: c.date, short: c.parts_dimension, full: `${c.date} ${clean(c.current_state)}` })) } } : {}) })) });
    if (chart && target === '#r-b06' && state.rsub === 'value' && state.onZoom) {
      const day = v => new Date(v + 8 * 3600e3).toISOString().slice(0, 10);
      const all = series.flatMap(s => s.points.map(p => p.period_end)).sort(), first = all[0], last = all.at(-1);
      chart.on('datazoom', () => {
        const ext = chart.getModel().getComponent('xAxis', 0).axis.scale.getExtent();
        const lo = day(ext[0]), hi = day(ext[1]);
        state.onZoom(lo, hi, lo <= first && hi >= last);
      });
    }
    if (state.rsub === 'value' && state.markers?.length) el.insertAdjacentHTML('beforeend', `<p class="note method">${I18N.lang === 'en' ? 'Dashed lines mark dated game turning points (PARTS): P = Players, A = Added value, R = Rules, T = Tactics, S = Scope. Hover or tap a line for the event. Co-occurrence is context, not causation.' : '虛線標示有日期的賽局轉折（PARTS 賽局理論）：P＝參與者、A＝附加價值、R＝規則、T＝戰術、S＝範圍。滑過或點虛線可看是什麼事件；同時出現只是脈絡，不代表因果。'}</p>`);
  }

  // B07 PESTEL
  async function b07(as_of, compare_to) {
    const env = await pointFile('factors', as_of);
    const prev = compare_to ? await pointFile('factors', compare_to) : null;
    const el = main.querySelector('#r-b07');
    const dims = ['P', 'E', 'S', 'T', 'En', 'L'];
    el.innerHTML = panel('b07', t('b07'), metaLine({ range: `≤ ${env.as_of || as_of}`, scope: I18N.lang === 'en' ? 'monitored factors' : '固定監測因素', env }),
      `${(env.missing || []).map(m => `<p class="note">${esc(missTxt(m))}</p>`).join('')}<div class="pestel">${dims.map(d => { const fs = env.records.filter(f => f.dimension === d);
        return `<div class="card"><b>${t('dim_' + d)}</b>${fs.length ? fs.map(f => { const p = prev?.records.find(x => x.factor_id === f.factor_id); const nm = pick(f.name_zh, f.name_en).text || (I18N.lang === 'en' ? 'Factor' : '因素');
          return `<div class="ev"><div>${esc(nm)}</div><div class="d"><span class="tag">${t('fs_' + (f.version === 0 ? 'insufficient' : f.state)) }</span>${f.version === 0 ? '' : esc(f.as_of)}${p ? ` · ${t('compare_to')}${col()}${t('fs_' + (p.version === 0 ? 'insufficient' : p.state))}` : ''}</div>${f.gap ? `<div class="note">${esc(f.gap)}</div>` : ''}</div>`; }).join('') : `<p class="note">${t('fs_insufficient')}</p>`}</div>`; }).join('')}</div>`);
  }

  // ---------------- COMPANIES, MARKET & HISTORY (W04) ----------------
  async function market() {
    const cov = await D.file('coverage.json');
    const byYear = {};
    for (const r of cov.records.sources_by_month) { const y = r.month.slice(0, 4); (byYear[y] ||= { src: 0, ev: 0 }).src += r.n; }
    for (const r of cov.records.events_by_month) { const y = (r.month || '').slice(0, 4); if (y) (byYear[y] ||= { src: 0, ev: 0 }).ev += r.n; }
    main.innerHTML = `<section class="sec"><div class="sec-hd"><h2>${t('nav_market')}</h2><span class="meta">${t('data_through')} ${esc(IDX.as_of)}</span></div>
      <div id="r-b06"></div><section id="fa-period"><h3 class="ov-h">${L('逐期行動：各類別與清單', 'Actions by period: categories and list')}</h3><div id="fa-tabs"></div><div id="r-b01"></div></section><div id="m-b03"></div>
      ${panel('cov', t('coverage'), metaLine({ env: cov }), `<p class="note method">${t('sample_note')}</p><table class="mx"><tr><th>${t('year')}</th><th>${t('sources_n')}</th><th>${t('events_n')}</th></tr>${IDX.years.map(y => `<tr><td>${y}</td><td>${byYear[y]?.src || `<span class="unk">${t('not_collected')}</span>`}</td><td>${byYear[y]?.ev || `<span class="unk">${t('not_collected')}</span>`}</td></tr>`).join('')}</table>
        <details><summary>${t('metrics_n')}</summary><table class="mx">${cov.records.metrics.map(m => `<tr><td>${esc(t(m.metric_id))}</td><td>${esc(m.participant_id ? pname(m.participant_id) : (I18N.lang === 'en' ? 'market' : '市場'))}</td><td>${esc(m.earliest)} – ${esc(m.latest)}</td><td>${m.n}</td></tr>`).join('')}</table></details>`)}
      ${panel('hist', t('history'), '', `<p class="note method">${I18N.lang === 'en' ? 'Each historical point is a fixed view of the shared data as of that date; later data never rewrites it.' : '每個歷史時點是共用資料在該日的固定視角；之後的資料不會改寫它。'}</p><div class="filters">${IDX.points.map(p => `<button class="chip" data-hp="${p}">${p}</button>`).join('')}</div>`)}</section>`;
    main.querySelectorAll('[data-hp]').forEach(b => b.onclick = () => { const y = b.dataset.hp.slice(0, 4); state.research = { ...state.research, view: 'cmp', a: String(Math.max(2023, y - 1)), b: y }; location.hash = '#/research/actions'; });
    await b06('#r-b06');
    await periodView(main);
    const m3 = main.querySelector('#m-b03'); m3.innerHTML = '<div id="mc-wrap"></div><div id="r-b03"></div>';
    const penv = D.api() ? await D.q('products', {}) : await D.file('products/all.json');
    modelTable(m3.querySelector('#mc-wrap'), productRows(penv, await D.file('products/platform_npu.json').catch(() => null)), penv);
    { // V3-17: the n= behind the public #5/#6 grids lives here (desk-only research view)
      const g = b17Grids(b17Stats(b17Rows(penv)), true);
      m3.querySelector('#mc-wrap').insertAdjacentHTML('beforebegin', panel('mk-b17', L('B.17 價格帶、首發速度、平台押注（含 n=，驗收用）', 'B.17 grids with n= (acceptance)'), `<span>${esc(THIN())}</span>`, g.bandGrid + g.lagGrid + g.mixGrid));
    }
    await b03();
  }

  // ---------------- AGENT (W05): chat window opened by the robot button (Owner 12/15: no separate page) ----------------
  const ROBOT = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5v3"/><circle cx="12" cy="2.5" r="1" fill="currentColor"/><rect x="4" y="6" width="16" height="12" rx="4"/><circle cx="9" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="M9.5 15.5h5"/><path d="M2 11v3M22 11v3"/><path d="M9 18v2.5h6V18"/></svg>';
  const getNick = () => { try { return localStorage.getItem('g2-nick') || ''; } catch { return ''; } };
  let chatBusy = false;
  function chatEl() {
    let c = document.getElementById('chat');
    if (c) return c;
    const api = D.api();
    c = document.createElement('aside'); c.id = 'chat'; c.className = 'chat noprint'; c.hidden = true; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'false');
    c.innerHTML = `<header class="chat-hd"><span class="chat-av">${ROBOT}</span><div class="chat-ttl"><b data-l="nav_agent"></b><small data-l2="only"></small></div>
        <button type="button" class="chat-x" id="chat-x"><span aria-hidden="true">×</span></button></header>
      <div class="chat-log" id="chat-log" aria-live="polite"></div>
      <form class="chat-in" id="f-ask" autocomplete="off">
        <div class="chat-nick"><label for="q-nick" data-l2="nick"></label><input id="q-nick" name="nickname" maxlength="40" autocomplete="nickname" value="${esc(getNick())}"></div>
        <div class="chat-row"><textarea id="q-text" name="question" rows="1" maxlength="300"></textarea>
          <button class="chat-send" type="submit" ${api ? '' : 'disabled'}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg></button></div>
        ${api ? `<span class="chat-log-note" data-l2="lognote"></span>` : ''}
      </form>`;
    document.body.appendChild(c);
    const log = c.querySelector('#chat-log'), form = c.querySelector('#f-ask'), ta = c.querySelector('#q-text');
    const hello = document.createElement('div'); hello.className = 'msg bot hello'; log.appendChild(hello);
    chatLabels();
    c.querySelector('#chat-x').onclick = closeChat;
    log.addEventListener('click', e => { const ae = e.target.closest('[data-ae]'); if (ae) { e.preventDefault(); const li = document.getElementById(ae.dataset.ae); if (li) { const dt = li.closest('details'); if (dt) dt.open = true; li.scrollIntoView({ behavior: 'smooth', block: 'center' }); li.classList.add('flash'); setTimeout(() => li.classList.remove('flash'), 1200); } return; } const b = e.target.closest('[data-q]'); if (b) { ta.value = b.dataset.q; ta.focus(); grow(); } });
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    form.onsubmit = e => { e.preventDefault(); const q = ta.value.trim(); if (!q || chatBusy || !D.api()) return;
      const nick = c.querySelector('#q-nick').value.trim(); try { localStorage.setItem('g2-nick', nick); } catch {}
      if (!nick) { addMsg('bot', `<p class="note">${esc(L('請先在上方填暱稱（Moodle 白名單上的名字）。', 'Enter your nickname (as on the Moodle allowlist) first.'))}</p>`); c.querySelector('#q-nick').focus(); return; }
      addMsg('me', `<p>${esc(q)}</p>`); ta.value = ''; grow();
      ask({ mode: 'ask', question: q, nickname: nick, filters: {}, lang: I18N.lang }, form); };
    return c;
  }
  function chatLabels() {
    const c = document.getElementById('chat'); if (!c) return;
    const api = D.api();
    const T2 = { only: L('只用研究資料庫回答，不補模型知識', 'Answers only from the research database'), nick: L('暱稱', 'Nickname'), lognote: L('提問會連同暱稱記錄，供小組檢視。', 'Questions are logged with your nickname for the team.') };
    c.querySelectorAll('[data-l]').forEach(e => { e.textContent = t(e.dataset.l); });
    c.querySelectorAll('[data-l2]').forEach(e => { e.textContent = T2[e.dataset.l2]; });
    c.setAttribute('aria-label', t('nav_agent'));
    c.querySelector('#chat-x').setAttribute('aria-label', L('關閉', 'Close'));
    c.querySelector('#q-nick').placeholder = L('Moodle 白名單上的暱稱', 'Nickname on the Moodle allowlist');
    c.querySelector('.chat-nick').title = L('提問紀錄（暱稱、問題、回答）會保存在研究站後台，供小組檢視。', 'Questions are logged with your nickname and the answer for the team to review.');
    c.querySelector('#q-text').placeholder = L('輸入問題，Enter 送出', 'Type a question, Enter to send');
    c.querySelector('.chat-send').setAttribute('aria-label', t('submit'));
    const sug = [L('華碩的毛利率和同業比如何？', 'How does ASUS gross margin compare with peers?'), L('宏碁和微星 2025 年在 AI PC 上做了什麼？', 'What did Acer and MSI do in AI PCs in 2025?'), L('華碩今年營收成長來自哪裡？', 'Where is ASUS revenue growth coming from this year?')];
    c.querySelector('.hello').innerHTML = `<p>${esc(L('嗨！我是華碩 AI PC 競合研究站的研究助理。直接問問題就好，我會從問題判斷要查哪些公司與期間；資料不足時會直接說。', 'Hi! I am the research assistant of the ASUS AI PC Observatory. Just ask; I work out the companies and period from your question, and say so when the evidence is not enough.'))}</p>
      ${api ? `<div class="chat-sug">${sug.map(q => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : `<p class="warn" id="agent-preview">${esc(t('preview_only'))}</p>`}`;
  }
  function addMsg(who, html, state) {
    const log = document.getElementById('chat-log');
    const m = document.createElement('div'); m.className = `msg ${who}${who === 'bot' && state ? ' agent-out' : ''}`; if (state) m.dataset.state = state; m.innerHTML = html;
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  }
  async function ask(body, form) {
    if (chatBusy) return; chatBusy = true; form.querySelectorAll('button').forEach(b => b.disabled = true);
    const out = addMsg('bot', '', 'validating');
    const log = document.getElementById('chat-log');
    const show = (st, extra = '') => { const l = t('st_' + st); out.dataset.state = st; const done = !!extra || ['success', 'insufficient', 'rejected', 'failed', 'rate_limited'].includes(st);
      out.innerHTML = done ? `<span class="state">${esc(l.startsWith('st_') ? '' : l)}</span>${extra}` : `<span class="typing"><i></i><i></i><i></i></span><span class="state">${esc(l.startsWith('st_') ? t('st_generating') : l)}</span>`; log.scrollTop = log.scrollHeight; };
    try {
      show('validating');
      const r = await D.agentCreate(body);
      let st = r.status, res = r;
      for (let i = 0; i < 90 && !['success', 'insufficient', 'rejected', 'failed', 'rate_limited'].includes(st); i++) {
        show(st); await new Promise(z => setTimeout(z, 2000)); res = await D.agentGet(r.request_id, r.token); st = res.status;
      }
      // Still not finished after polling: say so instead of leaving the spinner running (12/16).
      if (!['success', 'insufficient', 'rejected', 'failed', 'rate_limited'].includes(st)) { st = 'failed'; res = { ...res, status: 'failed', reason: 'timeout', output: null }; }
      show(st, renderAgentOutput(res, st));
      out.scrollIntoView({ block: 'start' });
    } catch (e) { const code = e.body?.error || e.message; const M = { invalid_course_access: L('這個暱稱不在 Moodle 白名單上，請確認拼字或聯絡小組。', 'This nickname is not on the allowlist. Check the spelling or contact the team.'), nickname_required: L('請先輸入暱稱（1–40 字）。', 'Enter a nickname (1–40 characters) first.'), daily_quota: L('今天的免費資料庫額度已用完，問問 Agent 會在台北時間早上 8 點自動恢復。網站其他頁面不受影響。', 'Today\'s free database quota is used up. The agent comes back automatically at 08:00 Taipei time; the rest of the site still works.'), 'Failed to fetch': L('連不上 Agent 服務，請稍後再試。', 'Could not reach the agent service. Please try again later.') };
      show(e.status === 429 ? 'rate_limited' : 'failed', `<p class="note">${esc(M[code] || (e.status === 429 ? L('提問次數已達上限，請稍後再試。', 'Question limit reached. Please try again later.') : code))}</p>`); }
    finally { chatBusy = false; form.querySelectorAll('button').forEach(b => b.disabled = !D.api()); }
  }
  function openChat() {
    const c = chatEl(); chatLabels(); c.hidden = false; document.body.classList.add('chat-open');
    const fab = document.getElementById('fab'); if (fab) fab.setAttribute('aria-expanded', 'true');
    const nick = c.querySelector('#q-nick'); (nick.value ? c.querySelector('#q-text') : nick).focus({ preventScroll: true });
  }
  function closeChat() {
    const c = document.getElementById('chat'); if (c) c.hidden = true; document.body.classList.remove('chat-open');
    const fab = document.getElementById('fab'); if (fab) { fab.setAttribute('aria-expanded', 'false'); fab.focus({ preventScroll: true }); }
    if (/^#\/?agent/.test(location.hash)) history.replaceState(null, '', '#/home');
  }
  // Renders the Worker's run shape: output.{program_answer | direct_answer, observations, frameworks, history_vs_current,
  // asus_implications, alternatives, gaps} and manifest.items (everything sent to the model, numbered for [n] refs).
  function renderAgentOutput(res, st) {
    const o = res?.output, m = res?.manifest || {};
    const why = { timeout: L('這題處理太久（AI 模型回應太慢），系統已停止，請再問一次。', 'This question took too long (the AI model was slow) and was stopped. Please ask again.'), model_failed: L('AI 模型（Gemini 免費版）暫時忙碌，這次沒有產生結果，請約 1 分鐘後再試一次。', 'The AI model (Gemini free tier) was busy and returned no result. Please try again in about a minute.'), engine_error: L('資料庫正在更新（每天固定排程會短暫鎖定約幾分鐘），這次沒有完成，請過 2～3 分鐘再問一次。', 'The research database was being refreshed (a scheduled update locks it for a few minutes). Please ask again in 2–3 minutes.'), data_updating: L('資料庫正在更新（每天固定排程會短暫鎖定約幾分鐘），這次沒有完成，請過 2～3 分鐘再問一次。', 'The research database was being refreshed (a scheduled update locks it for a few minutes). Please ask again in 2–3 minutes.'), no_triage_batch: L('目前還沒有完成分流的新聞批次可以探索。', 'No triaged news batch is available yet.') }[res?.reason || res?.error];
    if (why && !o) return `<p class="note">${esc(why)}</p>${m.items?.length ? `<p class="meta">${L(`已取出 ${m.items.length} 則資料，但未送出結果。`, `${m.items.length} items were retrieved but no result was produced.`)}</p>` : ''}`;
    if (!o && !m.items) return res?.reason ? `<p class="note">${esc(res.reason)}</p>` : '';
    const en = I18N.lang === 'en', tx = x => esc(en ? x.text_en || x.text_zh : x.text_zh || x.text_en || '');
    // [n] jumps to source n of THIS answer inside the chat (ids are per answer; a plain #aeN hash would route the page)
    const pre = 'ae' + Math.random().toString(36).slice(2, 7) + '-';
    // href = the source itself, so a copied answer keeps real links; a click still jumps to the source list in the chat
    const urlOf = n => (m.items || []).find(i => i.n === n)?.url || '#';
    const refs = ns => (ns || []).length ? ` <span class="refs">[${ns.map(n => `<a href="${esc(urlOf(n))}" data-ae="${pre}${n}">${n}</a>`).join(', ')}]</span>` : '';
    const list = (title, arr, f) => arr?.length ? `<section><h4>${esc(title)}</h4><ul>${arr.map(f).join('')}</ul></section>` : '';
    const parts = [];
    const cutoff = m.cutoff || m.cutoff_day;
    const tpeT = v => { const d = Date.parse(v); return String(v).length > 10 && d ? new Date(d + 8 * 36e5).toISOString().slice(0, 16).replace('T', ' ') : String(v); };
    if (cutoff) parts.push(`<p class="meta">${t('cutoff')}${col()}${esc(tpeT(cutoff))}${m.window ? ` · ${L('查詢期間', 'Window')} ${esc(String(m.window.from || '').slice(0, 10))} – ${esc(String(m.window.to || '').slice(0, 10))}` : ''}</p>`);
    if (o?.program_answer) { const pa = o.program_answer; const cmp = pa.comparison || []; parts.push(`<section><h4>${cmp.length ? L('和同業比較（程式計算）', 'Compared with peers (program-computed)') : L('程式查得的數字', 'Verified figures')}</h4>${cmp.length ? cmp.map(c => `<p class="cmp"><b>${esc(en ? c.en : c.zh)}</b></p>`).join('') + `<h4>${L('各家數字', 'Figures')}</h4>` : `<p>${esc(en ? pa.text_en : pa.text_zh)}</p>`}${(pa.figures || []).length ? `<ul>${pa.figures.map(f => `<li>${esc(pname(f.participant_id))} · ${esc(f.period_start)}–${esc(f.period_end)} · ${esc(f.value)} ${esc(f.unit)}${f.yoy_pct !== undefined ? ` · ${esc(L('年增', 'YoY'))} ${esc((f.yoy_pct > 0 ? '+' : '') + f.yoy_pct)}%` : ''}</li>`).join('')}</ul>` : ''}</section>`); }
    if (o?.direct_answer) {
      parts.push(`<section><h4>${L('回答', 'Answer')}</h4><p class="answer ${esc(o.direct_answer.status)}">${tx(o.direct_answer)}${refs(o.direct_answer.refs)}</p></section>`);
      parts.push(list(L('有據觀察', 'Evidence-backed observations'), o.observations, x => `<li>${tx(x)}${refs(x.refs)}${(x.excerpts || []).map(e => `<blockquote>[${e.n}]「${esc(e.excerpt)}」</blockquote>`).join('')}</li>`));
      parts.push(list(L('適用框架', 'Frameworks'), o.frameworks, x => `<li><b>${esc(x.framework)}</b> ${tx(x)}${refs(x.refs)}</li>`));
      parts.push(list(L('歷史與當期差異', 'History vs current'), o.history_vs_current, x => `<li>${tx(x)}${refs([...(x.before_refs || []), ...(x.after_refs || [])])}</li>`));
      parts.push(list(L('對華碩可能意涵（推論）', 'Possible implications for ASUS (inference)'), o.asus_implications, x => `<li>${tx(x)}${refs(x.refs)}</li>`));
      parts.push(list(L('替代解釋', 'Alternative explanations'), (o.alternatives || []).filter(x => !/^(無|没有|沒有|none|n\/a|no other)/i.test(String(x.text_zh || x.text_en || '').trim())), x => `<li>${tx(x)}</li>`));
    }
    const gaps = [...(o?.gaps || []).map(g => en ? g.text_en || g.text_zh : g.text_zh), ...(m.gaps || []), ...(res.dropped?.length ? [L(`模型輸出中有 ${res.dropped.length} 項未通過驗證，未顯示。`, `${res.dropped.length} model item(s) failed validation and are not shown.`)] : [])].filter(Boolean);
    parts.push(list(L('缺口與限制', 'Gaps and limits'), gaps, g => `<li>${esc(g)}</li>`));
    const items = m.items || [];
    // Cited sources first; the rest of what was retrieved sits folded below (Owner 12/15: 30 sources for one cited
    // item read as noise). Numbers stay the same so [n] links still work.
    const citedN = new Set([o?.direct_answer?.refs, ...['observations', 'frameworks', 'asus_implications'].flatMap(k => (o?.[k] || []).map(x => x.refs || [...(x.before_refs || []), ...(x.after_refs || [])])), ...(o?.history_vs_current || []).map(x => [...(x.before_refs || []), ...(x.after_refs || [])])].flat().filter(Number.isInteger));
    const srcLi = i => `<li id="${pre}${i.n}" value="${i.n}">${esc(i.date || '')} · ${esc(i.publisher || '')} · ${(() => { const tt = /^https?:\/\//.test(String(i.title || '')) || !i.title ? L('原文連結', 'Original') : i.title; return i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(tt)}</a>` : esc(tt); })()}${(() => { const ex = i.excerpt || (i.excerpts || []).map(e => typeof e === 'string' ? e : e?.text || e?.excerpt).filter(Boolean)[0] || i.summary; const ext = String(ex || '').replace(/&(?:amp;)?nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); return ext && ext !== String(i.title || '').trim() ? `<div class="d">「${esc(ext.slice(0, 240))}」</div>` : ''; })()}</li>`;
    const citedI = items.filter(i => citedN.has(i.n)), restI = items.filter(i => !citedN.has(i.n));
    if (items.length) parts.push(`<section><h4>${L('引用來源', 'Cited sources')}（${citedI.length}）</h4>${citedI.length ? `<ol class="agent-src">${citedI.map(srcLi).join('')}</ol>` : ''}${restI.length ? `<details class="agent-more"><summary>${L(`其他檢索到但未引用的資料（${restI.length}）`, `Retrieved but not cited (${restI.length})`)}</summary><ol class="agent-src">${restI.map(srcLi).join('')}</ol></details>` : ''}</section>`);
    // No PDF button: on phones the browser printed the page under the chat, not the answer (Owner 12/15).
    return parts.join('');
  }

  // ---------------- router ----------------
  const PAGES = { home, intel, research, market };
  // One render at a time: a click while a page is still loading (slow API) waits and then renders the latest hash,
  // instead of two renders racing over <main> (which showed "Cannot set properties of null").
  let routing = false, rerun = false;
  async function route() {
    if (!IDX) return; // still booting: boot calls route() once the index is loaded
    if (routing) { rerun = true; return; }
    routing = true;
    try { do { rerun = false; await render(); } while (rerun); } finally { routing = false; }
  }
  let lastNavKey = null;
  async function render() {
    C.disposeAll(); closeDrawer(); stopPlay(); voiceStop(); state.vn = null; document.body.classList.remove('hf-open');
    const [k, qs] = (location.hash.replace(/^#\/?/, '') || 'home').split('?');
    const hp = new URLSearchParams(qs || '');
    if (k.startsWith('research') || k.startsWith('market')) { if (/^[a-z_]+$/.test(hp.get('metric') || '')) state.metric = hp.get('metric'); if (hp.has('comp')) state.research.comp = hp.get('comp') || null; const v = hp.get('view'); state.research.deep = !!v; if (['month', 'cum', 'cmp'].includes(v)) state.research.view = v; if (/^\d{4}-\d{2}$/.test(hp.get('month') || '')) state.research.month = hp.get('month'); if (/^\d{4}$/.test(hp.get('a') || '')) state.research.a = hp.get('a'); if (/^\d{4}$/.test(hp.get('b') || '')) state.research.b = hp.get('b'); }
    const [k0, sub] = k.split('/'); state.rsub = k0 === 'research' ? (sub || null) : (k0 === 'home' || !k0) && FACETS.some(f => f[0] === hp.get('f')) ? hp.get('f') : null; state.markers = null;
    if ((k0 === 'home' || !k0) && /^[a-z_0-9]+$/.test(hp.get('metric') || '')) state.metric = hp.get('metric');
    const page = PAGES[k0] ? k0 : 'home';
    // A new page opens at the top (Owner 12/16). Same page (home with or without a card sheet, chip and filter
    // changes) keeps its place, so closing a card sheet still returns to where the reader was.
    const navKey = page === 'research' ? `research/${sub || ''}` : page;
    if (lastNavKey !== null && navKey !== lastNavKey) window.scrollTo(0, 0);
    lastNavKey = navKey;
    if (k0 === 'agent') setTimeout(openChat, 0); // old links to #/agent open the chat window over home
    renderNav(page);
    try { await PAGES[page](); } catch (e) { console.error(e); main.innerHTML = `<p class="warn">${esc(e.message)}</p>`; }
    main.dataset.page = page;
    pager(page);
    document.body.dataset.ready = '1';
  }
  // Page-to-page navigation from the course site: PREV / NEXT at the bottom, swipe on touch, ← → on keyboard,
  // and a floating button to the Ask agent.
  function pager(page) {
    const i = NAV.findIndex(n => n[0] === page); if (i < 0) return;
    const P = NAV[i - 1], N = NAV[i + 1], L2 = (zh, en) => (I18N.lang === 'en' ? en : zh);
    main.insertAdjacentHTML('beforeend', `<nav class="fx-pager noprint" aria-label="${L2('換頁', 'Pages')}">
      ${P ? `<button type="button" class="p" data-go="${P[0]}"><small>← PREV · 0${i}</small>${esc(t(P[1]))}</button>` : '<span></span>'}
      <span class="hint">${L2('左右滑動或按 ← → 切換頁面', 'Swipe or press ← → to switch pages')}</span>
      ${N ? `<button type="button" class="n" data-go="${N[0]}"><small>NEXT · 0${i + 2} →</small>${esc(t(N[1]))}</button>` : '<span></span>'}</nav>`);
    let fab = document.getElementById('fab');
    if (!fab) { fab = document.createElement('button'); fab.type = 'button'; fab.id = 'fab'; fab.className = 'fab noprint'; fab.setAttribute('aria-controls', 'chat'); fab.setAttribute('aria-expanded', 'false'); fab.innerHTML = ROBOT;
      fab.onclick = () => (document.body.classList.contains('chat-open') ? closeChat() : openChat()); document.body.appendChild(fab); }
    fab.setAttribute('aria-label', t('nav_agent')); fab.title = t('nav_agent'); chatLabels();
  }
  const goRel = d => { const i = NAV.findIndex(n => n[0] === main.dataset.page); const n = NAV[i + d]; if (i >= 0 && n) location.hash = '#/' + n[0]; };
  window.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target.closest('input,textarea,select,[contenteditable],.chart,video') || document.body.classList.contains('hf-open') || !document.getElementById('drawer').hidden) return;
    goRel(e.key === 'ArrowLeft' ? -1 : 1);
  });
  let tx0 = null, ty0 = 0;
  main.addEventListener('touchstart', e => { const el = e.target.closest('.team-row,.scroll,.chart,.stock-row,table,.seg,video'); tx0 = el ? null : e.touches[0].clientX; ty0 = e.touches[0].clientY; }, { passive: true });
  main.addEventListener('touchend', e => { if (tx0 == null || document.body.classList.contains('hf-open')) return; const dx = e.changedTouches[0].clientX - tx0, dy = e.changedTouches[0].clientY - ty0; tx0 = null; if (Math.abs(dx) > 90 && Math.abs(dx) > 2.2 * Math.abs(dy)) goRel(dx < 0 ? 1 : -1); }, { passive: true });
  document.addEventListener('click', e => { const a = e.target.closest('[data-chat]'); if (a) { e.preventDefault(); openChat(); } });
  window.addEventListener('hashchange', route);
  window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (document.body.classList.contains('chat-open')) { closeChat(); return; } if (document.body.classList.contains('hf-open')) location.hash = '#/home'; });
  D.index().then(async idx => { IDX = idx; for (const p of idx.participants) PNAME[p.id] = p; await loadTies(); I18N.set(I18N.lang); route(); })
    .catch(e => { main.innerHTML = `<p class="warn">${esc(e.message)}</p>`; });
})();
