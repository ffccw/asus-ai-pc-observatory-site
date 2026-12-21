// UI strings only. Research data carries its own zh/en fields; source excerpts are never translated.
(function () {
  const S = {
    skip: ['跳到主要內容', 'Skip to main content'],
    site_name: ['華碩 AI PC 競合研究站', 'ASUS AI PC Coopetition Observatory'],
    site_short: ['華碩 AI PC 競合研究站', 'ASUS AI PC Observatory'],
    nav_home: ['首頁', 'Home'], nav_intel: ['今日情報', 'Daily Intel'], nav_research: ['競合研究', 'Coopetition Research'],
    nav_market: ['研究者檢視（驗收用）', 'Researcher view (acceptance)'], nav_agent: ['問問 Agent', 'Ask Agent'],
    hero_t: ['用同一套累積資料，追蹤華碩在 AI PC 的競合變化', 'One cumulative dataset to track ASUS’s coopetition in AI PCs'],
    hero_p: ['2023 年起的企業行動、價值網關係、產品與資源、行動回應、賽局規則、經營數據與 PESTEL，全部可追到來源。', 'Company actions, value-net relations, products and resources, responses, game rules, financials and PESTEL since 2023 — every number traceable to a source.'],
    latest_insight: ['最新已核准研究發現', 'Latest approved findings'],
    no_report_pub: ['目前沒有已核准發布的月報。新版月報須經 Owner 核准後才會公開。', 'No monthly report has been approved for publication yet. New reports go public only after Owner approval.'],
    data_status: ['資料狀態', 'Data status'], updated: ['資料更新', 'Data updated'], site_updated: ['網站更新', 'Site updated'], update_slots: ['網站每天 08:17、19:23（台北時間）定時更新', 'The site updates daily at 08:17 and 19:23 (Taipei time)'], data_through: ['資料截至', 'Data through'],
    events_n: ['唯一事件', 'Unique events'], sources_n: ['來源', 'Sources'], metrics_n: ['財務／市場指標', 'Financial/market data points'],
    recent_asus: ['最近的華碩相關核心事件', 'Recent core ASUS events'], go: ['前往', 'Open'], team: ['小組與課程影片', 'Team & course video'],
    filters: ['篩選', 'Filters'], relevance: ['相關性', 'Relevance'], core: ['核心', 'Core'], extended: ['延伸', 'Extended'], background: ['背景', 'Background'],
    role: ['價值網位置', 'Value-net role'], company: ['企業', 'Company'], all: ['全部', 'All'], category: ['行動類別', 'Action category'],
    from: ['起', 'From'], to: ['迄', 'To'], search: ['關鍵詞', 'Keyword'], show_sources: ['查看來源', 'Show sources'], no_events: ['此條件下沒有事件', 'No events for these filters'],
    not_collected: ['此期間尚未收集（不是 0）', 'Not collected for this period (not zero)'], zero: ['已收集，但此條件下為 0', 'Collected; zero for these filters'],
    view_month: ['月份', 'Month'], view_cum: ['累積', 'Cumulative'], view_cmp: ['比較', 'Compare'], period: ['研究期間', 'Period'],
    b01: ['企業行動', 'Company actions'], b02: ['動態價值網', 'Dynamic value net'], b03: ['市場共同性 × 資源相似性', 'Market commonality × resource similarity'],
    b04: ['行動與回應（AMC）', 'Actions & responses (AMC)'], b05: ['賽局演變（PARTS）', 'Game changes (PARTS)'], b06: ['經營與價值', 'Operating results & value'], b07: ['PESTEL 環境', 'PESTEL environment'],
    h_model: ['機種', 'Model'], h_market: ['市場', 'Market'], h_date: ['日期', 'Date'], a_cpu: ['處理器', 'CPU'], a_npu: ['NPU', 'NPU'], a_memory: ['記憶體', 'Memory'], a_storage: ['儲存', 'Storage'], a_os: ['作業系統', 'OS'], a_price: ['價格', 'Price'], a_label: ['標示', 'Label'],
    untranslated: ['未翻譯', 'not translated'], reports: ['月報', 'Monthly reports'], unpublished: ['未發布', 'Not published'], month_unpub: ['這個月份沒有已核准的月報，不以舊稿或範例代替。', 'No approved report for this month; no old draft or sample is shown instead.'],
    preview: ['私人預覽（未核准）', 'Private preview (not approved)'],
    count_note: ['計數為唯一事件；多企業共同事件會出現在各企業，但總數不重複計算。只有明確事件日的事件以事件日統計，其餘以公告日代理。', 'Counts are unique events. A joint event appears under each company but is counted once in totals. Events use the actual event date when known, otherwise the publication date as a proxy.'],
    sample_note: ['自動收集自 2026-11 起；2023–2025 為人工整理的歷史基準，屬觀測樣本，不代表整個市場的行動總量。', 'Automated collection began 2026-11; 2023–2025 is a curated historical baseline. This is an observed sample, not the market’s total activity.'],
    as_of: ['時點', 'As of'], compare_to: ['比較時點', 'Compare to'], baseline_missing: ['無前期基準（初始狀態）', 'No prior baseline (initial state)'],
    coop: ['合作', 'Cooperation'], comp: ['競爭', 'Competition'], evidence: ['證據', 'Evidence'], close: ['關閉', 'Close'],
    unknown: ['未知', 'Unknown'], explicit: ['明示回應', 'Explicit response'], possible: ['可能關聯（推論）', 'Possible link (inference)'],
    no_date: ['日期不明（不列入時間差）', 'Date unknown (excluded from lags)'], not_observed: ['未觀測；不代表沒有變化。', 'Not observed — this does not mean nothing changed.'],
    consolidated: ['公司整體合併數字，不是 PC 或 AI PC 單項獲利。', 'Company-wide consolidated figures, not PC or AI PC profit.'],
    unit: ['單位', 'Unit'], scope: ['範圍', 'Scope'], range: ['期間', 'Range'], source_list: ['來源', 'Sources'], text_eq: ['文字版資料', 'Data as text'],
    agent_intro: ['直接問問題，不用選公司或時間；Agent 會從問題判斷要查哪些公司與期間，只用研究資料庫裡的證據回答，資料不足時會直接說。', 'Just ask: no company or date to pick. The agent infers the companies and period from your question and answers only from evidence in the research database; it says so when evidence is insufficient.'],
    explore: ['群組探索', 'Group explore'], ask: ['問問 Agent', 'Ask'], group: ['群組', 'Group'], question: ['研究問題', 'Research question'], submit: ['送出', 'Submit'],
    preview_only: ['預覽模式：此網站版本未連接 Agent 服務，無法送出。', 'Preview mode: this build is not connected to the agent service.'],
    pdf: ['下載 PDF', 'Download PDF'], cutoff: ['資料截止', 'Data cutoff'], desk: ['私人工作台', 'Private workstation'],
    st_idle: ['待送出', 'Idle'], st_validating: ['檢查中', 'Validating'], st_retrieving: ['檢索證據', 'Retrieving evidence'], st_generating: ['生成中', 'Generating'],
    st_validating_output: ['驗證輸出', 'Validating output'], st_success: ['完成', 'Done'], st_insufficient: ['證據不足', 'Insufficient evidence'], st_rejected: ['已拒絕', 'Rejected'],
    st_failed: ['失敗', 'Failed'], st_rate_limited: ['已達使用上限', 'Rate limited'],
    g_competitor: ['競爭者', 'Competitors'], g_complementor: ['互補者', 'Complementors'], g_supplier: ['供應商', 'Suppliers'], g_customer: ['顧客', 'Customers'], g_environment: ['環境', 'Environment'], g_asus: ['華碩', 'ASUS'], g_unknown: ['未知', 'Unknown'],
    c_product_tech: ['產品與技術', 'Product & technology'], c_price_market: ['價格與市場', 'Price & market'], c_partnership_platform: ['合作與平台', 'Partnership & platform'], c_investment_org: ['投資及組織', 'Investment & organisation'], c_other_unknown: ['其他／未知', 'Other / unknown'], c_non_action: ['非企業行動（環境／營運／預測）', 'Non-action (environment / results / forecasts)'],
    machine: ['AI 整理摘要', 'AI-generated summary'], pending: ['待人工審核', 'Pending review'], hist_note: ['歷史資料為人工整理，待審核', 'Curated historical data, pending review'],
    coverage: ['資料覆蓋', 'Data coverage'], year: ['年', 'Year'], products: ['產品與資源', 'Products & resources'], market_note: ['不同市場的價格不可直接比較；未知欄位不評分。', 'Prices from different markets are not comparable; unknown cells are not scored.'],
    revenue_monthly: ['月營收', 'Monthly revenue'], revenue_quarterly: ['季營收', 'Quarterly revenue'], gross_margin_pct: ['季毛利率', 'Quarterly gross margin'], stock_close: ['股價（收盤）', 'Share price (close)'], fx_ntd_per_usd: ['新台幣／美元匯率', 'TWD per USD'], fx_cny_per_usd: ['人民幣／美元匯率', 'CNY per USD'], fx_jpy_per_usd: ['日圓／美元匯率', 'JPY per USD'], fx_usd_per_eur: ['美元／歐元匯率', 'USD per EUR'], gross_profit_quarterly: ['季毛利', 'Quarterly gross profit'], revenue_monthly_yoy_pct: ['月營收年增率', 'Monthly revenue YoY'],
    dim_P: ['政治', 'Political'], dim_E: ['經濟', 'Economic'], dim_S: ['社會', 'Social'], dim_T: ['技術', 'Technological'], dim_En: ['環境', 'Environmental'], dim_L: ['法律', 'Legal'],
    fs_observed_change: ['有新可比觀測', 'Observed change'], fs_no_new_observation: ['無新觀測', 'No new observation'], fs_insufficient: ['資料不足', 'Insufficient'], fs_last_known: ['沿用前期', 'Last known'],
    p_P: ['參與者', 'Players'], p_A: ['附加價值', 'Added value'], p_R: ['規則', 'Rules'], p_T: ['戰術', 'Tactics'], p_S: ['範圍', 'Scope'],
    period_a: ['期間 A', 'Period A'], period_b: ['期間 B', 'Period B'], history: ['歷史快照', 'Historical snapshots'], latest: ['最新', 'Latest'],
  };
  const DATA = window.I18N_DATA || {};
  // Generated labels with a fixed Chinese word (e.g. metric source titles "acer 2024-01 營收").
  const PAT = [[/^(\S+) (\d{4}-\d{2}(?:-\d{2})?) 營收$/, '$1 $2 revenue'], [/^(\S+) (\d{4}-\d{2}(?:-\d{2})?) 毛利率$/, '$1 $2 gross margin'], [/^(\S+) (\d{4}-\d{2}(?:-\d{2})?) 收盤價$/, '$1 $2 close']];
  // Every visit opens in English (Owner 12/17, 12/21): a switch to Chinese lasts only for this tab (sessionStorage),
  // so a reload keeps it but a new visit starts in English again, whatever was chosen before.
  try { localStorage.removeItem('g2-lang-v2'); } catch {}
  let lang = (() => { try { return sessionStorage.getItem('g2-lang-v2') === 'zh' ? 'zh' : 'en'; } catch { return 'en'; } })();
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
  const I18N = {
    get lang() { return lang; },
    set(l) { lang = l; try { sessionStorage.setItem('g2-lang-v2', l); } catch {} document.documentElement.lang = l === 'en' ? 'en' : 'zh-Hant'; },
    // Chinese-only research text → English from the curated dictionary (exact match), else unchanged.
    D(x) { if (lang !== 'en' || x == null) return x; const k = String(x).trim(); return DATA[k] || DATA[k.replace(/\*\*/g, '')] || PAT.reduce((v, [re, to]) => v.replace(re, to), String(x)); },
    t(k) { const v = S[k]; return v ? v[lang === 'en' ? 1 : 0] : k; },
    // Pick a data field in the current language; flags machine text and falls back to the original language with a marker.
    pick(zh, en, { machineEn = false } = {}) {
      if (lang === 'en' && !en && zh && DATA[String(zh).trim()]) return { text: DATA[String(zh).trim()], flag: null };
      if (lang === 'en') return en ? { text: en, flag: machineEn ? 'machine' : null } : { text: zh || '', flag: zh ? 'untranslated' : null };
      return zh ? { text: zh, flag: null } : { text: en || '', flag: en ? 'original_en' : null };
    },
  };
  window.I18N = I18N;
})();
