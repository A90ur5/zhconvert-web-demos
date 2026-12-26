/* 各樣式共用的業務邏輯，不含任何外觀。行為比照 zhconvert.org 現有網頁；轉換結果取自 API 的真實回應快照。 */
(() => {
  'use strict';
  const D = window.FH_DATA, info = D.serviceInfo, KEY = 'fh-demo:convert-configs', RKEY = 'fh-demo:saved-result-text', SKEY = 'fh-demo:session';
  const API = 'https://api.zhconvert.org', MAX_FILE = 10485760;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ls = (kind) => ({ get(k) { try { return JSON.parse(window[kind].getItem(k)); } catch { return null; } }, set(k, v) { try { window[kind].setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { window[kind].removeItem(k); return true; } catch { return false; } } });
  const local = ls('localStorage'), sess = ls('sessionStorage');
  const listeners = {}; const on = (e, f) => ((listeners[e] ??= new Set()).add(f), () => listeners[e].delete(f)); const emit = (e, x) => listeners[e]?.forEach((f) => f(x));

  /* ---------- 設定（鍵名與官網的本機儲存一致） ---------- */
  const JP = [['protect', '保護', '防止日文區域被轉換'], ['protectOnlySameOrigin', '僅保護原文與日文相同的字', '例如「会」在簡體與日文中寫法相同，無法區分時會保護該字'], ['fix', '修正', '嘗試修正日文區域的漢字'], ['none', '無（當成中文處理）', '將日文區域視為中文處理']];
  const OPT = (l) => l.map((x) => [x, x]);
  const fields = [
    { id: 'config-no-sticky-page-header', group: 'general', type: 'bool', def: false, label: '不要將頁首固定在畫面頂部' },
    { id: 'config-auto-save-result-if-edited', group: 'general', type: 'bool', def: true, label: '自動保存已修改的轉換結果', help: '在轉換結果被修改時自動保存，以防頁面被意外地關閉' },
    { id: 'config-jp-text-conversion-strategy', group: 'general', type: 'select', def: 'protectOnlySameOrigin', label: '一般日文的處理策略', help: '對於繁化姬認為可能是日文的區域（也就是平常句中夾雜中文與日文）該如何處理', options: JP, param: 'jpTextConversionStrategy' },
    { id: 'config-jp-style-conversion-strategy', group: 'general', type: 'select', def: 'protectOnlySameOrigin', label: '日文樣式的處理策略', help: '對於被指定為日文樣式的區域該如何處理', options: JP, param: 'jpStyleConversionStrategy' },
    { id: 'config-api-entry', group: 'general', type: 'text', def: API, label: 'API 伺服器', help: '留空不會使用預設值' },
    { id: 'config-api-key', group: 'general', type: 'text', def: '', label: 'API 金鑰', help: '目前允許留空', param: 'apiKey', secret: true },
    { id: 'config-clean-up-text', group: 'cleanup', type: 'bool', def: false, label: '移除文本中無用的內容', help: '例如移除字幕中的編輯器訊息以及註解', param: 'cleanUpText' },
    { id: 'config-trim-trailing-white-spaces', group: 'cleanup', type: 'bool', def: false, label: '移除行末的多餘空格', help: '通常行末的空格是沒有意義的', param: 'trimTrailingWhiteSpaces' },
    { id: 'config-ensure-newline-at-eof', group: 'cleanup', type: 'bool', def: false, label: '轉換結果總是以單個空行做為結尾', help: '無論文本結尾有多個空行或是沒有額外空行，都以單個空行結尾', param: 'ensureNewlineAtEof' },
    { id: 'config-unify-leading-hyphen', group: 'cleanup', type: 'bool', def: false, label: '統一說話人連字號為半形減號', help: '常用於電影字幕', param: 'unifyLeadingHyphen' },
    { id: 'config-translate-tabs-to-spaces', group: 'cleanup', type: 'int', min: -1, max: 8, def: -1, label: '將 Tab 轉換為數個空格', help: '-1 表示不轉換，0 表示移除，1 到 8 表示空格數量', param: 'translateTabsToSpaces' },
    { id: 'config-diff-enable', group: 'diff', type: 'bool', def: true, label: '啟用差異比較', param: 'diffEnable' },
    { id: 'config-diff-char-level', group: 'diff', type: 'bool', def: false, label: '使用精確比較模式', help: '將差異比較的解析度提高到「字元」級別（預設為「行」級別）', param: 'diffCharLevel' },
    { id: 'config-diff-smart-for-localization', group: 'diff', type: 'bool', def: true, label: '使用智慧型本地化差異比較', help: '來源是簡體而要做本地化時，只顯示用詞的差異，略過單純的繁簡字形差異' },
    { id: 'config-diff-ignore-case', group: 'diff', type: 'bool', def: false, label: '忽略大小寫的差異', param: 'diffIgnoreCase' },
    { id: 'config-diff-ignore-white-spaces', group: 'diff', type: 'bool', def: false, label: '忽略空格的差異', param: 'diffIgnoreWhiteSpaces' },
    { id: 'config-diff-context-lines', group: 'diff', type: 'select', def: '1', label: '前後文行數', help: '在有差異的地方也顯示其前後幾行', options: OPT(['0', '1', '2', '3', '4']), param: 'diffContextLines' },
    { id: 'config-diff-template', group: 'diff', type: 'select', def: 'Inline', label: '輸出樣板', help: '差異比較的呈現方式', options: [['Inline', 'Inline'], ['SideBySide', 'Side by Side'], ['Combined', 'Combined'], ['Unified', 'Unified'], ['Context', 'Context']], param: 'diffTemplate' },
    { id: 'config-diff-hide-tedious', group: 'diff', type: 'bool', def: true, label: '隱藏不重要的差異', help: '在差異比較中隱藏某些差異以提高可讀性' },
    { id: 'config-user-tedious-keywords', group: 'diff', type: 'lines', def: '', label: '同義詞', help: '某行的差異只含有這些同義詞時會被隱藏', placeholder: '在此定義同義詞，一行可以寫數組詞以 "|" 隔開。\n例如：視頻|視訊|影片' },
    { id: 'config-user-protect-replace', group: 'replace', type: 'lines', def: '', label: '保護字詞', help: '將受保護的字詞替換為內部保留字，轉換後再還原', placeholder: '你可以在此輸入字詞來保護它們不被轉換，一行寫一個字詞。', param: 'userProtectReplace' },
    { id: 'config-user-pre-replace', group: 'replace', type: 'lines', def: '', label: '轉換前取代', help: '在繁化姬轉換前進行使用者自訂的取代', placeholder: '你可以在此輸入「路飛=魯夫」來進行自訂取代，一行寫一種取代。', param: 'userPreReplace' },
    { id: 'config-user-post-replace', group: 'replace', type: 'lines', def: '', label: '轉換後取代', help: '在繁化姬轉換後進行使用者自訂的取代', placeholder: '你可以在此輸入「路飛=魯夫」來進行自訂取代，一行寫一種取代。', param: 'userPostReplace' },
    { id: 'config-jp-text-styles', group: 'styles', type: 'tags', def: [], label: '日文樣式', help: '告訴繁化姬哪些字幕樣式要當作日文處理', param: 'jpTextStyles' },
    { id: 'config-no-auto-jp-text-styles', group: 'styles', type: 'bool', def: false, label: '不要自動猜測日文樣式', help: '勾選後只使用上面指定的日文樣式' },
    { id: 'config-ignore-text-styles', group: 'styles', type: 'tags', def: [], label: '不要處理的樣式', help: '通常用於保護特效字幕不被轉換', param: 'ignoreTextStyles' },
  ];
  const F = Object.fromEntries(fields.map((f) => [f.id, f]));
  const modDef = Object.fromEntries(Object.entries(info.modules).map(([k, m]) => [k, m.isManual ? '0' : '-1']));
  const fresh = () => Object.assign(Object.fromEntries(fields.map((f) => [f.id, structuredClone(f.def)])), { modules: { ...modDef } });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const valid = (f, v) => f.type === 'bool' ? typeof v === 'boolean' : f.type === 'int' ? Number.isInteger(v) && v >= f.min && v <= f.max : f.type === 'tags' ? Array.isArray(v) : f.type === 'select' ? f.options.some((o) => o[0] === v) : typeof v === 'string';
  const load = () => { const v = fresh(), s = local.get(KEY); if (s && typeof s === 'object') { for (const f of fields) if (valid(f, s[f.id])) v[f.id] = s[f.id]; for (const k in modDef) if (['-1', '0', '1'].includes(s.modules?.[k]) && !(info.modules[k].isManual && s.modules[k] === '-1')) v.modules[k] = s.modules[k]; } return v; };
  let cfg = load(), saved = structuredClone(cfg);
  const settings = {
    fields, groups: { general: '一般設定', cleanup: '整理相關', diff: '差異比較', replace: '自訂取代', styles: '字幕樣式設定' }, get: (id) => cfg[id], field: (id) => F[id],
    set(id, v) { const f = F[id]; if (f?.type === 'int') v = Number(v); if (!f || !valid(f, v)) return false; cfg[id] = v; emit('settings', { id }); return true; },
    module: (k) => cfg.modules[k], setModule(k, v) { v = String(v); if (!(k in modDef) || !['-1', '0', '1'].includes(v) || (v === '-1' && info.modules[k].isManual)) return false; cfg.modules[k] = v; emit('settings', { id: 'modules', module: k }); return true; },
    reset(id) { cfg[id] = structuredClone(F[id].def); emit('settings', { id }); }, resetModules() { cfg.modules = { ...modDef }; emit('settings', { id: 'modules' }); },
    isDefault: (id) => id === 'modules' ? same(cfg.modules, modDef) : same(cfg[id], F[id].def), moduleIsDefault: (k) => cfg.modules[k] === modDef[k],
    get dirty() { return !same(cfg, saved); }, get hasSaved() { return !!local.get(KEY); },
    /* 官網：「已儲存設定到本機」「已清除本機設定」 */
    save() { if (!local.set(KEY, cfg)) return { ok: false, message: '無法使用本機儲存功能' }; saved = structuredClone(cfg); emit('settings', { id: '*' }); return { ok: true, message: '已儲存設定到本機' }; },
    clear() { if (!local.del(KEY)) return { ok: false, message: '無法使用本機儲存功能' }; local.del(RKEY); cfg = fresh(); saved = structuredClone(cfg); emit('settings', { id: '*' }); return { ok: true, message: '已清除本機設定' }; },
  };

  /* ---------- 轉換器與模組 ---------- */
  const converters = Object.entries(info.converters).map(([id, c]) => ({ id, ...c, catName: info.converterCategories[c.cat] ?? c.cat }));
  const converterGroups = ['sctc', 'localization', 'misc', '3rd-party'].map((cat) => ({ cat, name: info.converterCategories[cat], items: converters.filter((c) => c.cat === cat) }));
  const modules = Object.entries(info.modules).map(([id, m]) => ({ id, ...m, catName: info.moduleCategories[m.cat] ?? m.cat }));
  const moduleStates = [['-1', '自動'], ['1', '啟用'], ['0', '停用']];
  const moduleOptions = (k) => moduleStates.filter(([v]) => v !== '-1' || !info.modules[k].isManual);

  /* ---------- 輸入 ---------- */
  const st = { input: '', converter: null, result: null, busy: false }; const s0 = sess.get(SKEY);
  const sampleOf = (t) => D.samples.find((s) => s.text === t.replace(/\r\n?/g, '\n').replace(/\n+$/, '')) ?? null;
  const persist = () => sess.set(SKEY, { input: st.input.length < 2e5 ? st.input : '', converter: st.converter, done: !!st.result });
  const setInput = (t, how) => { st.input = String(t); persist(); emit('input', { how }); };
  const byteLength = (t) => new Blob([t]).size;
  const detectFormat = (t) => /^\s*\[Script Info\]|^Dialogue:/im.test(t) ? 'Ass' : /^WEBVTT/.test(t.trimStart()) ? 'WebVTT' : /\d\d:\d\d:\d\d,\d{3} --> /.test(t) ? 'Srt' : /^\[\d\d:\d\d[.:]\d\d/m.test(t) ? 'Lrc' : /^msgid /m.test(t) && /^msgstr /m.test(t) ? 'Po' : 'PlainText';
  /* 樣式表分析：僅 [V4+ Styles] 的 Style 行；自動挑出像日文的樣式名（官網規則） */
  const analyzeStyles = (t = st.input) => { const names = [...t.matchAll(/^Style:\s*([^,\r\n]+)/gim)].map((m) => m[1].trim()).sort(); const list = names.flatMap((n) => n === 'Default' ? [n, '*Default'] : [n]); return { list, jp: list.filter((n) => /(op|ed)-?j|ja?p|kanji|日本?[语語文]|漢字/i.test(n)), message: list.length ? '成功載入字幕樣式表' : '沒有發現字幕樣式表' }; };
  /* 檔案讀取：10 MB 上限，自動判斷編碼 */
  const decode = (buf) => { const u = new Uint8Array(buf); if (u[0] === 0xFF && u[1] === 0xFE) return ['UTF-16LE', new TextDecoder('utf-16le').decode(buf)]; if (u[0] === 0xFE && u[1] === 0xFF) return ['UTF-16BE', new TextDecoder('utf-16be').decode(buf)];
    try { return ['UTF-8', new TextDecoder('utf-8', { fatal: true }).decode(buf)]; } catch { /* 非 UTF-8 */ }
    const score = (e) => { const t = new TextDecoder(e).decode(buf); let n = 0; for (const c of t) n += '的一是不了在人有我他這这個个們们來来到時时大地為为'.includes(c) ? 3 : c === '\uFFFD' ? -8 : /[\uE000-\uF8FF]/.test(c) ? -3 : 0; return [n, t]; };
    const [g, gt] = score('gb18030'), [b, bt] = score('big5'); return g >= b ? ['GB18030', gt] : ['Big5', bt]; };
  const readFile = async (file) => { if (!file) return { ok: false, message: '無法讀取檔案' }; if (file.size > MAX_FILE) return { ok: false, message: '檔案過大（最大 10 MB）' }; try { const [enc, t] = decode(await file.arrayBuffer()); setInput(t, 'file'); return { ok: true, name: file.name, encoding: enc, message: `已載入檔案（${enc}）` }; } catch { return { ok: false, message: '無法讀取檔案' }; } };
  /* 拖放：hover(true/false) 供各樣式顯示狀態 */
  const bindDrop = (el, hover, done) => { let n = 0; el.addEventListener('dragenter', (e) => { e.preventDefault(); n++; hover?.(true); }); el.addEventListener('dragover', (e) => e.preventDefault()); el.addEventListener('dragleave', () => { if (--n <= 0) { n = 0; hover?.(false); } }); el.addEventListener('drop', async (e) => { e.preventDefault(); n = 0; hover?.(false); const f = e.dataTransfer?.files?.[0]; if (f) done?.(await readFile(f)); else { const t = e.dataTransfer?.getData('text'); if (t) { setInput(t, 'drop'); done?.({ ok: true, message: '已放入文字' }); } } }); };

  /* ---------- API 請求 ---------- */
  const buildRequest = (converter = st.converter ?? 'Taiwan') => { const p = { text: st.input, converter }; for (const f of fields) if (f.param) { let v = cfg[f.id]; if (f.type === 'bool') v = Number(v); if (f.type === 'tags') v = (f.id === 'config-jp-text-styles' && cfg['config-no-auto-jp-text-styles'] ? [...v, '*noAutoJpTextStyles'] : v).join(','); if (f.id === 'config-diff-context-lines') v = Number(v); p[f.param] = v; } p.modules = JSON.stringify(cfg.modules); if (/^Wiki/.test(converter)) p.userPreReplace = p.userPostReplace = ''; return p; };
  const requestDiff = (converter) => { const p = buildRequest(converter), out = { converter: p.converter }; for (const f of fields) if (f.param && !settings.isDefault(f.id)) out[f.param] = p[f.param]; const m = Object.fromEntries(Object.entries(cfg.modules).filter(([k, v]) => v !== modDef[k])); if (Object.keys(m).length) out.modules = JSON.stringify(m); return out; };
  const curl = (converter) => { const q = (s) => `'${String(s).replace(/'/g, "'\\''")}'`, short = st.input.length > 60 ? st.input.slice(0, 60).replace(/\n/g, ' ') + '…' : st.input; const r = requestDiff(converter); if (r.apiKey) r.apiKey = '••••••'; return [`curl ${cfg['config-api-entry'] || API}/convert`, `  --data-urlencode ${q('text=' + short)}`, ...Object.entries(r).map(([k, v]) => `  --data-urlencode ${q(k + '=' + v)}`)].join(' \\\n'); };
  /* 哪些會影響輸出的設定已偏離快照條件；示範版的結果不會反映它們 */
  const outputParams = fields.filter((f) => f.param && !/^config-diff-|api-key/.test(f.id)).map((f) => f.id);
  const notReflected = () => { const l = outputParams.filter((id) => !settings.isDefault(id) && !(id === 'config-jp-text-styles' && st.result && same([...cfg[id]].sort(), [...st.result.jpTextStyles].sort()))).map((id) => F[id].label); const n = Object.keys(modDef).filter((k) => cfg.modules[k] !== modDef[k]).length; if (n) l.push(`詞語模組（${n} 項）`); if (cfg['config-no-auto-jp-text-styles']) l.push(F['config-no-auto-jp-text-styles'].label); return l; };

  /* ---------- 轉換結果 ---------- */
  const PROMO = /Processed by 繁化姬|\[re:繁化姬/;
  function makeResult(sample, converter) {
    const raw = sample.results[converter], sm = sample.smart[converter], A = sample.text.split('\n');
    const useSmart = !!sm && cfg['config-diff-enable'] && cfg['config-diff-smart-for-localization']; const src = useSmart ? sm : raw, B = src.text.split('\n');
    const lines = src.rows.map(([i, j, segs]) => { const o = i < 0 ? null : A[i], n = j < 0 ? null : B[j], g = segs ? segs.map((s) => typeof s === 'string' ? { eq: true, old: s, base: s, new: s } : { eq: false, old: s[0], base: s[1], new: s[2], kind: s[3] === 'w' ? 'word' : 'char' }) : n == null ? [{ eq: false, old: o, base: o, new: '', kind: 'word' }] : [{ eq: false, old: '', base: '', new: n, kind: 'word' }];
      return { oldNo: i < 0 ? null : i + 1, newNo: j < 0 ? null : j + 1, old: o, new: n, segs: g, type: i < 0 ? 'ins' : j < 0 ? 'del' : o === n ? 'eq' : 'rep', edited: false }; });
    const pi = lines.findIndex((l) => l.type === 'ins' && PROMO.test(l.new)); if (pi >= 0) for (let k = pi; k >= 0 && lines[k].type === 'ins'; k--) lines[k].promo = true; if (pi >= 0) for (let k = pi; k < lines.length && lines[k].type === 'ins'; k++) lines[k].promo = true;
    let id = 0; lines.forEach((l) => l.segs.forEach((s) => { if (!s.eq) s.id = id++; }));
    const r = { sample: { id: sample.id, name: sample.name, file: sample.file }, converter, info: info.converters[converter], textFormat: src.textFormat, textFormatName: info.textFormats[src.textFormat] ?? src.textFormat, usedModules: src.usedModules, jpTextStyles: src.jpTextStyles, execTime: src.execTime, revisions: D.revisions, twoStep: useSmart ? src.base : null, lines, before: sample.text, original: src.text, jpText: cfg['config-jp-text-conversion-strategy'], jpStyle: cfg['config-jp-style-conversion-strategy'] };
    Object.defineProperty(r, 'text', { enumerable: true, get: () => lines.filter((l) => l.new != null).map((l) => l.new).join('\n') });
    Object.defineProperty(r, 'unchanged', { enumerable: true, get: () => r.text === r.before });
    Object.defineProperty(r, 'edited', { enumerable: true, get: () => r.text !== r.original });
    return r;
  }
  const isPhonetic = (c) => c === 'Pinyin' || c === 'Bopomofo';
  /* 統計：全部由結果逐行計算。chars 是原文字數（不含空白與換行） */
  const stats = (r = st.result) => { if (!r) return null; let words = 0, chars = 0, changedChars = 0; const per = r.lines.map((l) => { if (l.promo) return 0; let n = 0; for (const s of l.segs) if (!s.eq) { s.kind === 'word' ? words++ : chars++; n += Math.max(Array.from(s.old).length, 1); } changedChars += n; return n; }); const body = r.lines.filter((l) => !l.promo), total = Array.from(r.before.replace(/\s/g, '')).length; return { lines: body.length, changedLines: body.filter((l) => l.type !== 'eq').length, words, chars, changes: words + chars, total, outTotal: Array.from(body.map((l) => l.new ?? '').join('').replace(/\s/g, '')).length, changedChars, ratio: total ? changedChars / total : 0, perLine: per }; };
  /* 改動對照表：同一組改動合併計次，依次數排序 */
  const pairs = (r = st.result, kind) => { if (!r || isPhonetic(r.converter)) return []; const m = new Map(); r.lines.forEach((l, li) => { if (l.promo) return; l.segs.forEach((s) => { if (s.eq || (kind && s.kind !== kind)) return; const k = s.old + '\0' + s.new, p = m.get(k) ?? { old: s.old, new: s.new, kind: s.kind, count: 0, lines: [], ids: [] }; p.count++; p.ids.push(s.id); if (!p.lines.includes(li)) p.lines.push(li); m.set(k, p); }); }); return [...m.values()].sort((a, b) => b.count - a.count || (a.kind < b.kind ? 1 : -1)); };
  const autosave = () => { const r = st.result; if (r && cfg['config-auto-save-result-if-edited']) local.set(RKEY, r.text); };
  /* 編輯單行結果；官網在差異比較按 Enter 提交，訊息為「已將所有修正更新到轉換結果上」 */
  const editLine = (li, text) => { const l = st.result?.lines[li]; if (!l || l.new == null) return false; text = text.replace(/\u00A0/g, ' ').replace(/[\r\n]+/g, ''); if (text === l.new) return false; l.new = text; l.edited = true; l.type = l.old == null ? 'ins' : l.old === text ? 'eq' : 'rep'; l.segs = l.old === text ? [{ eq: true, old: text, base: text, new: text }] : simpleSegs(l.old ?? '', text); autosave(); emit('result', { how: 'edit' }); return true; };
  /* 將一處改動還原為原文，或再套用回來 */
  const toggleSeg = (id) => { for (const l of st.result?.lines ?? []) { const s = l.segs.find((x) => !x.eq && x.id === id); if (!s) continue; if (s.reverted) { s.new = s.kept; s.reverted = false; } else { s.kept = s.new; s.new = s.old; s.reverted = true; } l.new = l.segs.map((x) => x.new).join(''); l.edited = l.segs.some((x) => x.reverted); l.type = l.old === l.new ? 'eq' : 'rep'; autosave(); emit('result', { how: 'revert', id }); return s; } return null; };
  let nid = 1e6; const simpleSegs = (o, n) => { const a = Array.from(o), b = Array.from(n); let p = 0, q = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++; while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++; const E = (x) => ({ eq: true, old: x, base: x, new: x }), out = []; if (p) out.push(E(a.slice(0, p).join(''))); const x = a.slice(p, a.length - q).join(''), y = b.slice(p, b.length - q).join(''); if (x || y) out.push({ eq: false, old: x, base: x, new: y, kind: 'word', id: nid++, manual: true }); if (q) out.push(E(a.slice(a.length - q).join(''))); return out; };
  /* 整段改寫輸出框 */
  const setOutput = (t) => { const r = st.result; if (!r) return; const L = t.replace(/\r\n?/g, '\n').split('\n'), vis = r.lines.filter((l) => l.new != null); if (L.length === vis.length) { let ch = false; vis.forEach((l, i) => { if (l.new !== L[i]) { const li = r.lines.indexOf(l); const e = listeners.result; listeners.result = undefined; ch = editLine(li, L[i]) || ch; listeners.result = e; } }); if (ch) emit('result', { how: 'edit' }); return; }
    const A = r.before.split('\n'); r.lines.splice(0, r.lines.length, ...Array.from({ length: Math.max(A.length, L.length) }, (_, i) => { const o = A[i] ?? null, n = L[i] ?? null; return { oldNo: o == null ? null : i + 1, newNo: n == null ? null : i + 1, old: o, new: n, segs: o === n ? [{ eq: true, old: o, base: o, new: n }] : simpleSegs(o ?? '', n ?? ''), type: o == null ? 'ins' : n == null ? 'del' : o === n ? 'eq' : 'rep', edited: true }; })); autosave(); emit('result', { how: 'edit' }); };

  /* 轉換。回傳 { ok, code, message }；ok 時 FH.state.result 已更新 */
  let run = 0;
  async function convert(converter, { delay = 420 } = {}) {
    if (!info.converters[converter]) return { ok: false, code: 'bad-converter', message: '沒有這個轉換模式' };
    if (!st.input.trim()) return { ok: false, code: 'empty', message: '你還沒輸入要轉換的文字呢！' };
    if (byteLength(st.input) > info.maxPostBodyBytes) return { ok: false, code: 'too-large', message: `文字過長（上限 ${Math.round(info.maxPostBodyBytes / 1e6)} MB）` };
    const me = ++run, s = sampleOf(st.input); st.converter = converter; st.busy = true; st.result = null; emit('busy', { converter });
    await new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : delay)); if (me !== run) return { ok: false, code: 'superseded', message: '' };
    st.busy = false;
    if (!s) { persist(); emit('result', { how: 'none' }); return { ok: false, code: 'demo-only', message: '示範版只內建範例文字的轉換結果，這段文字沒有送出。' }; }
    st.result = makeResult(s, converter); persist(); emit('result', { how: 'convert' }); return { ok: true, code: 'ok', message: '轉換完成' };
  }
  const refresh = () => { if (!st.result || st.result.edited) return; const s = sampleOf(st.result.before); if (s) { st.result = makeResult(s, st.result.converter); emit('result', { how: 'refresh' }); } };
  on('settings', ({ id }) => { if (['*', 'config-diff-enable', 'config-diff-smart-for-localization'].includes(id)) refresh(); });
  const closeSummary = () => { st.result = null; persist(); emit('result', { how: 'close' }); };
  /* 一次取得十種轉換結果（示範版皆為快照） */
  const convertAll = () => { const s = sampleOf(st.input); return s ? converters.map((c) => makeResult(s, c.id)) : null; };

  /* 原文第 oldNo 行的 [a,b) 字元，在結果 r 裡變成什麼（碰到改動就取整段） */
  const trace = (r, oldNo, a, b) => { const l = r.lines.find((x) => x.oldNo === oldNo); if (!l || l.new == null) return null; let at = 0, out = ''; for (const s of l.segs) { const c = Array.from(s.old), x = Math.max(a, at), y = Math.min(b, at + c.length); if (x < y || (!c.length && at > a && at < b)) { const n = Array.from(s.new); out += s.eq || (s.kind === 'char' && n.length === c.length) ? n.slice(x - at, y - at).join('') : s.new; } at += c.length; } return out; };
  /* 一詞多寫：以台灣化與香港化改過的用詞為列，列出每個轉換器的寫法（拼音、注音、火星文不列） */
  const compare = (all = convertAll()) => { if (!all) return null; const cols = all.filter((r) => !isPhonetic(r.converter) && r.converter !== 'Mars'), spans = []; for (const id of ['Taiwan', 'Hongkong']) for (const l of cols.find((x) => x.converter === id).lines) { if (l.promo || l.oldNo == null) continue; let at = 0; for (const s of l.segs) { const n = Array.from(s.old).length; if (!s.eq && s.kind === 'word' && n) { let v = { no: l.oldNo, a: at, b: at + n, line: l.old }; for (let i = spans.length; i--;) { const q = spans[i]; if (q.no === v.no && q.a < v.b && q.b > v.a) { v = { ...v, a: Math.min(v.a, q.a), b: Math.max(v.b, q.b) }; spans.splice(i, 1); } } spans.push(v); } at += n; } }
    const seen = new Map(); for (const v of spans.sort((x, y) => x.no - y.no || x.a - y.a)) { const old = Array.from(v.line).slice(v.a, v.b).join(''), forms = cols.map((r) => trace(r, v.no, v.a, v.b)), k = old + forms.join(); if (!seen.has(k)) seen.set(k, { old, oldNo: v.no, forms }); }
    return { cols: cols.map((r) => ({ id: r.converter, name: r.info.name })), rows: [...seen.values()] }; };

  /* ---------- 差異比較 ---------- */
  const tedious = () => cfg['config-user-tedious-keywords'].split('\n').map((l) => l.split('|').map((x) => x.trim()).filter(Boolean)).filter((l) => l.length).flat();
  const norm = (s) => { if (cfg['config-diff-ignore-case']) s = s.toLowerCase(); if (cfg['config-diff-ignore-white-spaces']) s = s.replace(/\s+/g, ''); return s; };
  /* 差異列：smart 時以維基轉換後的文字為比較基準 */
  const diffRows = (r = st.result) => { if (!r || !cfg['config-diff-enable']) return null; const kw = cfg['config-diff-hide-tedious'] ? tedious() : []; let hidden = 0;
    const strip = (s) => kw.reduce((a, k) => a.split(k).join('\u0001'), s).replace(/\u0001/g, '');
    const rows = r.lines.map((l, li) => { const smart = !!r.twoStep; const segs = l.segs.map((s) => ({ ...s, from: smart ? s.base : s.old, to: s.new })).map((s) => ({ ...s, eq: s.from === s.to })); const from = l.old == null ? null : segs.map((s) => s.from).join(''), to = l.new; let ch = from !== to && !(from != null && to != null && norm(from) === norm(to)); let hide = false; if (ch && kw.length && from != null && to != null && strip(from) === strip(to)) { hide = true; hidden++; } return { li, oldNo: l.oldNo, newNo: l.newNo, from, to, segs, changed: ch, hidden: hide, promo: !!l.promo, edited: l.edited, type: l.type }; });
    const ctx = Number(cfg['config-diff-context-lines']), keep = new Set(); rows.forEach((x, i) => { if (x.changed && !x.hidden) for (let k = Math.max(0, i - ctx); k <= Math.min(rows.length - 1, i + ctx); k++) if (!rows[k].hidden) keep.add(k); });
    const hunks = []; let last = -2; rows.forEach((x, i) => { if (!keep.has(i)) return; if (i !== last + 1) hunks.push([]); hunks.at(-1).push(x); last = i; }); return { hunks, hidden, changed: rows.filter((x) => x.changed && !x.hidden).length, smart: !!r.twoStep }; };
  const segHTML = (x, side) => x.segs.map((s) => { const t = side === 'old' ? s.from : s.to; return s.eq || !x.changed ? esc(t) : t ? `<${side === 'old' ? 'del' : 'ins'}>${esc(t)}</${side === 'old' ? 'del' : 'ins'}>` : ''; }).join('') || '';
  /* 產生官網五種樣板的 HTML，樣式由各頁自訂。class：.fd .fd-inline/-side/-combined/-text、.fd-hunk、tr.eq/.old/.new、td.no、td.tx、.edit（可編輯） */
  const diffHTML = (r = st.result) => { const d = diffRows(r), T = cfg['config-diff-template']; if (!d || !d.hunks.length) return ''; const ed = (x) => x.newNo == null ? segHTML(x, 'new') : `<span class="edit" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-label="編輯第 ${x.newNo} 行結果，按 Enter 套用" data-li="${x.li}">${segHTML(x, 'new')}</span>`;
    const no = (n) => `<td class="no">${n ?? ''}</td>`, head = (h) => `@@ -${h.find((x) => x.oldNo)?.oldNo ?? 0},${h.filter((x) => x.oldNo).length} +${h.find((x) => x.newNo)?.newNo ?? 0},${h.filter((x) => x.newNo).length} @@`;
    if (T === 'Unified' || T === 'Context') { const row = (c, s, t) => `<span class="${c}">${s}${esc(t)}\n</span>`; return `<pre class="fd fd-text" tabindex="0">${d.hunks.map((h) => { if (T === 'Unified') return row('hd', '', head(h)) + h.map((x) => !x.changed ? row('eq', ' ', x.to ?? x.from) : (x.from != null ? row('old', '-', x.from) : '') + (x.to != null ? row('new', '+', x.to) : '')).join(''); const o = h.filter((x) => x.oldNo), n = h.filter((x) => x.newNo); return row('hd', '', '***************') + row('hd', '', `*** ${o[0]?.oldNo ?? 0},${o.at(-1)?.oldNo ?? 0} ****`) + o.map((x) => row(x.changed ? 'old' : 'eq', x.changed ? '! ' : '  ', x.from)).join('') + row('hd', '', `--- ${n[0]?.newNo ?? 0},${n.at(-1)?.newNo ?? 0} ----`) + n.map((x) => row(x.changed ? 'new' : 'eq', x.changed ? '! ' : '  ', x.to)).join(''); }).join('')}</pre>`; }
    const cls = T === 'SideBySide' ? 'side' : T === 'Combined' ? 'combined' : 'inline', hd = T === 'SideBySide' ? '<tr><th scope="col">行</th><th scope="col">轉換前</th><th scope="col">行</th><th scope="col">轉換後</th></tr>' : '<tr><th scope="col">前</th><th scope="col">後</th><th scope="col">內容</th></tr>';
    return `<table class="fd fd-${cls}"><thead>${hd}</thead>${d.hunks.map((h) => `<tbody class="fd-hunk">${h.map((x) => { const p = x.promo ? ' promo' : ''; if (T === 'SideBySide') return `<tr class="${x.changed ? 'rep' : 'eq'}${p}">${no(x.oldNo)}<td class="tx old">${segHTML(x, 'old')}</td>${no(x.newNo)}<td class="tx new">${ed(x)}</td></tr>`; if (!x.changed) return `<tr class="eq${p}">${no(x.oldNo)}${no(x.newNo)}<td class="tx">${T === 'Combined' ? esc(x.to ?? '') : ed(x)}</td></tr>`; if (T === 'Combined') return `<tr class="rep${p}">${no(x.oldNo)}${no(x.newNo)}<td class="tx">${x.segs.map((s) => s.eq ? esc(s.to) : (s.from ? `<del>${esc(s.from)}</del>` : '') + (s.to ? `<ins>${esc(s.to)}</ins>` : '')).join('')}</td></tr>`; return (x.from != null ? `<tr class="old${p}">${no(x.oldNo)}${no(null)}<td class="tx">${segHTML(x, 'old')}</td></tr>` : '') + (x.to != null ? `<tr class="new${p}">${no(null)}${no(x.newNo)}<td class="tx">${ed(x)}</td></tr>` : ''); }).join('')}</tbody>`).join('')}</table>`; };
  /* 差異表的行內編輯：Enter 一次套用所有修改，Esc 還原該行，Tab 插入定位字元（比照官網） */
  const bindDiffEditing = (box, done) => { box.addEventListener('keydown', (e) => { const el = e.target.closest?.('.edit[data-li]'); if (!el || e.isComposing) return; if (e.key === 'Tab' && !e.shiftKey) { const s = getSelection(); if (s.rangeCount && !s.isCollapsed) { e.preventDefault(); document.execCommand('insertText', false, '\t'); } } else if (e.key === 'Escape') { el.textContent = st.result.lines[el.dataset.li].new; el.blur(); } else if (e.key === 'Enter') { e.preventDefault(); const list = [...box.querySelectorAll('.edit[data-li]')].map((x) => [Number(x.dataset.li), x.textContent]); const keep = listeners.result; listeners.result = undefined; const n = list.filter(([li, t]) => editLine(li, t)).length; listeners.result = keep; if (n) emit('result', { how: 'edit' }); done?.({ ok: n > 0, count: n, message: n ? '已將所有修正更新到轉換結果上' : '沒有修改' }); } }); };

  /* ---------- 字幕解析：SRT / ASS / WebVTT 的時間、樣式與對白 ---------- */
  const sec = (h, m, s) => +h * 3600 + +m * 60 + parseFloat(String(s).replace(',', '.'));
  const cues = (t, fmt = detectFormat(t)) => { const L = t.replace(/\r\n?/g, '\n').split('\n'), out = []; if (fmt === 'Ass') L.forEach((l, i) => { const m = /^Dialogue:\s*[^,]*,(\d+):(\d+):([\d.]+),(\d+):(\d+):([\d.]+),([^,]*),([^,]*),[^,]*,[^,]*,[^,]*,[^,]*,(.*)$/.exec(l); if (m) out.push({ start: sec(m[1], m[2], m[3]), end: sec(m[4], m[5], m[6]), style: m[7], actor: m[8], from: i, to: i, text: m[9].replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n') }); }); else if (fmt === 'Srt' || fmt === 'WebVTT') for (let i = 0; i < L.length; i++) { const m = /(?:(\d+):)?(\d\d):(\d\d[.,]\d{3}) --> (?:(\d+):)?(\d\d):(\d\d[.,]\d{3})/.exec(L[i]); if (!m) continue; let j = i + 1; while (j < L.length && L[j].trim()) j++; if (sec(m[4] ?? 0, m[5], m[6]) > 0) out.push({ start: sec(m[1] ?? 0, m[2], m[3]), end: sec(m[4] ?? 0, m[5], m[6]), style: null, actor: null, from: i + 1, to: j - 1, text: L.slice(i + 1, j).join('\n') }); i = j; } return out.map((c, i) => ({ ...c, n: i + 1 })); };
  const clock = (s) => { const t = Math.max(0, s), m = Math.floor(t / 60); return `${String(m).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`; };

  /* ---------- 輸出 ---------- */
  const copy = async (t = st.result?.text) => { if (!t) return { ok: false, message: '還沒有轉換結果可以複製' }; try { await navigator.clipboard.writeText(t); return { ok: true, message: '已複製到剪貼簿' }; } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok ? { ok, message: '已複製到剪貼簿' } : { ok, message: '瀏覽器不允許複製，請手動選取文字' }; } };
  const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); };
  const download = () => { const r = st.result; if (!r) return { ok: false, message: '還沒有轉換結果可以下載' }; const m = /^(.*?)(\.[^.]+)?$/.exec(r.sample.file); const n = `${m[1]}.${r.converter}${m[2] ?? '.txt'}`; save(new Blob([r.text], { type: 'text/plain;charset=utf-8' }), n); return { ok: true, message: `已下載 ${n}` }; };
  /* 差異比較截圖：把目前的差異列畫成 PNG */
  const screenshot = (c = {}) => { const d = diffRows(); if (!d?.hunks.length) return { ok: false, message: '沒有差異可以截圖' }; const C = { bg: '#fff', ink: '#1a1a1a', del: '#fbd5d5', ins: '#cdeed6', dim: '#777', font: '16px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', ...c }, cv = document.createElement('canvas'), x = cv.getContext('2d'), LH = 30, W = 1200, rows = []; x.font = C.font;
    const wrap = (parts) => { const L = [[]]; let w = 0; for (const [t, m] of parts) for (const ch of t) { const cw = x.measureText(ch).width; if (w + cw > W - 100) { L.push([]); w = 0; } const q = L.at(-1).at(-1); q && q[1] === m ? q[0] += ch : L.at(-1).push([ch, m]); w += cw; } return L; };
    d.hunks.forEach((h, i) => { if (i) rows.push(null); h.forEach((r) => { if (!r.changed) wrap([[r.to ?? '', 0]]).forEach((l, k) => rows.push([k ? '' : r.newNo ?? '', l, ' '])); else { if (r.from != null) wrap(r.segs.map((s) => [s.from, s.eq ? 0 : 1])).forEach((l, k) => rows.push([k ? '' : r.oldNo ?? '', l, '-'])); if (r.to != null) wrap(r.segs.map((s) => [s.to, s.eq ? 0 : 2])).forEach((l, k) => rows.push([k ? '' : r.newNo ?? '', l, '+'])); } }); });
    const cap = Math.min(rows.length, 500); cv.width = W; cv.height = cap * LH + 40; x.fillStyle = C.bg; x.fillRect(0, 0, W, cv.height); x.font = C.font; x.textBaseline = 'middle'; rows.slice(0, cap).forEach((r, i) => { const y = 20 + i * LH + LH / 2; if (!r) { x.fillStyle = C.dim; x.fillText('⋯', 60, y); return; } x.fillStyle = C.dim; x.textAlign = 'right'; x.fillText(r[0], 44, y); x.textAlign = 'left'; x.fillText(r[2], 56, y); let px = 74; for (const [t, m] of r[1]) { const w = x.measureText(t).width; if (m) { x.fillStyle = m === 1 ? C.del : C.ins; x.fillRect(px, y - 12, w, 24); } x.fillStyle = C.ink; x.fillText(t, px, y); px += w; } });
    const p = (n) => String(n).padStart(2, '0'), t = new Date(), name = `screenshot-${p(t.getFullYear() % 100)}${p(t.getMonth() + 1)}${p(t.getDate())}-${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}.png`; cv.toBlob((b) => save(b, name)); return { ok: true, message: `已下載 ${name}` }; };

  /* ---------- 路由：沿用官網的分頁錨點 ---------- */
  const routes = [['tab-convert-main', '轉換'], ['tab-convert-preference', '偏好設定'], ['tab-convert-user-replace', '自訂取代'], ['tab-convert-module', '詞語模組']];
  const route = () => { const h = location.hash.replace(/^#\/?/, '').split('?')[0]; return routes.some((r) => r[0] === h) ? h : routes[0][0]; };
  const links = {
    primary: [['說明文件', 'https://docs.zhconvert.org'], ['服務條款', 'https://docs.zhconvert.org/license/']],
    community: [['GitHub 討論頁', 'https://github.com/Fanhuaji/discussion/issues'], ['Telegram 群組', 'https://t.me/fanhuaji'], ['Telegram 機器人', 'https://t.me/fanhuaji_bot'], ['QQ 群', 'https://qq.zhconvert.org']],
    dictionaries: [['goo辞書', 'https://dictionary.goo.ne.jp'], ['漢字ペディア', 'https://www.kanjipedia.jp'], ['國家教育研究院資訊網', 'https://terms.naer.edu.tw'], ['教育部重編國語辭典修訂本', 'https://dict.revised.moe.edu.tw/search.jsp'], ['萌典', 'https://www.moedict.tw'], ['汉典', 'https://www.zdic.net'], ['粵語審音配詞字庫', 'https://humanum.arts.cuhk.edu.hk/Lexis/lexi-can/']],
    desktop: [['bluehomewu 版', 'https://github.com/bluehomewu/zhconvert_python_GUI/releases', 'v3'], ['james1201 版（已不維護）', 'https://github.com/Fanhuaji/Fanhuaji-GUI-by-James1201/releases', '1.6.0']],
    author: [['Jack Cherng', 'https://github.com/jfcherng'], ['作者 Telegram', 'https://t.me/sul4nog_tg']],
    jpStrategy: 'https://docs.zhconvert.org/usage/#日文的處理策略',
  };
  const flow = [['輸入', '', true], ['保護字詞', '將受保護的字詞替換為內部保留字', false, 'config-user-protect-replace'], ['轉換前取代', '在繁化姬轉換前進行使用者自訂的取代', false, 'config-user-pre-replace'], ['繁化姬轉換', '包含文本前處理與後處理、繁簡轉換、地區詞轉換、模組轉換等', false, 'modules'], ['轉換後取代', '在繁化姬轉換後進行使用者自訂的取代', false, 'config-user-post-replace'], ['還原保護字詞', '將內部保留字替換回受保護的字詞', false], ['輸出', '', true]].map(([name, desc, compare, setting]) => ({ name, desc, compare, setting }));
  /* 解析「A=B」取代規則；官網以 [^=]+=.* 判定有效 */
  const parseRules = (t) => t.split('\n').map((l, i) => { const m = /^([^=]+)=(.*)$/.exec(l); return { n: i + 1, raw: l, ok: !!m, from: m?.[1] ?? '', to: m?.[2] ?? '' }; }).filter((r) => r.raw.trim());
  const legal = { service: '本程式使用了繁化姬的 API 服務', commercial: '繁化姬商用必須付費', url: 'https://zhconvert.org', commercialUrl: 'https://docs.zhconvert.org/commercial/', unofficial: '第三方介面，與繁化姬官方無關', disclaimer: '機器轉換可能有誤，正式文件請自行校閱。', demo: `示範版：結果為 ${D.capturedAt} 擷取的繁化姬 API 真實回應，不會送出你輸入的文字。` };
  const ago = (t) => { const s = Math.max(0, Date.now() / 1000 - t); return s < 3600 ? `${Math.max(1, Math.round(s / 60))} 分鐘前` : s < 86400 ? `${Math.round(s / 3600)} 小時前` : `${Math.round(s / 86400)} 天前`; };

  /* ---------- 啟動：?sample=movie&to=Taiwan 可直接開啟範例；否則沿用同分頁上一個樣式的內容 ---------- */
  async function boot() { const q = new URLSearchParams(location.search), s = D.samples.find((x) => x.id === q.get('sample')); if (s) { setInput(s.text, 'sample'); if (info.converters[q.get('to')]) await convert(q.get('to'), { delay: 0 }); history.replaceState(null, '', location.pathname + location.hash); } else if (s0 && !q.has('empty')) { if (s0.input) setInput(s0.input, 'session'); if (s0.converter) st.converter = s0.converter; if (s0.done && s0.converter) await convert(s0.converter, { delay: 0 }); } else if (q.has('empty')) { sess.del(SKEY); history.replaceState(null, '', location.pathname + location.hash); } emit('boot'); }
  const savedResult = () => local.get(RKEY) || '';

  window.FH = { esc, on, info, capturedAt: D.capturedAt, revisions: D.revisions, samples: D.samples.map(({ id, name, file, text }) => ({ id, name, file, text, format: detectFormat(text) })), state: st, settings, converters, converterGroups, modules, moduleStates, moduleOptions, setInput, loadSample: (id) => { const s = D.samples.find((x) => x.id === id); if (s) setInput(s.text, 'sample'); return s; }, sampleOf: () => { const s = sampleOf(st.input); return s && { id: s.id, name: s.name, file: s.file }; }, byteLength, detectFormat, analyzeStyles, readFile, bindDrop, buildRequest, requestDiff, curl, notReflected, convert, convertAll, trace, compare, closeSummary, isPhonetic, stats, pairs, editLine, toggleSeg, setOutput, diffRows, diffHTML, bindDiffEditing, cues, clock, copy, download, screenshot, routes, route, links, flow, parseRules, legal, ago, boot, savedResult, jpStrategies: JP };
})();
