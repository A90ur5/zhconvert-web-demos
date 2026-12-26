/* 稿紙：結果一字一格，改動寫在正格，原字留在行間的訂正欄 */
(() => {
  'use strict';
  const FH = window.FH, { esc, state: S, settings: C } = FH, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = () => innerWidth < 900;
  const nf = (n) => Number(n).toLocaleString('zh-TW');
  const store = { get(k) { try { return localStorage.getItem('fh-4-manuscript-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('fh-4-manuscript-' + k, v); } catch { /* 無法使用本機儲存 */ } } };
  const svg = (p) => `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true">${p}</svg>`;
  const I = { full: svg('<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>'), prev: svg('<path d="M5 12l5-5 5 5"/>'), next: svg('<path d="M5 8l5 5 5-5"/>'), down: svg('<path d="M10 3v9M6 9l4 4 4-4M4 17h12"/>'), sun: svg('<circle cx="10" cy="10" r="3.4"/><path d="M10 2v1.6M10 16.4V18M2 10h1.6M16.4 10H18M4.4 4.4l1 1M14.6 14.6l1 1M4.4 15.6l1-1M14.6 5.4l1-1"/>'), moon: svg('<path d="M16 12.2A6.8 6.8 0 0 1 7.8 4a6.8 6.8 0 1 0 8.2 8.2z"/>') };
  $$('.icon').forEach((b) => { b.innerHTML = I.full; });

  /* ---------- 提示 ---------- */
  let tt; const toast = (m) => { if (!m) return; const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => { t.classList.remove('on'); t.textContent = ''; }, 4500); };
  /* 小卡開著時，結果直接寫在小卡裡；另外用看不見的狀態列報讀，不再跳出提示擋住按鈕 */
  const say = (m) => { if (pop.hidden) return toast(m); $('#live').textContent = m; };
  /* 重畫後把焦點放回原本的控制項 */
  const keep = (box, f) => { const k = box.contains(document.activeElement) && document.activeElement.dataset.k; f(); if (k) box.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); };

  /* ---------- 頁首、頁尾 ---------- */
  const A = ([n, u, v]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}${v ? ` <small>${esc(v)}</small>` : ''}</a>`;
  $('#tabs').innerHTML = FH.routes.map(([id, n]) => `<a href="#${id}">${n}</a>`).join('');
  const menu = (id, n, list) => `<div class="menu"><button type="button" class="ghost" aria-expanded="false" aria-controls="m-${id}">${n}</button><div class="drop" id="m-${id}" hidden>${list}</div></div>`;
  $('#ext').innerHTML = `<div class="wide">${FH.links.primary.map(A).join('')}${menu('com', '社群', FH.links.community.map(A).join(''))}${menu('dic', '字典', FH.links.dictionaries.map(A).join(''))}${menu('desk', '桌面版', FH.links.desktop.map(A).join(''))}</div>`
    + `<div class="slim">${menu('more', '連結', FH.links.primary.map(A).join('') + '<p>社群</p>' + FH.links.community.map(A).join('') + '<p>字典</p>' + FH.links.dictionaries.map(A).join('') + '<p>桌面版</p>' + FH.links.desktop.map(A).join(''))}</div>`;
  const closeMenus = (but) => $$('.menu>button[aria-expanded="true"]').forEach((b) => { if (b !== but) { b.setAttribute('aria-expanded', 'false'); b.nextElementSibling.hidden = true; } });
  $('#ext').addEventListener('click', (e) => { const b = e.target.closest('.menu>button'); if (!b) return; const o = b.getAttribute('aria-expanded') !== 'true'; closeMenus(b); b.setAttribute('aria-expanded', o); b.nextElementSibling.hidden = !o; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.menu')) closeMenus(); });
  $('#board-links').innerHTML = FH.links.community.map(A).join('');
  const L = FH.legal;
  $('#foot').innerHTML = `<div class="legal"><p><a href="${L.url}" target="_blank" rel="noopener">${L.service}</a>。<a href="${L.commercialUrl}" target="_blank" rel="noopener">${L.commercial}</a>。</p><p>${L.unofficial}。${L.disclaimer}</p><p>${L.demo}</p></div>
    <div class="flinks"><p><span>繁化姬作者</span>${FH.links.author.map(A).join('')}</p><p><span>桌面版</span>${FH.links.desktop.map(A).join('')}</p><p><span>說明</span>${FH.links.primary.map(A).join('')}</p></div>`;

  const themeBtn = $('#theme'); const paintTheme = () => { const d = root.dataset.theme === 'dark'; themeBtn.innerHTML = (d ? I.sun : I.moon) + `<span>${d ? '淺色' : '深色'}</span>`; themeBtn.setAttribute('aria-label', d ? '改用淺色' : '改用深色'); };
  themeBtn.onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('theme', root.dataset.theme); paintTheme(); drawMini(); }; paintTheme();

  /* 頁首高度會隨視窗與設定列改變 */
  new ResizeObserver(() => root.style.setProperty('--top', (C.get('config-no-sticky-page-header') ? 0 : $('#top').offsetHeight) + 'px')).observe($('#top'));
  const headH = () => $('#top').offsetHeight;

  /* ---------- 路由 ---------- */
  const pages = { 'tab-convert-main': 'page-main', 'tab-convert-preference': 'page-preference', 'tab-convert-user-replace': 'page-user-replace', 'tab-convert-module': 'page-module' };
  let cur = null;
  const go = () => { const r = FH.route(), moved = cur && cur !== r; cur = r; for (const [k, id] of Object.entries(pages)) $('#' + id).hidden = k !== r; $$('#tabs a').forEach((a) => a.hash === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.title = `${FH.routes.find((x) => x[0] === r)[1]}｜繁化姬（第三方）`; root.dataset.route = r; dirty(); closePop(); closeMenus(); if (moved) scrollTo(0, 0); if (r === 'tab-convert-main') relayout(); };
  addEventListener('hashchange', go);
  $('#skip').onclick = (e) => { e.preventDefault(); const t = cur === 'tab-convert-main' ? $('#text-input') : $(`#${pages[cur]} h1`); t.tabIndex = 0; t.focus(); };
  const dirty = () => { const main = cur === 'tab-convert-main'; $('#setbar').hidden = main; $('#dirty-note').textContent = C.dirty ? '設定改過了，還沒儲存。' : C.hasSaved ? '設定已儲存在這台裝置。' : '設定會存在這台裝置的瀏覽器裡。'; $('#setbar').classList.toggle('dirty', C.dirty); chip.hidden = !(main && C.dirty); };
  const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'btn chip'; chip.dataset.action = 'save-settings'; chip.textContent = '儲存改過的設定'; chip.hidden = true; themeBtn.before(chip);

  /* ---------- 十種模式 ---------- */
  $('#modes').innerHTML = FH.converterGroups.map((g) => `<div class="mg" style="--k:${g.items.length}" role="group" aria-label="${esc(g.name)}"><span class="mg-n" aria-hidden="true">${esc(g.name)}</span>${g.items.map((c) => `<button type="button" data-converter="${c.id}" aria-pressed="false" title="${esc(c.desc)}">${esc(c.name)}</button>`).join('')}</div>`).join('');
  $('#modes-list').innerHTML = FH.converterGroups.map((g) => `<h3>${esc(g.name)}</h3><dl>${g.items.map((c) => `<div><dt>${esc(c.name)}</dt><dd>${esc(c.desc)}</dd></div>`).join('')}</dl>`).join('');
  const describe = (id) => { const c = FH.info.converters[id ?? S.converter]; $('#mode-desc').textContent = c ? `${c.name}：${c.desc}` : '選一種模式就開始轉換。'; };
  for (const [e, f] of [['pointerover', 1], ['focusin', 1], ['pointerleave', 0], ['focusout', 0]]) $('#modes').addEventListener(e, (x) => describe(f ? x.target.closest?.('[data-converter]')?.dataset.converter : null));
  $('#mode-help').onclick = () => $('#dlg-modes').showModal();
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));
  let blocked = null;
  const convert = async (id) => { closePop(); blocked = null; const p = FH.convert(id); const r = await p; if (r.code === 'superseded') return; if (!r.ok) { blocked = r; if (r.code === 'empty') $('#text-input').focus({ preventScroll: true }); render(); } toast(r.ok ? (S.result.unchanged ? '轉換前後文字沒有任何改變' : `已轉換成${S.result.info.name}`) : r.message); if (r.ok && narrow()) $('#paper').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); };

  /* ---------- 原稿 ---------- */
  const ta = $('#text-input'); let typed = false;
  ta.addEventListener('input', () => { typed = true; FH.setInput(ta.value, 'type'); typed = false; });
  FH.bindDrop($('#src'), (h) => $('#drop').classList.toggle('over', h), (r) => toast(r.message));
  $('#pick').onclick = () => $('#file').click(); $('#file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) toast((await FH.readFile(f)).message); };
  const sampleBtns = () => FH.samples.map((s) => `<button type="button" data-sample="${s.id}" title="${esc(s.file)}">${esc(s.name)}</button>`).join('');
  $('#samples').innerHTML = `<span>範例</span>${sampleBtns()}`;
  const plainLen = (t) => { let n = 0; for (const c of t) if (!/\s/.test(c)) n++; return n; };
  const paintInput = () => { if (!typed && ta.value !== S.input) { ta.value = S.input; ta.scrollTop = 0; } const f = FH.detectFormat(S.input); $('#src-count').textContent = S.input ? `${FH.info.textFormats[f]}，${nf(plainLen(S.input))} 字` : ''; const s = FH.sampleOf(); $$('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', String(s?.id === b.dataset.sample))); };
  let known = [], wasAss = false;
  const styleSum = () => { const jp = C.get('config-jp-text-styles'), ig = C.get('config-ignore-text-styles'); $('#styles summary').textContent = '字幕樣式設定' + (jp.length || ig.length ? `（${[jp.length ? '日文：' + jp.join('、') : '', ig.length ? '不處理：' + ig.join('、') : ''].filter(Boolean).join('，')}）` : ''); };
  const paintStyles = () => { const ass = FH.detectFormat(S.input) === 'Ass'; $('#styles').classList.toggle('need', ass); if (ass !== wasAss) { $('#styles').open = ass; wasAss = ass; if (!ass) known = []; } };
  FH.on('input', () => { blocked = null; paintInput(); paintStyles(); render(); });

  /* ---------- 手動修改：以修改前的分段為底，只標出真正改到的那一段，其餘改動照舊保留 ---------- */
  const U = Array.from, EQ = (t) => ({ eq: true, old: t, base: t, new: t }), hand = (old, base, now) => ({ eq: false, old, base, new: now, kind: 'word', manual: true, id: mid++ }); let mid = 2e6, snap = null;
  const span = (a, b) => { let p = 0, q = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++; while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++; return [p, q]; };
  function patch(segs, text) {
    const a = U(segs.map((s) => s.new).join('')), b = U(text), [p, q] = span(a, b), z = a.length - q, out = []; let at = 0, m = null, done = false, tail = '';
    const flush = () => { if (done) return; done = true; m ??= { old: '', base: '', pre: '', post: '' }; const now = m.pre + b.slice(p, b.length - q).join('') + m.post; if (m.old === now) { if (now) out.push({ ...EQ(now), base: m.base }); } else out.push(hand(m.old, m.base, now)); if (tail) out.push(EQ(tail)); };
    for (const s of segs) { const n = U(s.new), i = at, j = at + n.length; at = j; const hit = s.manual ? j >= p && i <= z : j > p && i < z; if (!hit) { if (i >= z) flush(); out.push(s); continue; }
      m ??= { old: '', base: '', pre: '', post: '' }; const head = n.slice(0, Math.max(0, p - i)).join(''), rest = n.slice(Math.max(0, z - i)).join(''); if (s.eq) { if (head) out.push(EQ(head)); tail = rest; const cut = n.slice(Math.max(0, p - i), Math.max(0, z - i)).join(''); m.old += cut; m.base += cut; } else { m.old += s.old; m.base += s.base; m.pre += head; m.post += rest; } }
    flush(); return out;
  }
  /* 行數變了：前後相同的行沿用原本的對應，中間才當成新增、刪除或修改 */
  function realign(r) {
    const now = r.lines.filter((l) => l.new != null).map((l) => l.new), was = snap.rows.filter((x) => x.text != null), [p, q] = span(was.map((x) => x.text), now), end = was.length - q, out = []; let k = 0, no = 0; const extra = () => { while (no < now.length - q) { const t = now[no++]; out.push({ oldNo: null, old: null, new: t, segs: t ? [hand('', '', t)] : [EQ('')], type: 'ins', edited: true }); } };
    for (const { l, segs, text } of snap.rows) { if (text == null) { out.push(l); continue; } const i = k++; if (i >= end) extra(); if (i >= p && i < end) { if (no < now.length - q) edit(l, segs, now[no]); else { if (l.old == null) continue; Object.assign(l, { new: null, newNo: null, segs: [{ ...hand(l.old, l.old, ''), line: true }], type: 'del', edited: true }); out.push(l); continue; } } out.push(l); no++; }
    extra(); r.lines.splice(0, r.lines.length, ...out);
  }
  const edit = (l, segs, t) => { l.new = t; l.edited = true; l.type = l.old == null ? 'ins' : l.old === t ? 'eq' : 'rep'; l.segs = l.old === t ? [EQ(t)] : patch(segs, t); };
  const settle = (how) => { const r = S.result; if (!r) { snap = null; return; } if (how === 'edit' && snap?.r === r) { if (snap.rows.length === r.lines.length && snap.rows.every((x, i) => x.l === r.lines[i])) snap.rows.forEach((x) => { if (x.l.new !== x.text) edit(x.l, x.segs, x.l.new); }); else realign(r); } let n = 0; r.lines.forEach((l) => { if (l.segs[0]?.line && !l.segs[0].reverted) { l.new = null; l.type = 'del'; } if (l.old == null) l.type = 'ins'; l.newNo = l.new == null ? null : ++n; }); snap = { r, rows: r.lines.map((l) => ({ l, segs: l.segs, text: l.new })) }; };
  /* 目前仍有效的改動；還原過的另外計 */
  const live = () => { const t = { word: 0, char: 0, manual: 0, all: 0, chars: 0, back: 0, had: {} }; for (const l of S.result?.lines ?? []) if (!l.promo) for (const s of l.segs) if (!s.eq) { const k = typeOf(s); t.had[k] = 1; if (s.reverted) { t.back++; continue; } t[k]++; t.all++; t.chars += Math.max(U(s.old).length, 1); } return t; };

  /* ---------- 稿紙排版：把結果切成格、行、頁 ---------- */
  const HALF = /[\x20-\x7e\u00a0-\u024f]/, SHUT = '，。、；：？！）」』》〉】”’．％', OPEN = '（「『《〈【“‘', ASS = /^(?:Dialogue|Comment):\s*[^,]*(?:,[^,]*){8},/;
  const kept = (s) => s.reverted ? s.kept : s.new, kindOf = (s) => s.manual ? '手動修改' : s.kind === 'word' ? '用詞' : '字形';
  const typeOf = (s) => s.manual ? 'manual' : s.kind; let filter = 'all'; const shown = (s) => s && (filter === 'all' || typeOf(s) === filter);
  let dir = store.get('dir') === 'v' ? 'v' : 'h';

  function chars(l, ass) {
    const out = []; for (const s of l.segs) { const g = s.eq ? null : s; if (!s.new) { if (g && (g.old !== g.new || g.reverted)) out.push({ ch: '', g }); continue; } const n = Array.from(s.new), w = g ? Array.from(g.reverted ? g.kept : g.old) : null, one = w && w.length === n.length && !n.some((c) => HALF.test(c)); n.forEach((ch, i) => out.push({ ch, g, was: one ? w[i] : null })); }
    if (!ass) return out;
    const k = Array.from(ASS.exec(l.new)?.[0] ?? '').length, body = out.slice(k), r = []; for (let i = 0; i < body.length; i++) { const c = body[i]; if (c.ch === '{') { let j = i; while (j < body.length && body[j].ch !== '}') j++; if (j < body.length) { i = j; continue; } } if (c.ch === '\\' && /[Nnh]/.test(body[i + 1]?.ch ?? '')) { r.push(body[i + 1].ch === 'h' ? { ch: ' ', g: null } : { br: true }); i++; continue; } r.push(c); } return r;
  }
  /* 半形字兩個占一格；一個英文單字盡量不拆 */
  function items(list, N) {
    const out = []; for (let i = 0; i < list.length;) { const c = list[i]; if (c.br || c.ch === '' || !HALF.test(c.ch)) { out.push(c.br ? c : { t: c.ch, w: c.ch === '' ? 0 : 1, g: c.g, was: c.was }); i++; continue; }
      let t = '', j = i; while (j < list.length && !list[j].br && list[j].g === c.g && list[j].ch && HALF.test(list[j].ch)) { t += list[j].ch; j++; if (/\s/.test(list[j - 1].ch) && !/\s/.test(list[j]?.ch ?? ' ')) break; }
      for (let k = 0; k < t.length; k += N * 2) { const p = t.slice(k, k + N * 2); out.push({ t: p, w: Math.ceil((p.trimEnd().length || 1) / 2), g: c.g, half: true }); } i = j; }
    return out;
  }
  /* 注音、拼音以一個音節為一格，格子是平常的兩倍寬 */
  const PH = /[\u3105-\u312f][\u3105-\u312fˊˇˋ˙]*|[a-zü]+[1-5]|[\x21-\x7e]+|\S/g;
  const phItems = (o, n) => { const a = o.match(/[\x21-\x7e]+|\S/g) ?? [], b = n.match(PH) ?? [], ok = a.length === b.length; return b.map((t, i) => /^[\u3105-\u312f]|^[a-zü]+[1-5]$/.test(t) ? { t, w: 2, ph: true, over: ok ? a[i] : '' } : HALF.test(t[0]) ? { t, w: Math.ceil(t.length / 4) * 2, half: true } : { t, w: 2 }); };
  function flow(list, N, u = 1) {
    const rows = []; let row = [], used = 0, hung = 0; const nl = () => { rows.push(row); row = []; used = 0; hung = 0; };
    for (const it of list) { if (it.br) { nl(); continue; } if (used + it.w > N) { if (row.length && it.w === u && SHUT.includes(it.t) && hung < 2) { row.push({ ...it, hang: true }); hung++; continue; } nl(); } else if (it.w === u && used === N - u && row.length && OPEN.includes(it.t)) nl(); row.push(it); used += it.w; }
    if (row.length || !rows.length) rows.push(row); return rows;
  }
  /* 沒有結果時，以原稿內容打草稿（只排開頭兩張） */
  const draft = () => { const t = S.input.slice(0, 6000); return { draft: true, textFormat: FH.detectFormat(S.input), text: t, jpTextStyles: [], converter: null, lines: t.split('\n').map((x, i) => ({ oldNo: i + 1, newNo: i + 1, old: x, new: x, type: 'eq', segs: [{ eq: true, old: x, base: x, new: x }] })) }; };
  function layout(r, N) {
    const fmt = r.textFormat, ph = FH.isPhonetic(r.converter), rows = [], used = new Set(); let off = 0;
    const put = (l, note, ass) => { const li = r.lines.indexOf(l); used.add(li); let rs; if (ph && l.type === 'rep' && l.old != null) { const cut = (s) => ass ? s.replace(ASS, '').replace(/\{[^}]*\}/g, '') : s, a = cut(l.old).split(/\\N/i), b = cut(l.new).split(/\\N/i); rs = b.flatMap((x, i) => flow(phItems(a.length === b.length ? a[i] : '', x), N, 2)); } else rs = flow(items(chars(l, ass), N), N); rs.forEach((it, i) => rows.push({ it, li, note: i ? null : note })); };
    const vis = r.lines.filter((l) => l.new != null);
    if (fmt === 'Ass') for (const l of vis) { if (l.promo) continue; const m = ASS.exec(l.new); if (!m) { off++; continue; } const p = m[0].split(','), t = p[1].split(':').map(parseFloat), s = p[3].trim(), jp = r.jpTextStyles?.includes(s); put(l, { a: FH.clock(t[0] * 3600 + t[1] * 60 + t[2]).slice(0, 5), b: /^Comment/.test(p[0]) ? '註解' : jp ? '日文' : p[4].trim() || s, full: `${p[1]} 到 ${p[2]}，樣式 ${s}${jp ? '（日文樣式）' : ''}${p[4].trim() ? `，說話人 ${p[4].trim()}` : ''}${/^Comment/.test(p[0]) ? '，註解行' : ''}` }, true); }
    else if (fmt === 'Srt' || fmt === 'WebVTT') { const cs = FH.cues(r.text, fmt); for (const c of cs) for (let i = c.from; i <= c.to; i++) if (vis[i]) put(vis[i], i === c.from ? { a: FH.clock(c.start).slice(0, 5), b: `第${c.n}句`, full: `第 ${c.n} 句，${FH.clock(c.start)} 到 ${FH.clock(c.end)}` } : null); off = cs.length ? 0 : vis.length; }
    else vis.forEach((l) => { if (!l.promo) put(l, { a: String(l.newNo), full: `第 ${l.newNo} 行` }); });
    if (!rows.length) vis.forEach((l) => put(l, { a: String(l.newNo ?? ''), full: `第 ${l.newNo} 行` }));
    let lost = 0; if (!ph) r.lines.forEach((l, li) => { if (!l.promo && !used.has(li)) lost += l.segs.filter((s) => !s.eq && !s.reverted).length; });
    return { rows, off, lost, sub: fmt === 'Ass' || fmt === 'Srt' || fmt === 'WebVTT', ph };
  }

  /* ---------- 畫稿紙 ---------- */
  const pane = $('#pane'), stage = $('#stage'); let LAY = null, G = null, marks = [], at = -1; const PER = 20;
  const cell = (it) => { const cls = `c${it.half ? ' half' : ''}${it.ph ? ' ph' : ''}${it.ph && it.t.length > 6 ? ' long' : ''}${it.hang ? ' hang' : ''}${it.half && it.t.trim().length <= 2 ? ' tcy' : ''}`; const body = it.ph && /[\u3105-\u312f]/.test(it.t) ? zhuyin(it.t) : `<b>${esc(it.t)}</b>`; return `<span class="${cls}"${it.w !== 1 ? ` style="--w:${it.w}"` : ''}>${it.was ? `<i class="was" aria-hidden="true">${esc(it.was)}</i>` : ''}${it.over ? `<i class="was over">${esc(it.over)}</i>` : ''}${body}</span>`; };
  const zhuyin = (t) => { const tone = /[ˊˇˋ˙]$/.exec(t)?.[0] ?? '', b = tone ? t.slice(0, -1) : t; return `<b class="zy${tone === '˙' ? ' light' : ''}"><span>${b}</span>${tone ? `<em>${tone}</em>` : ''}</b>`; };
  /* 原字的字級：至少 12px，長詞為了放進自己的格子最多縮到 11px */
  const wasSize = (t, w) => { const n = U(t).reduce((a, c) => a + (HALF.test(c) ? .58 : 1), 0); return Math.max(11, Math.min(G.was, (Math.max(w, 1) * G.c + 6) / n)).toFixed(1); };
  const upright = (t) => /[\x21-\x7e]/.test(t) && !/[\x21-\x7e]{3}/.test(t);
  const rowHTML = (r, i, cont) => { let h = '', k = 0; while (k < r.it.length) { const it = r.it[k]; if (!shown(it.g)) { if (it.t) h += cell(it); k++; continue; } const g = it.g, part = []; while (k < r.it.length && r.it[k].g === g) part.push(r.it[k++]); const w = part.reduce((n, x) => n + (x.hang ? 0 : x.w), 0), first = !cont.has(g.id); cont.add(g.id); const old = g.reverted ? g.kept : g.old, each = part.some((x) => x.was), sz = wasSize(old, w);
      h += `<span class="mk ${typeOf(g)}${g.reverted ? ' rv' : ''}${w ? '' : ' gone'}" role="button" tabindex="-1" data-id="${g.id}"${first ? '' : ' data-more'} aria-label="${esc(g.reverted ? `${g.new}，已還原，原本改成 ${old}` : `${old || '（無）'} 改為 ${g.new || '（刪除）'}`)}，${kindOf(g)}">${!each && first && old ? `<i class="was whole${upright(old) ? ' up' : ''}" aria-hidden="true" style="font-size:${sz}px">${esc(old)}</i>` : ''}${part.filter((x) => x.t).map(cell).join('')}</span>`; }
    return `<div class="row" data-r="${i}">${r.note ? `<span class="note" title="${esc(r.note.full)}"><span>${esc(r.note.a)}</span>${r.note.b ? `<span>${esc(r.note.b)}</span>` : ''}</span>` : ''}<div class="cells">${h}</div></div>`; };
  const hasMini = () => !!S.result && (S.result.text.includes('\n') || S.result.text.length > 24);
  function geometry(sub, ph) {
    const v = dir === 'v', W = pane.clientWidth, H = pane.clientHeight, m = narrow(), pad = m ? 6 : 14; const note = v ? (sub ? 40 : 26) : sub ? (m ? 46 : 64) : (m ? 28 : 44); const room = (v ? H : W) - note - (m ? 18 : 28) - pad * 2 - 6; const min = 30, N = [20, ph ? 16 : 15, 12, 10, 8].find((n) => room / n >= min) ?? 6, c = Math.max(24, Math.min(44, Math.floor(room / N))), was = Math.max(12, c * .37); return { N, c, was, lane: Math.round(Math.max(was + 6, c * .48)), note, pad, v };
  }
  function paper(r, opt = {}) {
    if (cur && cur !== 'tab-convert-main') return; const fmt = r.textFormat, sub = fmt === 'Ass' || fmt === 'Srt' || fmt === 'WebVTT'; stage.classList.toggle('has-mini', hasMini()); stage.classList.toggle('vert', dir === 'v'); G = geometry(sub, FH.isPhonetic(r.converter)); LAY = layout(r, G.N); if (r.draft) LAY.rows = LAY.rows.slice(0, PER * 2);
    const { rows } = LAY, unit = LAY.ph ? 2 : 1, total = Math.max(1, Math.ceil(rows.length / PER)), cont = new Set(); let h = '';
    for (let p = 0; p < total; p++) { let inner = ''; for (let i = 0; i < PER; i++) { const k = p * PER + i; if (G.v && i === PER / 2) inner += '<div class="seam" aria-hidden="true"><i></i><i></i></div>'; inner += rows[k] ? rowHTML(rows[k], k, cont) : '<div class="row void" aria-hidden="true"><div class="cells"></div></div>'; }
      h += `<div class="sheet"><div class="rows">${inner}</div><p class="print"><span>${G.N / unit} × ${PER} ＝ ${G.N / unit * PER}</span><span>${opt.blank ? '' : r.draft ? '草稿' : `第 <u>${p + 1}</u> 張，共 <u>${total}</u> 張`}</span></p></div>`; }
    pane.className = `pane ${G.v ? 'v' : 'h'}${r.draft ? ' draft' : ''}${opt.ink ? ' ink' : ''}${LAY.ph ? ' phon' : ''}`; pane.style.cssText = `--c:${G.c}px;--lane:${G.lane}px;--was:${G.was.toFixed(1)}px;--n:${G.N};--note:${G.note}px;--pad:${G.pad}px`; pane.innerHTML = h;
    if (opt.ink) $$('.row[data-r]', pane).forEach((x, i) => x.style.setProperty('--d', Math.min(i * 28, 560) + 'ms'));
    marks = $$('.mk:not([data-more])', pane).map((el) => ({ el, id: Number(el.dataset.id), r: Number(el.closest('.row').dataset.r) })); if (marks.length) marks[Math.max(0, Math.min(at, marks.length - 1))].el.tabIndex = 0;
    drawMini();
  }
  const EMPTY = () => ['', narrow() ? '把文字貼在上面，或開啟檔案。' : '把文字貼在左邊，或拖檔案進來。', '選一種模式，結果就寫在這裡。', '改過的字用硃筆寫，原字留在旁邊。'];

  /* ---------- 改動分布（頁邊縮圖） ---------- */
  const mini = $('#mini'), mc = $('#mini-c'), mv = $('#mini-v'); let P = null;
  function drawMini() {
    const on = !!LAY && hasMini(); mini.hidden = !on; if (!on) return;
    const v = dir === 'v', W = mini.clientWidth, H = mini.clientHeight, L = v ? W : H, X = v ? H : W; if (!W || !H) return; const n = Math.max(LAY.rows.length, 1), pitch = Math.min(12, (L - 4) / n), cw = (X - 10) / G.N, dpr = devicePixelRatio || 1; mc.width = W * dpr; mc.height = H * dpr; const x = mc.getContext('2d'); x.scale(dpr, dpr); const cs = getComputedStyle(root), ink = cs.getPropertyValue('--mini').trim(), red = cs.getPropertyValue('--red').trim();
    const bar = (r, a, w, col, t) => { x.fillStyle = col; const y = 2 + r * pitch + (pitch - t) / 2; v ? x.fillRect(W - y - t, 5 + a * cw, t, w * cw) : x.fillRect(5 + a * cw, y, w * cw, t); };
    LAY.rows.forEach((row, r) => { let a = 0; for (const it of row.it) { const w = it.hang ? 0 : it.w; if (w) shown(it.g) && !it.g.reverted ? bar(r, a, Math.max(w, .8), red, Math.max(1.5, pitch * (it.g.kind === 'word' ? .72 : .42))) : it.t.trim() && bar(r, a, w, ink, Math.max(1, pitch * .24)); a += w; } });
    P = { pitch, n, v, W, H }; view();
  }
  const rowEls = () => $$('.row[data-r]', pane);
  function view() {
    if (!P || mini.hidden) return; const b = pane.getBoundingClientRect(), els = rowEls(); let a = -1, z = -1; for (let i = 0; i < els.length; i++) { const r = els[i].getBoundingClientRect(), mid = P.v ? (r.left + r.right) / 2 : (r.top + r.bottom) / 2; if (P.v ? mid > b.left && mid < b.right : mid > b.top && mid < b.bottom) { if (a < 0) a = i; z = i; } } if (a < 0) a = z = P.n - 1;
    const s = 2 + a * P.pitch, t = Math.max(6, (z - a + 1) * P.pitch); mv.style.cssText = P.v ? `top:0;bottom:0;right:${s}px;width:${t}px` : `left:0;right:0;top:${s}px;height:${t}px`; mini.setAttribute('aria-valuemin', 1); mini.setAttribute('aria-valuemax', P.n); mini.setAttribute('aria-valuenow', a + 1); mini.setAttribute('aria-valuetext', rowInfo(a));
  }
  const rowInfo = (i) => { const r = LAY.rows[i]; const n = new Set(r.it.filter((x) => shown(x.g) && !x.g.reverted).map((x) => x.g.id)).size; return `稿紙第 ${i + 1} 行，${n ? `${n} 處改動` : LAY.ph ? '整行改寫' : '沒有改動'}`; };
  const rowAt = (e) => { const b = mini.getBoundingClientRect(), d = P.v ? b.right - e.clientX : e.clientY - b.top; return Math.max(0, Math.min(P.n - 1, Math.floor((d - 2) / P.pitch))); };
  function toRow(i, flash) { const el = $(`.row[data-r="${i}"]`, pane); if (!el) return; const a = el.getBoundingClientRect(), b = pane.getBoundingClientRect(); if (G.v) pane.scrollLeft += (a.left + a.right) / 2 - (b.left + b.right) / 2; else pane.scrollTop += (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2; if (flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } }
  const tip = $('#mini-tip');
  let drag = false; mini.addEventListener('pointerdown', (e) => { drag = true; mini.setPointerCapture(e.pointerId); closePop(); toRow(rowAt(e), true); }); mini.addEventListener('pointerup', () => { drag = false; }); mini.addEventListener('pointercancel', () => { drag = false; });
  mini.addEventListener('pointermove', (e) => { const i = rowAt(e); if (drag) toRow(i); tip.hidden = false; const t = LAY.rows[i].it.map((x) => x.t).join(''); tip.innerHTML = `<b>${esc(rowInfo(i))}</b><span>${esc(t.length > 24 ? t.slice(0, 24) + '…' : t) || '空行'}</span>`; const s = stage.getBoundingClientRect(); if (P.v) tip.style.cssText = `right:${Math.min(s.width - 250, Math.max(8, s.right - e.clientX - 60))}px;top:${P.H + 10}px`; else tip.style.cssText = `right:${P.W + 10}px;top:${Math.min(s.height - 60, Math.max(4, e.clientY - s.top - 24))}px`; });
  mini.addEventListener('pointerleave', () => { tip.hidden = true; });
  mini.addEventListener('keydown', (e) => { const n = Number(mini.getAttribute('aria-valuenow')) - 1, to = { ArrowDown: n + 1, ArrowUp: n - 1, ArrowLeft: n + (P.v ? 1 : -1), ArrowRight: n + (P.v ? -1 : 1), PageDown: n + 10, PageUp: n - 10, Home: 0, End: P.n - 1 }[e.key]; if (to == null) return; e.preventDefault(); e.stopPropagation(); step(Math.max(0, Math.min(P.n - 1, to)) - n); });
  const step = (d) => { const p = G.c + G.lane; if (G.v) pane.scrollLeft -= d * p; else pane.scrollTop += d * p; };
  let raf = 0; pane.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { view(); if (!pop.hidden) place(); }); }, { passive: true });
  /* 直書時把滾輪換成橫向捲動；到底了就交還給頁面 */
  pane.addEventListener('wheel', (e) => { if (dir !== 'v' || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.ctrlKey) return; const x = pane.scrollLeft, k = e.deltaMode === 1 ? 32 : 1; pane.scrollLeft -= e.deltaY * k; if (Math.abs(pane.scrollLeft - x) > .5) e.preventDefault(); }, { passive: false });

  /* ---------- 逐處核對 ---------- */
  const pop = $('#pop'); let openId = null;
  const seg = (id) => { for (const l of S.result?.lines ?? []) { const s = l.segs.find((x) => !x.eq && x.id === id); if (s) return { s, l }; } return null; };
  const same = (s) => { const k = s.old + '\0' + kept(s); return S.result.lines.flatMap((l) => l.promo ? [] : l.segs.filter((x) => !x.eq && x.old + '\0' + kept(x) === k)); };
  const big = (t, cls) => t ? `<span class="pc ${cls}">${Array.from(t.length > 14 ? t.slice(0, 14) + '…' : t).map((c) => `<b>${esc(c)}</b>`).join('')}</span>` : `<span class="pc ${cls}"><em>${cls === 'new' ? '刪除' : '沒有'}</em></span>`;
  function openPop(i, focus) {
    if (!marks.length) return; at = (i + marks.length) % marks.length; const m = marks[at], f = seg(m.id); if (!f) return; const { s, l } = f, all = same(s), on = all.filter((x) => !x.reverted).length; openId = m.id; $$('.mk.on', pane).forEach((x) => x.classList.remove('on')); $$(`.mk[data-id="${m.id}"]`, pane).forEach((x) => x.classList.add('on')); $$('.mk[tabindex="0"]', pane).forEach((x) => { x.tabIndex = -1; }); m.el.tabIndex = 0;
    const plain = Array.from(s.old).length >= 1 && !s.manual, prot = C.get('config-user-protect-replace').split('\n').includes(s.old);
    pop.innerHTML = `<div class="pop-h"><span>${kindOf(s)}</span><span>第 ${at + 1} 處，共 ${marks.length} 處</span><button type="button" class="x" data-p="close" aria-label="關閉">×</button></div>
      <div class="pair">${big(s.old, 'old')}<span class="to">改為</span>${big(kept(s), 'new' + (s.reverted ? ' rv' : ''))}</div>
      <p class="pop-n">${s.reverted && on ? '這處已還原成原字。' : ''}${all.length > 1 ? `全文出現 ${all.length} 次${!on ? '，都已還原' : on < all.length ? `，其中 ${all.length - on} 次已還原` : ''}。` : `全文只出現這 1 次${on ? '' : '，已還原'}。`}${l.newNo ? `在檔案第 ${l.newNo} 行。` : ''}</p>
      <div class="pop-a"><button type="button" class="btn solid" data-p="toggle" data-k="toggle">${s.reverted ? '改回來' : '還原這處'}</button>${all.length > 1 ? `<button type="button" class="btn" data-p="all" data-k="all">${on ? `${all.length} 處都還原` : `${all.length} 處都改回來`}</button>` : ''}<span class="gap"></span><button type="button" class="btn sq" data-p="prev" data-k="prev" aria-label="上一處" title="上一處（K）">${I.prev}</button><button type="button" class="btn sq" data-p="next" data-k="next" aria-label="下一處" title="下一處（J）">${I.next}</button></div>
      ${plain ? `<button type="button" class="link" data-p="protect" data-k="protect" ${prot ? 'disabled' : ''}>${prot ? `已加入保護字詞${C.dirty ? '，記得儲存設定' : ''}` : `以後都不要轉換「${esc(s.old.length > 8 ? s.old.slice(0, 8) + '…' : s.old)}」`}</button>` : ''}`;
    pop.hidden = false; root.classList.add('popping'); const b = pane.getBoundingClientRect(), r = m.el.getBoundingClientRect(), mg = G.c * 2; if (r.top < b.top + (G.v ? 0 : mg) || r.bottom > b.bottom - (G.v ? 0 : mg) || r.left < b.left + (G.v ? mg : 0) || r.right > b.right - (G.v ? mg : 0)) toRow(m.r); place(); clear(m.el); if (focus) $('[data-p="toggle"]', pop).focus({ preventScroll: true }); paintNav();
  }
  /* 手機的小卡固定在下方：把正在看的那一格移到小卡上面 */
  const clear = (el) => { if (innerWidth >= 700) return; const over = () => el.getBoundingClientRect().bottom + 12 - pop.getBoundingClientRect().top; let d = over(); if (d <= 0) return; if (!G.v) { pane.scrollTop += d; d = over(); } if (d > 0) scrollBy(0, d); };
  function place() { const m = marks[at]; if (!m || pop.hidden) return; if (innerWidth < 700) { pop.style.cssText = ''; return; } const d = $('#desk').getBoundingClientRect(), b = pane.getBoundingClientRect(), r = m.el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight; const out = r.bottom < b.top || r.top > b.bottom || r.right < b.left || r.left > b.right; pop.style.visibility = out ? 'hidden' : ''; let x, y; const lim = innerHeight - 8;
    if (G.v) { x = r.right + G.lane + 10; if (x + w > d.right - 4) x = r.left - w - 12; y = r.top - 20; } else { x = r.left + r.width / 2 - w / 2; y = r.bottom + 10; if (y + h > Math.min(lim, d.bottom + 60)) y = r.top - G.lane - h - 8; } x = Math.max(d.left + 4, Math.min(d.right - w - 4, x)); y = Math.max(headH() + 6, Math.min(lim - h, y)); pop.style.left = x - d.left + 'px'; pop.style.top = y - d.top + 'px'; }
  function closePop(back) { if (pop.hidden) return; pop.hidden = true; root.classList.remove('popping'); $('#live').textContent = ''; openId = null; $$('.mk.on', pane).forEach((x) => x.classList.remove('on')); if (back) marks[at]?.el.focus({ preventScroll: true }); }
  const jump = (d, focus) => { if (!marks.length) return; const to = at < 0 ? (d > 0 ? 0 : marks.length - 1) : pop.hidden && !visited ? at : at + d; visited = true; openPop(to, focus); }; let visited = false;
  const flip = (ids) => { ids.forEach((id) => FH.toggleSeg(id)); };
  pop.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; const a = b.dataset.p, f = seg(openId); if (a === 'close') return closePop(true); if (a === 'prev' || a === 'next') return keep(pop, () => jump(a === 'next' ? 1 : -1)); if (!f) return;
    if (a === 'toggle') { flip([openId]); say(f.s.reverted ? (f.s.old ? `已還原成「${f.s.old}」` : `已拿掉「${f.s.kept}」`) : f.s.new ? `已改回「${f.s.new}」` : `已拿掉「${f.s.old}」`); } if (a === 'all') { const l = same(f.s), on = l.some((x) => !x.reverted); flip(l.filter((x) => !!x.reverted !== on).map((x) => x.id)); say(on ? `已還原 ${l.length} 處「${f.s.old}」` : `${l.length} 處都改回「${f.s.new}」`); }
    if (a === 'protect') { const v = C.get('config-user-protect-replace'); C.set('config-user-protect-replace', (v.trim() ? v.replace(/\n*$/, '\n') : '') + f.s.old); say(`已把「${f.s.old}」加入保護字詞，記得儲存設定`); keep(pop, () => openPop(at)); } });
  pane.addEventListener('click', (e) => { let el = e.target.closest('.mk'); if (!el && marks.length) { let best = 22; for (const x of $$('.mk', pane)) { const r = x.getBoundingClientRect(), dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom), d = Math.hypot(dx, dy); if (d < best && matchMedia('(pointer:coarse)').matches) { best = d; el = x; } } } if (!el) return closePop(); visited = true; openPop(marks.findIndex((m) => m.id === Number(el.dataset.id)), false); el.focus({ preventScroll: true }); });
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !e.target.closest('#pop,#pane,#tray,#mini')) closePop(); });
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { if ($('dialog[open]')) return; const mb = $('.menu>button[aria-expanded="true"]'); if (mb) { closeMenus(); mb.focus(); return; } if (!pop.hidden) { e.preventDefault(); return closePop(true); } if (fullEl) { e.preventDefault(); unfull(); } return; }
    if (cur !== 'tab-convert-main' || $('dialog[open]') || e.target.closest?.('input,textarea,select,[contenteditable]')) return; const inPaper = e.target.closest?.('#pane,#pop'), k = e.key.toLowerCase(), fw = k === 'j' || (inPaper && (k === 'arrowdown' || (dir === 'v' && k === 'arrowleft'))), bw = k === 'k' || (inPaper && (k === 'arrowup' || (dir === 'v' && k === 'arrowright')));
    if ((fw || bw) && marks.length) { e.preventDefault(); const inPop = pop.contains(document.activeElement); keep(pop, () => jump(fw ? 1 : -1)); if (!inPop) marks[at].el.focus({ preventScroll: true }); return; }
    if (inPaper && e.target.classList.contains('mk') && (k === 'enter' || k === ' ')) { e.preventDefault(); at = marks.findIndex((m) => m.id === Number(e.target.dataset.id)); visited = true; openPop(at, true); return; }
    if (k === 'r' && !pop.hidden) { e.preventDefault(); $('[data-p="toggle"]', pop).click(); }
  });
  /* 從表格跳到稿紙上的某一處 */
  const reveal = (li, id) => { if (filter !== 'all' && id != null && !marks.some((m) => m.id === id)) { filter = 'all'; paper(S.result); } const i = id != null ? marks.findIndex((m) => m.id === id) : -1; $('#paper').scrollIntoView({ behavior: 'auto', block: narrow() ? 'center' : 'start' }); if (i >= 0) { visited = true; openPop(i); marks[i].el.focus({ preventScroll: true }); return; } const r = LAY.rows.findIndex((x) => x.li === li); if (r >= 0) toRow(r, true); };

  /* ---------- 全螢幕：其餘內容設為 inert，焦點留在裡面 ---------- */
  let fullEl = null, fullBtn = null, inerted = [];
  function full(el, btn) { if (fullEl) return unfull(); closePop(); fullEl = el; fullBtn = btn?.dataset.action; el.classList.add('is-full'); root.classList.add('has-full'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); for (let n = el; n !== document.body; n = n.parentElement) for (const s of n.parentElement.children) if (s !== n && s.id !== 'toast' && s.tagName !== 'SCRIPT' && !s.inert) { s.inert = true; inerted.push(s); } fullLabel(); relayout(); ($('textarea,.pane', el) ?? $('button', el))?.focus(); }
  function unfull() { const el = fullEl; fullEl = null; el.classList.remove('is-full'); root.classList.remove('has-full'); el.removeAttribute('role'); el.removeAttribute('aria-modal'); inerted.forEach((s) => { s.inert = false; }); inerted = []; closePop(); fullLabel(); relayout(); $(`[data-action="${fullBtn}"]`)?.focus(); }
  const fullLabel = () => $$('[data-full]').forEach((b) => { const on = fullEl?.id === b.dataset.full, n = { src: '原稿', paper: '稿紙', diff: '差異比較' }[b.dataset.full]; b.setAttribute('aria-label', on ? '離開全螢幕' : n + '全螢幕'); b.title = on ? '離開全螢幕（Esc）' : n + '全螢幕'; b.innerHTML = on ? '離開' : I.full; b.classList.toggle('leaving', on); });

  /* ---------- 工具列 ---------- */
  const tray = $('#tray');
  function paintTray() {
    const r = S.result, st = FH.stats(), n = live(); let l = '';
    if (S.busy) l = `<p class="say" role="status">正在轉換成${esc(FH.info.converters[S.converter]?.name ?? '')}</p>`;
    else if (r && FH.isPhonetic(r.converter)) l = `<p class="say">${st.changedLines ? `${st.changedLines} 行改寫成${r.converter === 'Pinyin' ? '拼音' : '注音'}，原字在格子旁邊` : '轉換前後文字沒有任何改變'}</p>`;
    else if (r && !n.all && !n.back) l = '<p class="say">轉換前後文字沒有任何改變</p>';
    else if (r) l = `<div class="seg" role="group" aria-label="標示哪些改動">${[['all', '全部'], ['word', '用詞'], ['char', '字形'], ...(n.had.manual ? [['manual', '手動']] : [])].map(([k, name]) => `<button type="button" data-filter="${k}" data-k="f-${k}" aria-pressed="${filter === k}" ${k === 'all' || n.had[k] ? '' : 'disabled'}>${name} <span>${nf(n[k])}</span></button>`).join('')}</div>${n.back ? `<span class="back">已還原 ${nf(n.back)} 處</span>` : ''}<div class="nav"><button type="button" class="btn sq" data-nav="-1" data-k="n-1" aria-label="上一處" title="上一處（K 或上鍵）">${I.prev}</button><button type="button" class="btn sq" data-nav="1" data-k="n1" aria-label="下一處" title="下一處（J 或下鍵）">${I.next}</button><span id="nav-n"></span></div>`;
    else if (blocked?.code === 'demo-only') l = `<div class="say warn"><p>${esc(blocked.message)}想看結果，可以換成範例：</p><div class="samples in">${sampleBtns()}</div></div>`;
    else l = `<p class="say">${S.input.trim() ? '草稿，還沒轉換。選上面任一種模式。' : '還沒有文字'}</p>`;
    keep(tray, () => { tray.innerHTML = `<div class="tray-l">${l}</div><div class="tray-r"><div class="seg" role="group" aria-label="書寫方向"><button type="button" data-dir="h" data-k="d-h" aria-pressed="${dir === 'h'}">橫書</button><button type="button" data-dir="v" data-k="d-v" aria-pressed="${dir === 'v'}">直書</button></div>${r ? `<button type="button" class="btn" data-action="download" data-k="dl">下載</button><button type="button" class="btn solid" data-action="copy" data-k="cp">複製結果</button>` : ''}<button type="button" class="ghost icon" data-action="fullscreen-output" data-full="paper" data-k="fs"></button></div>`; }); fullLabel(); paintNav();
  }
  const paintNav = () => { const n = $('#nav-n'); if (n) n.textContent = visited && marks.length ? `第 ${at + 1} 處` : ''; };
  tray.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.filter) { filter = b.dataset.filter; at = -1; visited = false; closePop(); paper(S.result); paintTray(); } if (b.dataset.nav) jump(Number(b.dataset.nav)); if (b.dataset.dir) { dir = b.dataset.dir; store.set('dir', dir); const li = LAY?.rows[Number(mini.getAttribute('aria-valuenow') ?? 1) - 1]?.li; closePop(); render(); if (S.result && li) { const r = LAY.rows.findIndex((x) => x.li === li); toRow(r); } } });

  /* ---------- 轉換紀錄 ---------- */
  const when = (t) => new Date(t * 1000).toLocaleString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  function paintMeta() {
    const r = S.result, box = $('#meta'), nr = FH.notReflected(); if (!r) { const sv = FH.savedResult(); box.innerHTML = !S.busy && sv ? `<div class="saved"><p>上次修改過的結果還留著，共 ${nf(plainLen(sv))} 字。</p><button type="button" class="btn" id="copy-saved">複製上次的結果</button></div>` : ''; return; }
    const jp = (k) => esc(FH.jpStrategies.find((x) => x[0] === k)?.[1] ?? k), mods = r.usedModules.map((m) => FH.info.modules[m]?.name ?? m), rows = [['轉換模式', esc(r.info.name), 1], ['文字格式', esc(r.textFormatName), 1], ['執行耗時', `${r.execTime.toFixed(3)} 秒`, 1], ['日文樣式', r.jpTextStyles.length ? esc(r.jpTextStyles.join('、')) : '沒有日文樣式', r.jpTextStyles.join('、').length < 9], ['程式碼版本', `${esc(r.revisions.build)}<small>${esc(when(r.revisions.time))} 更新：${esc(r.revisions.msg)}</small>`], ['一般日文', jp(r.jpText)], ['日文樣式的處理', jp(r.jpStyle)], ['使用模組', mods.length ? esc(mods.join('、')) : '未使用任何模組']];
    keep(box, () => { box.innerHTML = `<div id="convert-summary"><div class="head"><h2>轉換紀錄</h2><button type="button" class="ghost" data-action="close-summary" data-k="cs">關閉結果</button></div>${nr.length ? `<p class="notice">示範版的結果不會反映：${esc(nr.join('、'))}。</p>` : ''}${r.before !== S.input ? '<p class="notice">原稿改過了，這份是改之前的結果。再選一次模式就會更新。</p>' : ''}<div class="where">${LAY && (LAY.off || LAY.lost || r.lines.some((l) => l.promo)) ? `<p class="offgrid">${LAY.off ? `檔頭與樣式共 ${LAY.off} 行沒有放上稿紙${LAY.lost ? `，其中有 ${LAY.lost} 處改動` : ''}。` : ''}${r.lines.some((l) => l.promo) ? '繁化姬在檔案開頭加了一段註記。' : ''}</p>` : ''}<p class="jumps"><button type="button" class="link pairs-link" data-to="sec-pairs">訂正表</button><button type="button" class="link" data-to="sec-diff">差異比較</button><button type="button" class="link" data-to="sec-full">看完整檔案</button></p></div><dl>${rows.map(([a, b, s]) => `<div${s ? ' class="s"' : ''}><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>`; });
  }

  /* ---------- 訂正表：次數用「正」字劃記 ---------- */
  const STROKES = ['M2 3H14', 'M8 3V14', 'M8 8H13', 'M4 8V14', 'M1 14H15'];
  const tally = (n) => { let h = ''; for (let i = 0; i < n; i += 5) h += `<svg viewBox="0 0 16 16" width="17" height="17" aria-hidden="true">${STROKES.slice(0, Math.min(5, n - i)).map((d) => `<path d="${d}"/>`).join('')}</svg>`; return h; };
  function pairsHTML(side) {
    const r = S.result, st = FH.stats(), n = r && live(), all = r ? FH.pairs().filter((p) => p.old !== p.new) : [], h = `<div class="sec-h"><h2${side ? ' id="side-h"' : ''}>訂正表</h2>${r && !FH.isPhonetic(r.converter) && (n.all || n.back) ? `<p>全文 ${nf(st.total)} 字，改動 ${nf(n.chars)} 字，共 ${nf(all.length)} 種${n.back ? `，已還原 ${nf(n.back)} 處` : ''}</p>` : ''}</div>`; if (!r) return h + `<p class="hint">轉換之後，改過的字和次數會列在這裡。</p>`; if (FH.isPhonetic(r.converter)) return h + '<p class="hint">整行都改寫了，不逐字列出。</p>'; if (!all.length) return h + `<p class="hint">${n.back ? '改動都還原了。' : '沒有改動。'}</p>`;
    return h + `<div class="scroll" tabindex="0" role="region" aria-label="訂正表內容"><table class="ptab"><thead><tr><th scope="col">原字</th><th scope="col">改後</th><th scope="col">類型</th><th scope="col">次數</th><th scope="col">檔案行號</th></tr></thead><tbody>${all.map((p) => `<tr><td class="k">${esc(p.old) || '（無）'}</td><td class="k r">${esc(p.new) || '（刪除）'}</td><td class="ty">${seg(p.ids[0])?.s.manual ? '手動' : p.kind === 'word' ? '用詞' : '字形'}</td><td class="t">${tally(Math.min(p.count, 50))}<span>${p.count}</span></td><td class="ln">${p.lines.slice(0, 5).map((li) => { const id = p.ids.find((i) => r.lines[li].segs.some((s) => s.id === i)); return `<button type="button" class="link" data-li="${li}" data-id="${id}" aria-label="到第 ${r.lines[li].newNo} 行">${r.lines[li].newNo}</button>`; }).join('')}${p.lines.length > 5 ? `<span>等 ${p.lines.length} 行</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function compareHTML() { const m = FH.compare(); const h = '<div class="sec-h"><h2>各模式的寫法</h2><p>同一個詞，換一種模式會怎麼寫。選欄名可以直接改用那種模式。</p><p class="swipe" hidden>左右捲動看其他模式。</p></div>'; if (!m || !m.rows.length) return h + '<p class="hint">這段文字沒有各地寫法不同的用詞。</p>';
    const now = m.cols.findIndex((c) => c.id === S.converter); if (now > 0) { m.cols.unshift(...m.cols.splice(now, 1)); m.rows.forEach((r) => r.forms.unshift(...r.forms.splice(now, 1))); }
    return h + `<div class="scroll" tabindex="0" role="region" aria-label="各模式寫法對照"><table class="ctab"><thead><tr><th scope="col">原字</th>${m.cols.map((c) => `<th scope="col" class="${c.id === S.converter ? 'now' : ''}"><button type="button" data-use="${c.id}" ${c.id === S.converter ? 'aria-current="true"' : ''}>${esc(c.name)}</button></th>`).join('')}</tr></thead><tbody>${m.rows.map((r) => `<tr><th scope="row">${esc(r.old)}</th>${r.forms.map((f, i) => `<td class="${f !== r.old ? 'r' : ''}${m.cols[i].id === S.converter ? ' now' : ''}">${esc(f ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }

  /* ---------- 稿紙以下：對照、差異、完整文字 ---------- */
  $('#below').innerHTML = `<div class="two"><section class="sec" id="sec-pairs"></section><section class="sec" id="sec-cmp"></section></div>
    <section class="sec" id="sec-diff"><div id="diff"><div class="sec-h"><h2>差異比較</h2><div class="seg" id="tpl" role="group" aria-label="差異比較的樣板"></div><span class="gap"></span><button type="button" class="btn" data-action="screenshot">存成圖片</button><button type="button" class="ghost icon" data-action="fullscreen-diff" data-full="diff"></button></div><div id="diff-note"></div><div id="diff-container" class="scroll" tabindex="0" role="region" aria-label="差異比較內容"></div></div></section>
    <div class="two last"><section class="sec" id="sec-full"><div class="sec-h"><h2>完整文字</h2><p id="full-n"></p></div><textarea id="text-output" aria-label="完整的轉換結果，可以直接修改" spellcheck="false"></textarea></section>
    <section class="sec" id="sec-api"><div class="sec-h"><h2>API 請求</h2><p>同樣的設定，用指令呼叫會是這樣。只列出和預設不同的參數。</p></div><pre id="curl" tabindex="0" role="region" aria-label="curl 指令"></pre><button type="button" class="btn" id="copy-curl">複製指令</button></section></div>`;
  const out = $('#text-output'); let ot; const flush = () => { clearTimeout(ot); ot = 0; if (S.result && out.value !== S.result.text) FH.setOutput(out.value); }; out.addEventListener('input', () => { clearTimeout(ot); ot = setTimeout(flush, 350); }); out.addEventListener('blur', () => ot && flush());
  FH.bindDiffEditing($('#diff-container'), (r) => toast(r.message));
  function paintDiff() {
    const r = S.result, box = $('#diff-container'), note = $('#diff-note'), T = C.get('config-diff-template'); keep($('#tpl'), () => { $('#tpl').innerHTML = C.field('config-diff-template').options.map(([v, n]) => `<button type="button" data-tpl="${v}" data-k="${v}" aria-pressed="${v === T}">${n}</button>`).join(''); });
    if (!r) { box.innerHTML = note.innerHTML = ''; return; } const d = FH.diffRows(), n = []; $('#tpl').hidden = !d; if (d?.smart) n.push('因啟用了「智慧型本地化差異比較」，此差異比較僅顯示本地化的部分。'); if (d?.hidden) n.push('某些差異比較已經因為使用者設定而被隱藏。'); if (d?.hunks.length && !/Unified|Context|Combined/.test(T)) n.push('點結果那一行可以直接改，按 Enter 套用。'); note.innerHTML = n.map((x) => `<p>${x}</p>`).join('');
    box.innerHTML = !d ? '<p class="hint">未啟用此功能。可以在<a href="#tab-convert-preference">偏好設定</a>打開差異比較。</p>' : d.hunks.length ? FH.diffHTML() : `<p class="hint">${r.unchanged ? '轉換前後文字沒有任何改變' : '沒有需要列出的差異'}</p>`;
  }
  function paintOut() { const r = S.result, t = r?.text ?? ''; if (out.value !== t) out.value = t; $('#full-n').textContent = r ? `${r.edited ? '已修改，' : ''}可以直接在這裡改，稿紙會跟著更新。` : ''; $('#curl').textContent = r ? FH.curl() : ''; }
  $('#page-main').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.li != null && d.id) reveal(Number(d.li), Number(d.id)); if (d.use) convert(d.use); if (d.tpl) C.set('config-diff-template', d.tpl); if (d.to) $('#' + d.to).scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); if (b.id === 'copy-curl') FH.copy(FH.curl()).then((r) => toast(r.message)); if (b.id === 'copy-saved') FH.copy(FH.savedResult()).then((r) => toast(r.message)); });

  /* 還有內容在捲動範圍外時，邊緣漸淡 */
  const edges = () => $$('#src,#meta,.scroll').forEach((s) => { if (!s.offsetWidth) return; const r = s.scrollWidth - s.clientWidth - s.scrollLeft > 3, b = s.id !== 'diff-container' && s.scrollHeight - s.clientHeight - s.scrollTop > 3; s.classList.toggle('more-r', r); s.classList.toggle('more-b', b); const w = $('.swipe', s.parentElement); if (w && s.parentElement.id === 'sec-cmp') w.hidden = s.scrollWidth - s.clientWidth < 4; });
  addEventListener('scroll', (e) => { if (e.target.matches?.('#src,#meta,.scroll')) edges(); }, { capture: true, passive: true }); new ResizeObserver(edges).observe($('#bench')); $('#styles').addEventListener('toggle', edges);

  /* ---------- 重畫 ---------- */
  function render(how) {
    const r = S.result, empty = !S.input.trim(); root.dataset.state = S.busy ? 'busy' : r ? 'done' : empty ? 'empty' : 'ready'; if (how === 'convert') { at = -1; visited = false; filter = 'all'; $('#styles').open = false; } if (filter === 'manual' && !(r && live().had.manual)) filter = 'all';
    const x = pane.scrollLeft, y = pane.scrollTop; if (r) paper(r, { ink: how === 'convert' && !calm() }); else if (empty) paper({ draft: true, textFormat: 'PlainText', text: '', jpTextStyles: [], converter: null, lines: EMPTY().map((t, i) => ({ oldNo: i + 1, newNo: '', old: t, new: t, type: 'eq', segs: [{ eq: true, old: t, base: t, new: t }] })) }, { blank: true }); else paper(draft());
    if (how === 'convert') { pane.scrollTop = 0; pane.scrollLeft = 0; } else { pane.scrollLeft = x; pane.scrollTop = y; } pane.classList.toggle('busy', S.busy);
    $$('[data-converter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.converter === S.converter && (!!r || S.busy)))); describe();
    paintTray(); paintMeta(); $('#below').hidden = !r; $('#side').innerHTML = pairsHTML(true); $('#sec-pairs').innerHTML = r ? pairsHTML() : ''; if (how !== 'revert' && how !== 'edit') $('#sec-cmp').innerHTML = r ? compareHTML() : ''; paintDiff(); paintOut(); paintUsed(); view(); edges();
  }
  const relayout = () => { if (cur !== 'tab-convert-main') return; const keepOpen = openId; render('size'); if (keepOpen != null && !pop.hidden) place(); };
  let rt, lw = 0, lh = 0; new ResizeObserver(() => { const w = stage.clientWidth, h = stage.clientHeight; if (Math.abs(w - lw) < 2 && Math.abs(h - lh) < 2) return; lw = w; lh = h; clearTimeout(rt); rt = setTimeout(relayout, 60); }).observe(stage);
  FH.on('busy', () => render('busy'));
  FH.on('result', ({ how }) => { settle(how); const id = openId, inPane = pane.contains(document.activeElement) && document.activeElement !== pane; render(how); if (inPane) (marks[at]?.el ?? pane).focus({ preventScroll: true }); if (how === 'revert' && id != null) { const i = marks.findIndex((m) => m.id === id); if (i >= 0) keep(pop, () => openPop(i)); else closePop(); } else if (how !== 'refresh') closePop(); });

  /* ---------- 共用動作 ---------- */
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action],[data-converter],[data-sample]'); if (!b) return; if (b.dataset.converter) return convert(b.dataset.converter); if (b.dataset.sample) { FH.closeSummary(); FH.loadSample(b.dataset.sample); return toast(`已放入範例：${FH.samples.find((s) => s.id === b.dataset.sample).name}`); }
    switch (b.dataset.action) {
      case 'clear': FH.closeSummary(); FH.setInput('', 'clear'); ta.focus({ preventScroll: true }); break;
      case 'copy': toast((await FH.copy()).message); break; case 'download': toast(FH.download().message); break;
      case 'screenshot': { const cs = getComputedStyle(root), v = (n) => cs.getPropertyValue(n).trim(); toast(FH.screenshot({ bg: v('--paper'), ink: v('--ink'), dim: v('--soft'), del: v('--del'), ins: v('--ins'), font: '18px Kai, serif' }).message); break; }
      case 'fullscreen-input': case 'fullscreen-output': case 'fullscreen-diff': full($('#' + b.dataset.full), b); break;
      case 'close-summary': FH.closeSummary(); $('#text-input').focus({ preventScroll: true }); break;
      case 'load-styles': { const a = FH.analyzeStyles(); known = a.list; if (a.list.length) C.set('config-jp-text-styles', a.jp); paintTags(); $('#styles-msg').textContent = a.list.length ? `找到 ${a.list.length} 個樣式名稱${a.jp.length ? `，已把 ${a.jp.join('、')} 設為日文` : '，沒有看起來像日文的'}。` : a.message + '。'; toast(a.message); break; }
      case 'save-settings': toast(C.save().message); break; case 'clear-settings': $('#dlg-clear').showModal(); break;
      case 'confirm-clear': $('#dlg-clear').close(); toast(C.clear().message); break;
    }
  });

  /* ---------- 設定欄位 ---------- */
  const group = (f, cls = 'seg') => `<div class="${cls}" id="${f.id}" data-field="${f.id}" role="radiogroup" aria-label="${esc(f.label)}">${f.options.map(([v, n, d]) => `<button type="button" role="radio" data-value="${v}" aria-checked="false">${esc(n)}${d ? `<small>${esc(d)}</small>` : ''}</button>`).join('')}</div>`;
  const control = (f) => f.type === 'int' ? `<input type="number" id="${f.id}" min="${f.min}" max="${f.max}" inputmode="numeric">` : f.type === 'lines' ? `<textarea id="${f.id}" rows="4" placeholder="${esc(f.placeholder ?? '')}" spellcheck="false"></textarea>` : f.type === 'select' ? group(f, f.options[0][2] ? 'choices' : 'seg') : `<input type="${f.secret ? 'password' : 'text'}" id="${f.id}" autocomplete="off" spellcheck="false">`;
  const row = (f) => { const h = f.help ? `<small id="h-${f.id}">${esc(f.help)}${/^config-jp-.*strategy$/.test(f.id) ? `。<a href="${esc(FH.links.jpStrategy)}" target="_blank" rel="noopener">日文處理策略的說明</a>` : ''}</small>` : ''; return f.type === 'bool' ? `<div class="f b"><input type="checkbox" id="${f.id}"${f.help ? ` aria-describedby="h-${f.id}"` : ''}><div><label for="${f.id}">${esc(f.label)}</label>${h}</div></div>` : `<div class="f ${f.type}${f.options?.[0][2] ? ' tall' : ''}"><div>${f.type === 'select' ? `<span class="lb">${esc(f.label)}</span>` : `<label for="${f.id}">${esc(f.label)}</label>`}${h}</div>${control(f)}</div>`; };
  $('#pref').innerHTML = ['general', 'cleanup', 'diff'].map((g) => `<section class="pg" aria-labelledby="g-${g}"><h2 id="g-${g}">${esc(C.groups[g])}</h2><div>${C.fields.filter((f) => f.group === g).map(row).join('')}</div></section>`).join('');
  const RF = C.fields.filter((f) => f.group === 'replace');
  $('#rules').innerHTML = RF.map((f) => `<section class="rule" aria-labelledby="r-${f.id}"><div class="head"><h2 id="r-${f.id}">${esc(f.label)}</h2><button type="button" class="ghost" data-wipe="${f.id}" aria-label="清空${esc(f.label)}">清空</button></div><p>${esc(f.help)}</p><div class="lined"><div class="gut" aria-hidden="true"></div><textarea id="${f.id}" wrap="off" placeholder="${esc(f.placeholder)}" aria-labelledby="r-${f.id}" aria-describedby="s-${f.id}" spellcheck="false"></textarea></div><p class="st" id="s-${f.id}"></p></section>`).join('');
  $('#flow').innerHTML = FH.flow.map((s) => { const ed = RF.some((f) => f.id === s.setting) || s.setting === 'modules'; return `<li class="${s.compare ? 'cmp' : ''}"><div>${ed ? `<button type="button" class="link" data-goto="${s.setting}">${esc(s.name)}</button>` : `<b>${esc(s.name)}</b>`}${s.desc ? `<p>${esc(s.desc)}</p>` : ''}${s.compare ? `<p class="cp">差異比較${s.name === '輸入' ? '的對照起點' : '的對照終點'}</p>` : ''}${ed ? `<p class="cnt" data-cnt="${s.setting}"></p>` : ''}</div></li>`; }).join('');
  $('#flow').addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (!b) return; if (b.dataset.goto === 'modules') location.hash = 'tab-convert-module'; else { const t = document.getElementById(b.dataset.goto); t.focus({ preventScroll: true }); t.closest('.rule').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); } });
  const paintRule = (f) => { const t = document.getElementById(f.id), v = t.value, ls = v.split('\n'), prot = f.id === 'config-user-protect-replace', bad = []; const valid = new Map(FH.parseRules(v).map((r) => [r.n, r.ok])); let ok = 0; const g = ls.map((l, i) => { const e = !l.trim(), y = prot || valid.get(i + 1); if (!e) y ? ok++ : bad.push(i + 1); return `<span class="${!e && !y ? 'bad' : ''}">${!e && !y ? '！' : i + 1}</span>`; }).join(''); const gut = t.previousElementSibling; gut.innerHTML = `<div>${g}</div>`; gut.firstChild.style.transform = `translateY(${-t.scrollTop}px)`; $(`[id="s-${f.id}"]`).textContent = !ok && !bad.length ? '還沒有內容' : `${ok} ${prot ? '個字詞' : '條取代'}${bad.length ? `。第 ${bad.slice(0, 6).join('、')} 行沒有「=」或左邊是空的，不會生效` : ''}`; const c = $(`[data-cnt="${f.id}"]`); if (c) c.textContent = ok ? `已設定 ${ok} ${prot ? '個' : '條'}` : '尚未設定'; };
  RF.forEach((f) => { const t = document.getElementById(f.id); t.addEventListener('scroll', () => { const d = t.previousElementSibling.firstChild; if (d) d.style.transform = `translateY(${-t.scrollTop}px)`; }); }); $('#rules').addEventListener('click', (e) => { const w = e.target.closest('[data-wipe]'); if (w) { C.reset(w.dataset.wipe); document.getElementById(w.dataset.wipe).focus(); } });
  document.addEventListener('input', (e) => { const f = C.field(e.target.id); if (!f || f.type === 'bool' || f.type === 'tags') return; const ok = C.set(f.id, e.target.value === '' && f.type === 'int' ? NaN : e.target.value); if (f.type === 'int') e.target.setAttribute('aria-invalid', String(!ok)); });
  document.addEventListener('change', (e) => { const f = C.field(e.target.id); if (f?.type === 'bool') C.set(f.id, e.target.checked); if (f?.type === 'int' && e.target.getAttribute('aria-invalid') === 'true') { toast(`請輸入 ${f.min} 到 ${f.max} 之間的整數`); e.target.value = C.get(f.id); e.target.removeAttribute('aria-invalid'); } });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-field] [data-value]'); if (b) C.set(b.closest('[data-field]').id, b.dataset.value); });
  document.addEventListener('keydown', (e) => { const b = e.target.closest?.('[data-field] [data-value]'); const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!b || !d) return; e.preventDefault(); const l = $$('[data-value]', b.parentElement), n = l[(l.indexOf(b) + d + l.length) % l.length]; n.click(); n.focus(); });
  /* 標籤輸入 */
  $('#style-fields').innerHTML = C.fields.filter((f) => f.group === 'styles').map((f) => f.type === 'bool' ? row(f) : `<div class="tagf"><label for="${f.id}">${esc(f.label)}</label><div class="tags" data-tags="${f.id}"><span class="chips"></span><input id="${f.id}" placeholder="輸入樣式名稱後按 Enter" autocomplete="off" aria-describedby="h-${f.id}"></div><small id="h-${f.id}">${esc(f.help)}</small><div class="sugs" data-sug="${f.id}"></div></div>`).join('');
  const setTags = (id, l) => C.set(id, [...new Set(l.map((x) => x.trim()).filter(Boolean))]);
  const paintTags = () => { styleSum(); $$('[data-tags]').forEach((b) => { const id = b.dataset.tags, v = C.get(id); $('.chips', b).innerHTML = v.map((x) => `<button type="button" data-untag="${esc(x)}" aria-label="移除 ${esc(x)}">${esc(x)}<span aria-hidden="true">×</span></button>`).join(''); $('input', b).placeholder = v.length ? '再加一個' : '輸入樣式名稱後按 Enter'; const rest = known.filter((x) => !v.includes(x)); $(`[data-sug="${id}"]`).innerHTML = rest.length ? `<span>檔案裡的樣式</span>${rest.map((x) => `<button type="button" data-tag="${esc(x)}">${esc(x)}</button>`).join('')}` : ''; }); };
  $('#style-fields').addEventListener('keydown', (e) => { const b = e.target.closest('[data-tags]'); if (!b || e.target.tagName !== 'INPUT' || e.isComposing) return; const id = b.dataset.tags, v = C.get(id), q = e.target.value.trim(); if ((e.key === 'Enter' || e.key === ',') && q) { e.preventDefault(); setTags(id, [...v, ...q.split(',')]); e.target.value = ''; } else if (e.key === 'Backspace' && !e.target.value && v.length) setTags(id, v.slice(0, -1)); });
  $('#style-fields').addEventListener('focusout', (e) => { const b = e.target.closest('[data-tags]'); if (b && e.target.tagName === 'INPUT' && e.target.value.trim()) { setTags(b.dataset.tags, [...C.get(b.dataset.tags), ...e.target.value.split(',')]); e.target.value = ''; } });
  $('#style-fields').addEventListener('click', (e) => { const u = e.target.closest('[data-untag]'), t = e.target.closest('[data-tag]'); if (u) { const b = u.closest('[data-tags]'), id = b.dataset.tags; setTags(id, C.get(id).filter((x) => x !== u.dataset.untag)); $('input', b).focus(); } if (t) { const id = t.closest('[data-sug]').dataset.sug; setTags(id, [...C.get(id), t.dataset.tag]); document.getElementById(id).focus(); } });

  /* ---------- 詞語模組 ---------- */
  let mcat = 'all'; const cats = [...new Set(FH.modules.map((m) => m.cat))];
  $('#mod-cat').innerHTML = [['all', '全部', FH.modules.length], ...cats.map((c) => [c, FH.info.moduleCategories[c], FH.modules.filter((m) => m.cat === c).length])].map(([k, n, c]) => `<button type="button" data-cat="${k}" aria-pressed="${k === 'all'}">${esc(n)} <span>${c}</span></button>`).join('');
  $('#mods').innerHTML = `<table><thead><tr><th scope="col">模組</th><th scope="col">說明</th><th scope="col">分類</th><th scope="col">狀態</th></tr></thead><tbody>${FH.modules.map((m) => `<tr data-module="${m.id}"><th scope="row"><span class="mn">${esc(m.name)}</span><span class="api">${m.id}</span></th><td class="md">${esc(m.desc)}${m.isManual ? '<small>必須手動啟用</small>' : ''}<small class="used" hidden>這次轉換有用到</small></td><td class="mc">${esc(m.catName)}</td><td class="ms"><div class="seg" role="group" aria-label="${esc(m.name)}的狀態">${FH.moduleOptions(m.id).map(([v, n]) => `<button type="button" data-state="${v}" aria-pressed="false">${n}</button>`).join('')}</div></td></tr>`).join('')}</tbody></table><p class="hint" id="mod-none" hidden>沒有符合的模組。換個關鍵字，或改看全部分類。</p>`;
  const trs = $$('#mods tbody tr');
  const listMods = () => { const q = $('#mod-q').value.trim().toLowerCase(), by = $('#mod-sort').value, M = new Map(FH.modules.map((m, i) => [m.id, { ...m, i }])), key = { cat: (m) => cats.indexOf(m.cat), name: () => 0, api: (m) => m.i, state: (m) => ['1', '-1', '0'].indexOf(C.module(m.id)) }[by]; trs.sort((a, b) => { const x = M.get(a.dataset.module), y = M.get(b.dataset.module); return key(x) - key(y) || (by === 'name' ? x.name.localeCompare(y.name, 'zh-Hant-TW') : x.i - y.i); }); const f = document.activeElement; $('#mods tbody').append(...trs); if (f?.closest('#mods')) f.focus({ preventScroll: true }); let n = 0; trs.forEach((t) => { const m = M.get(t.dataset.module), ok = (mcat === 'all' || m.cat === mcat) && (!q || (m.name + m.desc + m.id).toLowerCase().includes(q)); t.hidden = !ok; if (ok) n++; }); $('#mod-none').hidden = n > 0; const st = (v) => FH.modules.filter((m) => C.module(m.id) === v).length, ch = FH.modules.filter((m) => !C.moduleIsDefault(m.id)).length; $('#mod-count').textContent = `列出 ${n} 個模組。目前自動 ${st('-1')} 個、啟用 ${st('1')} 個、停用 ${st('0')} 個${ch ? `，其中 ${ch} 個和預設不同` : ''}。`; };
  const paintMods = () => { trs.forEach((t) => { const v = C.module(t.dataset.module); $$('[data-state]', t).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.state === v))); t.classList.toggle('changed', !C.moduleIsDefault(t.dataset.module)); }); const ch = FH.modules.filter((m) => !C.moduleIsDefault(m.id)).length; $('#mod-reset').disabled = !ch; const c = $('[data-cnt="modules"]'); if (c) c.textContent = ch ? `${ch} 個模組改過` : '模組都是預設值'; if ($('#mod-sort').value !== 'state') listMods(); else { const l = $('#mod-count'); l.textContent = l.textContent; } };
  const paintUsed = () => trs.forEach((t) => { $('.used', t).hidden = !S.result?.usedModules.includes(t.dataset.module); });
  $('#mods').addEventListener('click', (e) => { const b = e.target.closest('[data-state]'); if (b) C.setModule(b.closest('[data-module]').dataset.module, b.dataset.state); });
  $('#mod-cat').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; mcat = b.dataset.cat; $$('#mod-cat button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); listMods(); }); $('#mod-q').addEventListener('input', listMods); $('#mod-sort').addEventListener('change', listMods); $('#mod-reset').onclick = () => { C.resetModules(); toast('模組都恢復成預設值'); };

  /* ---------- 設定 → 畫面 ---------- */
  const sync = (only) => C.fields.forEach((f) => { if (only && only !== '*' && only !== f.id) return; const el = document.getElementById(f.id), v = C.get(f.id); if (!el || f.type === 'tags') return; if (f.type === 'bool') el.checked = v; else if (f.type === 'select') $$('[data-value]', el).forEach((b) => { const on = b.dataset.value === v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); else if (el.value !== String(v) && !(f.type === 'int' && document.activeElement === el)) el.value = v; if (f.group === 'replace') paintRule(f); });
  FH.on('settings', ({ id }) => { sync(id); paintTags(); if (id === 'modules' || id === '*') paintMods(); dirty(); root.classList.toggle('no-sticky', C.get('config-no-sticky-page-header')); if (id === 'config-no-sticky-page-header' || id === '*') root.style.setProperty('--top', (C.get('config-no-sticky-page-header') ? 0 : headH()) + 'px'); if (S.result) { paintMeta(); $('#curl').textContent = FH.curl(); if (/diff|tedious|^\*$/.test(id)) paintDiff(); } });

  sync(); paintTags(); paintMods(); listMods(); root.classList.toggle('no-sticky', C.get('config-no-sticky-page-header')); paintInput(); go(); render();
  document.fonts?.ready.then(() => drawMini());
  FH.on('boot', () => { paintInput(); paintStyles(); render(S.result ? 'convert' : undefined); });
  FH.boot();
})();
