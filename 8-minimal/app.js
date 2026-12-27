(() => {
  'use strict';
  const FH = window.FH, { esc, settings: S, state: st } = FH, root = document.documentElement, KEY = 'fh-8-minimal-theme';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], U = Array.from, len = (t) => U(t).length;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)');
  const nf = (n) => n.toLocaleString('zh-TW'), ext = (n, u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`;
  const hero = $('#hero'), sheet = $('#sheet'), scr = $('#scr'), tin = $('#text-input'), tout = $('#text-output'), min = $('#m-in'), mout = $('#m-out'), pop = $('#pop');
  const ui = { view: 'in', demo: false, full: false, hint: null, kind: 'word', open: null, allWords: false, form: 0, allForms: false, allRead: false, allDiff: false, last: '', kept: [], quiet: false, boot: false, mCat: '', mQ: '', mSort: 'cat' };
  /* 重畫一塊時，把鍵盤焦點留在同一個控制項上 */
  const paint = (el, html) => { const a = document.activeElement, k = el.contains(a) ? a.dataset.k : null; el.innerHTML = html; if (k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); };
  const cname = (id) => FH.info.converters[id]?.name ?? id, place = { China: '中國', Hongkong: '香港', Taiwan: '台灣' };

  /* ---------- 提示：首屏看得到就寫在模式下方那一行，否則用左下角的浮動提示 ---------- */
  let hush = 0; const say = $('#say'), toast = $('#toast');
  const quiet = () => { clearTimeout(hush); say.textContent = ''; toast.textContent = ''; const d = $('#dlg-say'); if (d) d.textContent = ''; hero.classList.remove('told'); };
  const tell = (msg, ms = 5000) => { quiet(); if (!msg) return; const dlg = $('#dlg-say'), r = $('.under').getBoundingClientRect(), inline = !ui.full && r.height && r.top > $('#nav').offsetHeight && r.top < innerHeight - 40; const box = $('#styles').open && dlg ? dlg : inline ? say : toast; if (box === say) hero.classList.add('told'); box.textContent = msg; hush = setTimeout(quiet, ms); };

  /* ---------- 文字的樣子：時間碼與檔頭退後，對白在前 ---------- */
  const fmtOf = () => st.result ? st.result.textFormat : FH.detectFormat(st.input);
  const lead = (t, f) => { if (f === 'Srt' || f === 'WebVTT') return /^\d+$|-->|^WEBVTT/.test(t) || /Processed by 繁化姬/.test(t) ? t.length : 0; if (f === 'Ass') { const m = /^(?:Dialogue|Comment):(?:[^,]*,){9}(?:\{[^}]*\})*/.exec(t); return m ? m[0].length : t.length; } if (f === 'Lrc') return /^(\[[^\]]*\])*/.exec(t)[0].length; return /Processed by 繁化姬/.test(t) ? t.length : 0; };
  const body = (t, f = fmtOf()) => t.slice(lead(t, f)).replace(/^﹣/, '') || t;
  const dim = (t, at, m) => { const c = Math.max(0, Math.min(t.length, m - at)); return (c ? `<i>${esc(t.slice(0, c))}</i>` : '') + esc(t.slice(c)); };
  /* 稿面用字：han.woff2 以外的常用字分段放在 more-*.woff2，出現才下載；連常用字都不是的，只有那一行改用系統字 */
  const MORE = window.FH_MORE, known = new Set(JSON.stringify(window.FH_DATA) + MORE.join('') + '，。、；：？！（）「」『』“”…—–·×％\n\r\t'); for (let i = 32; i < 127; i++) known.add(String.fromCharCode(i));
  { const el = document.createElement('style'); el.textContent = MORE.map((t, i) => `@font-face{font-family:"FH More";src:url(fonts/more-${i}.woff2) format("woff2");font-weight:400;font-display:fallback;unicode-range:${U(t).map((c) => 'U+' + c.codePointAt(0).toString(16)).join()}}`).join(''); document.head.append(el); }
  const covered = (t) => { for (const c of t) if (!known.has(c)) return false; return true; }, sys = (t) => covered(t) ? '' : ' class="sys"', face = (el, t) => el.classList.toggle('sys', !covered(t));

  /* ---------- 手動修改：只標出真正改到的那一段，其餘改動照舊 ---------- */
  let base = new Map(), snap = null, mid = 2e6;
  const E = (t) => ({ eq: true, old: t, base: t, new: t }), hand = (o, b, n) => ({ eq: false, old: o, base: b, new: n, kind: 'word', manual: true, id: mid++ });
  const span = (a, b) => { let p = 0, q = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++; while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++; return [p, q]; };
  function patch(segs, text) {
    const ph = FH.isPhonetic(st.result.converter), a = U(segs.map((s) => s.new).join('')), b = U(text), [p, q] = span(a, b), z = a.length - q, out = []; let at = 0, m = null, done = false, tail = null;
    const flush = () => { if (done) return; done = true; m ??= { old: '', base: '', pre: '', post: '' }; const now = m.pre + b.slice(p, b.length - q).join('') + m.post; if (m.old !== now || m.lost) out.push(hand(m.old, m.base, now)); else if (now) out.push({ ...E(now), base: m.base }); if (tail) out.push(tail); };
    for (const s of segs) {
      const n = U(s.new), i = at, j = at + n.length; at = j; const hit = s.manual ? j >= p && i <= z : j > p && i < z;
      if (!hit) { if (i >= z) flush(); out.push(s); continue; }
      m ??= { old: '', base: '', pre: '', post: '' }; const head = n.slice(0, Math.max(0, p - i)).join(''), rest = n.slice(Math.max(0, z - i)).join('');
      if (s.eq) { if (head) out.push(E(head)); tail = rest ? E(rest) : null; const cut = n.slice(Math.max(0, p - i), Math.max(0, z - i)).join(''); m.old += cut; m.base += cut; }
      else if (ph && !s.manual) { /* 整行都是音標：拆成前後兩段，原文跟著第一段走 */ const src = { old: s.old, base: s.base }, no = { old: '', base: '' }; if (z > Math.max(p, i)) m.lost = true; if (head) out.push({ ...s, new: head }); tail = rest ? { ...s, ...(head ? no : src), new: rest } : null; if (!head && !rest) { m.old += s.old; m.base += s.base; } }
      else { m.old += s.old; m.base += s.base; m.pre += head; m.post += rest; }
    }
    flush(); return out;
  }
  const edit = (l, segs, t) => {
    const f = l.oldNo == null ? null : base.get(l.oldNo); l.new = t; l.edited = true; l.type = l.old == null ? 'ins' : l.old === t ? 'eq' : 'rep';
    if (f && f.new === t && source(segs) === l.old) { l.segs = structuredClone(f.segs); l.edited = false; return; }
    l.segs = patch(segs, t).map((s) => { const o = s.manual && f?.segs.find((x) => !x.eq && x.old === s.old && x.new === s.new); return o ? structuredClone(o) : s; });
  };
  const newLine = (t) => ({ oldNo: null, newNo: null, old: null, new: t, segs: t ? [hand('', '', t)] : [E('')], type: 'ins', edited: true });
  const source = (segs) => segs.map((s) => s.old).join('');
  const gone = (l) => Object.assign(l, { new: null, segs: [{ ...hand(source(l.segs), l.segs.map((s) => s.base).join(''), ''), line: true }], type: 'del', edited: true });
  const remember = () => { base = new Map(st.result.lines.filter((l) => l.oldNo).map((l) => [l.oldNo, structuredClone({ segs: l.segs, new: l.new })])); };
  /* 行號重編，並記下目前的樣子，下次修改時拿來比對 */
  const settle = (how) => { const r = st.result; if (!r) { snap = null; return; }
    if (how === 'edit' && snap?.r === r) for (const x of snap.rows) if (x.l.new !== x.text && x.text != null && x.l.new != null) edit(x.l, x.segs, x.l.new);
    let n = 0; for (const l of r.lines) { const s = l.segs[0]; if (s?.line) { if (s.reverted) { l.new = s.old; l.type = 'eq'; } else { l.new = null; l.type = 'del'; } } if (l.old == null) l.type = 'ins'; l.newNo = l.new == null ? null : ++n; }
    snap = { r, rows: r.lines.map((l) => ({ l, segs: l.segs, text: l.new })) }; };
  const alike = (x, y) => { const [p, q] = span(x, y); return p + q; };
  function rewrite(t) {
    const r = st.result; if (!r) return; const L = r.lines, N = t.replace(/\r\n?/g, '\n').split('\n'), vis = L.filter((l) => l.new != null), [p, q] = span(vis.map((l) => l.new), N), was = vis.slice(p, vis.length - q), now = N.slice(p, N.length - q);
    const best = (list, get, y) => list.reduce((b, x, i) => alike(get(x), y) > alike(get(list[b]), y) ? i : b, 0); const pair = new Map();
    if (was.length === now.length) was.forEach((l, i) => pair.set(i, l)); else if (was.length === 1 && now.length) pair.set(best(now, (x) => x, was[0].new), was[0]); else if (now.length === 1 && was.length) pair.set(0, was[best(was, (l) => l.new, now[0])]); else was.slice(0, now.length).forEach((l, i) => pair.set(i, l));
    /* 只是斷行或併行：標示跟著字走 */
    const two = was.length === 1 && now.length === 2 && now.join('') === was[0].new, one = was.length === 2 && now.length === 1 && was[0].new + was[1].new === now[0] && was.some((l) => l.oldNo == null);
    if (two) { const l = was[0], [a, b] = halve(l.segs, len(now[0])), k = l.oldNo == null || now[0] ? 0 : 1, n = { ...newLine(now[1 - k]), segs: k ? a : b }; if (source(n.segs)) Object.assign(n, { old: '', type: 'rep' }); Object.assign(l, { new: now[k], segs: k ? b : a, edited: true, type: l.old == null ? 'ins' : 'rep' }); L.splice(L.indexOf(l) + (k ? 0 : 1), 0, n); }
    else if (one) { const [a, b] = was, l = a.oldNo == null ? b : a, segs = [...a.segs, ...b.segs].filter((s) => s.old || s.new); L.splice(L.indexOf(l === a ? b : a), 1); Object.assign(l, { new: now[0], segs, type: l.old === now[0] ? 'eq' : l.old == null ? 'ins' : 'rep' }); const f = base.get(l.oldNo); if (f?.new === l.new && source(segs) === l.old) { l.segs = structuredClone(f.segs); l.edited = false; } }
    if (two || one) return save(r);
    const used = new Set(pair.values()), at = p ? L.indexOf(vis[p - 1]) + 1 : 0, end = vis.length - q < vis.length ? L.indexOf(vis[vis.length - q]) : L.length, old = L.slice(at, end), out = []; let k = 0;
    const flush = (l) => { for (; k < old.length && old[k] !== l; k++) { const x = old[k]; if (used.has(x)) continue; if (x.new == null) out.push(x); else if (source(x.segs)) out.push(gone(x)); } if (l) k++; };
    now.forEach((y, i) => { const l = pair.get(i); if (l) { flush(l); if (l.new !== y) edit(l, l.segs, y); out.push(l); } else { const back = old.findIndex((x, j) => j >= k && x.new == null && x.old != null && base.get(x.oldNo)?.new === y); if (back >= 0) { const x = old[back]; flush(x); edit(x, x.segs, y); out.push(x); } else out.push(newLine(y)); } });
    flush(null); L.splice(at, end - at, ...out); save(r);
  }
  /* 重新整理也不能弄丟：把改過的結果連同標示存起來 */
  const BOX = 'fh-8-minimal-kept', auto = () => S.get('config-auto-save-result-if-edited'); let st0 = 0;
  const stow = () => { clearTimeout(st0); st0 = 0; if (!ui.boot) return; const list = auto() ? [...(touched() ? [shot()] : []), ...ui.kept.filter((s) => s.lines)] : []; try { if (list.length) localStorage.setItem(BOX, JSON.stringify(list)); else localStorage.removeItem(BOX); } catch { /* 存不下就只留純文字那一份 */ } }, stowSoon = () => { clearTimeout(st0); st0 = setTimeout(stow, 400); };
  addEventListener('pagehide', () => { if (st0) stow(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && st0) stow(); });
  const textOf = (lines) => lines.filter((l) => l.new != null).map((l) => l.new).join('\n');
  function recall() {
    let list = []; try { list = JSON.parse(localStorage.getItem(BOX)) ?? []; } catch { /* 略 */ } const r = st.result, text = FH.savedResult(); if (!Array.isArray(list)) list = [];
    list = list.filter((s) => s?.lines && FH.info.converters[s.converter]); for (const s of list) for (const l of s.lines) for (const x of l.segs) if (x.id >= mid) mid = x.id + 1;
    /* 只有純文字（別的樣式存的）時，確定是同一篇才接回結果 */
    if (r && text && text !== r.text && !list.some((s) => textOf(s.lines) === text)) { const A = r.text.split('\n').filter((x) => x.trim()), B = new Set(text.split('\n')), n = Math.max(len(r.text), len(text)); if (A.filter((x) => B.has(x)).length >= A.length / 2 || (n < 5e4 && alike(U(r.text), U(text)) >= n / 2)) list.unshift({ ...shot(), text }); }
    ui.kept = list.filter((s) => !(r && s.converter === r.converter && (s.before ?? s.input) === st.input && (s.text ?? textOf(s.lines)) === r.text)).slice(0, 3).map((s) => ({ ...s, past: true })); warn();
  }
  /* 把整份文字套回結果：一段一段比，沒動到的行保留原本的標示 */
  function graft(t) {
    const N = t.split('\n'); let V = st.result.lines.filter((l) => l.new != null).map((l) => l.new); if (V.length * N.length > 4e6) return rewrite(t);
    const n = V.length, m = N.length, T = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = V[i] === N[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const hunks = []; for (let i = 0, j = 0; i < n || j < m;) { if (i < n && j < m && V[i] === N[j]) { i++; j++; continue; } const a = i, b = j; while ((i < n || j < m) && !(i < n && j < m && V[i] === N[j])) if (j >= m || (i < n && T[i + 1][j] >= T[i][j + 1])) i++; else j++; hunks.push([a, i, N.slice(b, j)]); }
    for (const [x, y, put] of hunks.reverse()) { V = [...V.slice(0, x), ...put, ...V.slice(y)]; rewrite(V.join('\n')); }
  }
  const save = (r) => { if (!ui.quiet) keepCopy(r); onResult({ how: 'typed' }); }, keepCopy = (r) => { if (S.get('config-auto-save-result-if-edited')) try { localStorage.setItem('fh-demo:saved-result-text', JSON.stringify(r.text)); } catch { /* 無法使用本機儲存 */ } };
  const halve = (segs, n) => { const a = [], b = []; let at = 0; for (const s of segs) { const c = U(s.new), k = n - at; at += c.length; if (k >= c.length && (c.length || k > 0)) a.push(s); else if (k <= 0) b.push(s); else { const x = c.slice(0, k).join(''), y = c.slice(k).join(''); const ph = !s.manual && FH.isPhonetic(st.result.converter); a.push(s.eq ? E(x) : ph ? { ...s, new: x } : hand(s.old, s.base, x)); b.push(s.eq ? E(y) : ph ? { ...s, old: '', base: '', new: y } : hand('', '', y)); } } return [a, b]; };
  /* 目前仍有效的改動；已還原的另外計 */
  const tally = () => { const t = { word: 0, char: 0, hand: 0, back: 0, lines: 0, any: 0 }; for (const l of st.result?.lines ?? []) { if (l.promo) continue; let on = 0; for (const s of l.segs) if (!s.eq) { t.any++; if (s.reverted) t.back++; else { on = 1; t[s.manual ? 'hand' : s.kind]++; } } t.lines += on; } t.all = t.word + t.char + t.hand; return t; };
  const touched = () => !!st.result?.lines.some((l) => l.edited || l.segs.some((s) => s.manual || s.reverted));
  const groups = () => { const m = new Map(); st.result.lines.forEach((l, li) => { if (l.promo) return; l.segs.forEach((s) => { if (s.eq) return; const to = s.reverted ? s.kept : s.new, kind = s.manual ? 'hand' : s.kind, k = [kind, s.old, to].join('\t'), g = m.get(k) ?? { k, kind, old: s.old, to, hits: [], back: 0 }; g.hits.push({ li, id: s.id }); if (s.reverted) g.back++; m.set(k, g); }); }); return [...m.values()].sort((a, b) => b.hits.length - a.hits.length); };

  /* ---------- 稿面 ---------- */
  const big = () => len(st.input) <= 60 && st.input.split('\n').length <= 2, SUB = /^(Srt|WebVTT|Ass|Lrc|Po)$/;
  /* 大字的斷行：收窄行寬，讓斷點落在標點或詞與詞之間，最後一行不留孤字。鏡像與輸入框同寬，游標不會錯位 */
  const gauge = $('#gauge'), seg = 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null, STOP = /[，。、；：？！…,.;:?!]/, fits = new Map();
  const bounds = (t) => { const b = new Set(); if (seg) for (const x of seg.segment(t)) b.add(x.index); return b; };
  function fit(t, like) {
    const max = sheet.clientWidth, em = parseFloat(getComputedStyle(gauge).fontSize), k = [max, em, like, t].join('|'); if (fits.has(k)) return fits.get(k); let best = { w: '', n: 1 }, low = 1e9, least = 0;
    const paras = t.replace(/\r\n?/g, '\n').split('\n').filter(Boolean).map((x) => ({ x, cut: bounds(x) })); gauge.innerHTML = paras.map(({ x }) => `<div>${esc(x)}</div>`).join(''); const nodes = [...gauge.children].map((d) => d.firstChild), r = document.createRange();
    for (let w = max; w >= em * 5; w -= em / 2) {
      gauge.style.width = `${w}px`; let cost = 0, total = 0;
      paras.forEach(({ x, cut }, i) => { const heads = [0]; let top = null; for (let j = 0; j < x.length; j++) { r.setStart(nodes[i], j); r.setEnd(nodes[i], j + 1); const y = r.getClientRects()[0]?.top; if (y == null) continue; if (top != null && y > top + em / 2) heads.push(j); top = y; } const sizes = heads.map((h, j) => (heads[j + 1] ?? x.length) - h); total += heads.length; if (heads.length > 1) { if (sizes.at(-1) < 4) cost += 100; for (const h of heads.slice(1)) cost += STOP.test(x[h - 1]) ? 0 : seg && !cut.has(h) ? 40 : 14; cost += Math.max(...sizes) - Math.min(...sizes); } });
      least ||= total; if (total > least + 1) break; cost += (total - least) * 18 - (`${w}px` === like || (w === max && like === '') ? 3 : 0); if (cost < low) { low = cost; best = { w: w === max ? '' : `${w}px`, n: total }; } if (total === paras.length) break;
    }
    if (fits.size > 200) fits.clear(); fits.set(k, best); return best;
  }
  /* 放不下就縮一級字；原文與結果用同一級 */
  const fitAll = () => { const on = sheet.classList.contains('big'), sets = [$('#s-in').style, $('#s-out').style]; let a = { w: '' }, b = a; if (on) for (const f of ['', '2.75rem', '2.25rem', '1.75rem']) { sheet.style.setProperty('--big', f || null); a = fit(st.input); b = ui.shown ? fit(ui.shown, a.w) : a; const g = getComputedStyle(gauge); if (Math.max(a.n, b.n) * parseFloat(g.lineHeight) <= scr.clientHeight - 8) break; } sets[0].width = a.w; sets[1].width = b.w; };
  /* 記住畫面最上方那一行，重畫後放回原處 */
  const topLine = () => { const box = scr.getBoundingClientRect().top; for (const d of $$('.stack:not([hidden]) .mir > div', scr)) { const r = d.getBoundingClientRect(); if (r.bottom > box + 8 && d.dataset.o) return { o: d.dataset.o, y: r.top - box }; } return null; };
  const holdTop = (h) => { if (!h) return; const d = $(`.stack:not([hidden]) .mir > div[data-o="${h.o}"]`, scr); if (d) scr.scrollTop += d.getBoundingClientRect().top - scr.getBoundingClientRect().top - h.y; };
  const paintIn = () => { const f = FH.detectFormat(st.input), huge = st.input.length > 2e5; sheet.classList.toggle('huge', huge); min.innerHTML = huge ? '' : st.input.replace(/\r\n?/g, '\n').split('\n').map((t, i) => `<div data-o="${i + 1}"${sys(t)}>${t ? dim(t, 0, lead(t, f)) : '<br>'}</div>`).join(''); face($('#s-in'), huge ? st.input : ''); };
  const klass = (s) => s.reverted ? 'x' : s.manual ? 'h' : s.kind === 'word' ? 'w' : 'c';
  const cut = (segs) => { let a = 0; return segs.map((s) => { const n = len(s.old), v = { s, a, b: a + n }; a += n; return v; }); };
  /* 前後兩次畫面在同一段原文上的寫法；不同的才需要換字 */
  function chunks(prev, next) {
    const P = cut(prev), N = cut(next), L = N.at(-1)?.b ?? 0; if (!L || (P.at(-1)?.b ?? 0) !== L) return null;
    const hard = [...P, ...N].filter((x) => !x.s.eq && x.b > x.a), cuts = [...new Set([0, L, ...hard.flatMap((x) => [x.a, x.b])])].filter((c) => !hard.some((x) => x.a < c && c < x.b)).sort((x, y) => x - y);
    const take = (A, x, y) => A.filter((v) => v.a === v.b ? v.a >= x && (v.a < y || (y === L && v.a === L)) : v.a < y && v.b > x).map((v) => v.s.eq ? { s: v.s, t: U(v.s.new).slice(Math.max(0, x - v.a), y - v.a).join('') } : { s: v.s, t: v.s.new });
    return cuts.slice(0, -1).map((x, i) => ({ was: take(P, x, cuts[i + 1]), now: take(N, x, cuts[i + 1]) }));
  }
  /* 逐字對齊前後兩版：一樣的字不動；同寬的字記下 was，在同一格交叉淡化；寬度不同的詞標 j，淡到一半就換上 */
  const FULL = /^[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFF60\u{20000}-\u{3FFFF}]$/u, cells = (parts) => parts.flatMap((v) => U(v.t).map((c) => ({ c, s: v.s.eq ? null : v.s, k: v.s.eq ? '' : klass(v.s) })));
  function align(prev, next) {
    const all = (l) => l.map((s) => ({ s, t: s.new })), was = [], now = [];
    for (const c of chunks(prev, next) ?? [{ was: all(prev), now: all(next) }]) {
      const a = cells(c.was), b = cells(c.now), swap = (x, y) => { if (x.c !== y.c || x.k !== y.k) y.was = x; };
      if (a.length === b.length && a.every((x, i) => x.c === b[i].c || (FULL.test(x.c) && FULL.test(b[i].c)))) b.forEach((y, i) => swap(a[i], y));
      else { const [p, q] = span(a.map((x) => x.c), b.map((x) => x.c)); b.forEach((y, i) => { if (i < p) swap(a[i], y); else if (i >= b.length - q) swap(a[a.length - b.length + i], y); else y.j = true; }); a.forEach((x, i) => { x.j = i >= p && i < a.length - q; }); }
      was.push(...a); now.push(...b);
    }
    return { was, now };
  }
  const inked = (cs, m) => { let h = '', at = 0; for (let i = 0; i < cs.length;) { const x = cs[i], tag = (y, t, more) => `<span class="${y.s ? 'm ' : ''}${y.k}${more}"${y.s ? ` data-id="${y.s.id}"` : ''}>${esc(t)}</span>`; if (x.was) { h += `${tag(x, x.c, ' new')}<span class="was ${x.was.k}">${esc(x.was.c)}</span>`; at += x.c.length; i++; continue; } let t = ''; while (i < cs.length && !cs[i].was && cs[i].s === x.s && !!cs[i].j === !!x.j) t += cs[i++].c; h += x.s || x.j ? tag(x, t, x.j ? ' j' : '') : dim(t, at, m); at += t.length; } return h; };
  /* plan：畫面上看得到、需要換字的行；beat：out 是換掉前的樣子，in 是換上後的樣子，沒有就是定稿 */
  function paintOut(plan, beat = '') {
    const r = st.result, ph = FH.isPhonetic(r.converter), f = r.textFormat, shown = []; mout.dataset.beat = beat; mout.classList.toggle('phon', ph);
    mout.innerHTML = r.lines.map((l, li) => { if (l.new == null || (beat === 'out' && l.old == null)) return ''; const p = plan?.get(l), segs = beat === 'out' ? ui.prev.get(l.oldNo) ?? [E(l.old)] : l.segs, t = segs.map((s) => s.new).join(''), m = l.promo ? 1e9 : lead(t, f); let at = 0; shown.push(t);
      const html = p ? inked(beat === 'out' ? p.was : p.now, m) : segs.map((s) => { const x = s.new, i = at; at += x.length; return !x ? '' : s.eq || l.promo || (ph && !s.manual) ? dim(x, i, m) : `<span class="m ${klass(s)}" data-id="${s.id}">${esc(x)}</span>`; }).join('');
      return `<div data-li="${li}"${l.oldNo ? ` data-o="${l.oldNo}"` : ''}${sys(t)}>${html || '<br>'}</div>`; }).join('');
    ui.shown = shown.join('\n'); if (tout.value !== r.text) tout.value = r.text;
  }
  let beat = 0; const finish = () => { clearTimeout(beat); if (mout.dataset.beat && st.result) paintOut(); };
  const inView = () => { const b = scr.getBoundingClientRect(), on = new Set(); for (const d of $$('.stack:not([hidden]) .mir > div', scr)) { const q = d.getBoundingClientRect(); if (q.bottom > b.top - 200 && q.top < b.bottom + 200) on.add(d.dataset.o); } return on; };
  /* 改到的字都在畫面外時，捲到第一處；停在完整的一行上，字幕檔頭不帶進來 */
  const reveal = () => { const b = scr.getBoundingClientRect(), ms = $$('.m', mout), y = (x) => x.getBoundingClientRect(); if (!ms.length || ms.some((m) => y(m).top >= b.top && y(m).bottom <= b.bottom)) return; let d = ms[0].closest('.mir > div'); const top = y(d).top; for (let p = d.previousElementSibling; p && top - y(p).top < b.height * .22; p = p.previousElementSibling) { if (st.result.textFormat === 'Ass' && lead(p.textContent, 'Ass') === p.textContent.length) break; d = p; } scr.scrollTop += y(d).top - b.top; hem(); edge(); };
  const wide = matchMedia('(min-width: 1000px)');
  const setView = (v, keep = topLine()) => { ui.view = v; pop.hidden = true; const two = ui.full && st.result && wide.matches; $('#s-in').style.marginTop = ''; $('#s-in').hidden = !two && v !== 'in'; $('#s-out').hidden = !st.result || (!two && v !== 'out'); if (two) { const [a, b] = [min, mout].map((m) => $('[data-o="1"]', m)?.getBoundingClientRect().top ?? 0); if (b > a) $('#s-in').style.marginTop = `${b - a}px`; } holdTop(keep); edge(); frame(); };
  const edge = () => { const all = scr.scrollHeight, see = scr.clientHeight, rest = all - see - scr.scrollTop; sheet.classList.toggle('above', scr.scrollTop > 4); sheet.classList.toggle('below', rest > 4); sheet.style.setProperty('--rest', `${Math.max(0, rest)}px`); const k = all - see > 4 ? see / all : 0, t = Math.max(k, .08); $('#thumb').style.cssText = k ? `height:${t * 100}%;top:${scr.scrollTop / (all - see) * (1 - t) * 100}%` : 'display:none'; };
  /* 底緣若落在空行，就把稿面收短一點，讓淡出的是有字的行，看得出下面還有 */
  function hem() {
    const now = sheet.style.getPropertyValue('--hem'), y0 = scr.scrollTop, put = (v) => { sheet.style.setProperty('--hem', v); scr.scrollTop = y0; }; sheet.style.removeProperty('--hem'); const more = scr.scrollHeight - scr.clientHeight;
    if (sheet.matches('.big, .empty, .huge') || more <= 4) return; if (now && (typing || more - y0 <= 4)) return put(now); if (typing || more - y0 <= 4) return;
    const end = scr.getBoundingClientRect().bottom; let least = 1e9, below = false;
    for (const m of $$('.stack:not([hidden]) .mir', scr)) { const lh = parseFloat(getComputedStyle(m).lineHeight); for (const d of m.children) { if (!d.textContent.trim()) continue; const q = d.getBoundingClientRect(); if (q.top > end) { below = true; break; } if (q.bottom < end - lh * 4) continue; for (let y = q.top; y < q.bottom - 4; y += lh) { const v = (end - y) / lh; if (v < .3) below = true; else least = Math.min(least, v <= 1.3 ? 0 : (v - .9) * lh); } } }
    if (below && least > 0 && least < 1e9) put(`${Math.min(least, scr.clientHeight * .25)}px`);
  }
  /* 打字、貼上時，游標那一行要在淡出範圍之外；在最後一行就直接捲到底 */
  let typing = false;
  function follow() {
    const t = document.activeElement; if ((t !== tin && t !== tout) || sheet.classList.contains('huge') || scr.scrollHeight - scr.clientHeight <= 4) return;
    const at = t.selectionDirection === 'backward' ? t.selectionStart : t.selectionEnd, pre = t.value.slice(0, at), n = pre.split('\n').length - 1, d = (t === tin ? min : mout).children[n]; if (!d) return;
    let left = at - pre.lastIndexOf('\n') - 1, r = null; const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT, (x) => x.parentElement.classList.contains('was') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT); for (let x; (x = w.nextNode());) { if (left <= x.length) { const g = document.createRange(), i = Math.max(0, left - 1); g.setStart(x, i); g.setEnd(x, Math.min(x.length, i + 1)); r = [...g.getClientRects()].at(-1); break; } left -= x.length; }
    r ??= d.getBoundingClientRect(); const b = scr.getBoundingClientRect(), rem = parseFloat(getComputedStyle(root).fontSize), { top, bottom: foot } = (t === tin ? min : mout).getBoundingClientRect();
    if (foot - r.bottom < r.height * .8) scr.scrollTop = scr.scrollHeight; else if (r.bottom > b.bottom - 4 * rem) scr.scrollTop += r.bottom - b.bottom + 4 * rem; else if (r.top - top < r.height * .8) scr.scrollTop = 0; else if (r.top < b.top + rem) scr.scrollTop -= b.top + rem - r.top; edge();
  }
  const track = () => { typing = true; follow(); requestAnimationFrame(follow); };
  for (const t of [tin, tout]) { t.addEventListener('keydown', (e) => { if (/^(Arrow|Home|End|Page)/.test(e.key)) requestAnimationFrame(() => requestAnimationFrame(() => { typing = true; follow(); })); }); t.addEventListener('blur', () => { typing = false; }); }
  for (const e of ['wheel', 'touchmove', 'pointerdown']) scr.addEventListener(e, () => { typing = false; }, { passive: true });
  scr.addEventListener('scroll', edge, { passive: true }); new ResizeObserver(() => { hem(); if (typing) follow(); edge(); }).observe(sheet);
  /* 首屏上會隨狀態改變的零件 */
  function frame() {
    const r = st.result, has = !!st.input, ass = FH.detectFormat(st.input) === 'Ass';
    hero.dataset.state = r ? 'done' : ui.demo ? 'demo' : has ? 'typed' : 'empty'; hero.dataset.view = ui.view; sheet.classList.toggle('empty', !has); sheet.classList.toggle('big', has && big()); sheet.classList.toggle('phon', !!r && FH.isPhonetic(r.converter)); sheet.classList.toggle('sub', SUB.test(fmtOf())); sheet.classList.toggle('ass', fmtOf() === 'Ass');
    $('#views').hidden = !r; $$('#views button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === ui.view))); $('#styles-btn').hidden = $('#styles-m').hidden = !ass;
    $$('#quiet [data-for]').forEach((b) => { b.hidden = b.dataset.for !== ui.view; });
    $$('#modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.converter === st.converter && (!!r || st.busy || ui.demo)))); $('#modes').classList.toggle('chosen', !!r || st.busy || ui.demo); $('#why').textContent = ui.demo ? '示範版只內建範例文字的轉換結果，這段文字沒有送出。' : '';
    const s = FH.sampleOf(); $$('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', String(s?.id === b.dataset.sample)));
    describe(); legend(); warn(); fitAll(); hem(); edge();
  }
  const first = (t) => /^[^。]*。/.exec(t)?.[0] ?? t;
  const describe = () => { const id = ui.hint ?? (st.result || st.busy ? st.converter : null), c = FH.info.converters[id]; $('#desc').textContent = c ? first(c.desc) : st.input && !ui.demo ? '選一種模式，文字會在原處改好。' : ''; };
  /* 圖例也是目錄：按了就到那一段 */
  const legend = () => { const r = st.result, el = $('#legend'); if (!r) { el.innerHTML = ''; return; } const t = tally(), ph = FH.isPhonetic(r.converter), n = differ().live, go = (to, text, kind = '') => `<button type="button" data-jump="${to}" data-jk="${kind}" data-k="l-${to}${kind}">${text}</button>`, num = (k, c, name) => t[k] ? go('words', `<i class="${c}">${name}</i> ${nf(t[k])} 處`, k) : '', back = t.back ? `<span><i class="x">已還原</i> ${nf(t.back)} 處</span>` : ''; paint(el, ph ? go('read', `看每個字的${r.converter === 'Bopomofo' ? '注音' : '拼音'}`) + (t.hand ? `<span><i class="h">手動</i> ${nf(t.hand)} 處</span>` : '') : !t.any ? go('diff', '沒有需要改的字') : num('word', 'w', '用詞') + num('char', 'c', '字形') + num('hand', 'h', '手動') + back + (n ? go('diff', `差異 ${nf(n)} 行`) : '')); };
  /* 需要一直看得到的事：可復原的內容、結果沒反映的設定、原文改過 */
  function warn() { const out = [], K = ui.kept, name = (s, i) => { const x = s.lines ? `${cname(s.converter)}結果` : `「${U(s.input.trim().replace(/\s+/g, ' ')).slice(0, 8).join('')}${len(s.input.trim()) > 8 ? '…' : ''}」`, n = K.slice(0, i).filter((o) => o.lines && s.lines && o.converter === s.converter).length; return x + (n ? `（前 ${n} 份）` : ''); };
    if (K.length) out.push(`<p>${K.length > 1 ? '已保留改過的內容：' : K[0].past ? '上次改過的結果還在。' : K[0].lines ? `手動改過的${esc(cname(K[0].converter))}結果已保留。` : '原本的文字已保留。'}${K.map((s, i) => `<button class="t" type="button" data-undo="${i}" data-k="undo-${i}"${i ? '' : ' id="undo"'} aria-label="復原${esc(name(s, i))}">${K.length > 1 ? esc(name(s, i)) : '復原'}</button>`).join('')}<button class="t" type="button" id="forget" data-k="forget">不用了</button></p>`);
    if (st.result && st.input !== st.result.before) out.push('<p>原文改過了，再選一次模式就會更新結果。</p>'); const nr = st.result ? FH.notReflected() : []; if (nr.length) out.push(`<p>示範版的結果不會反映：${esc(nr.join('、'))}。</p>`); else if (!st.input && !K.length && FH.savedResult()) out.push('<p>上次改過的結果還在。<button class="t" type="button" id="saved" data-k="saved">取回</button></p>'); paint($('#warn'), out.join('')); }

  /* ---------- 轉換 ---------- */
  /* 改過的內容各留一份；換回其中一份之前，先把眼前這份也留下 */
  const shot = () => ({ input: st.input, before: st.result?.before ?? null, converter: st.result?.converter ?? null, lines: st.result ? structuredClone(st.result.lines) : null });
  const hold = (s) => { const k = JSON.stringify(s); ui.kept = [s, ...ui.kept.filter((x) => JSON.stringify(x) !== k)]; stowSoon(); };
  const precious = () => touched() || (ui.last.trim() && !FH.samples.some((s) => s.text === ui.last));
  async function run(id, pin) {
    typing = false; finish(); quiet(); ui.hint = null; const was = touched() ? shot() : null, y = pin && $('#forms .three')?.getBoundingClientRect().top; ui.prevPh = !!st.result && ui.view === 'out' && FH.isPhonetic(st.result.converter); ui.prev = st.result && ui.view === 'out' ? new Map(st.result.lines.filter((l) => l.oldNo).map((l) => [l.oldNo, l.segs])) : new Map();
    const x = await FH.convert(id); if (x.code === 'superseded') return;
    if (was) hold(was); warn(); if (!x.ok && x.code !== 'demo-only') tell(x.message); if (x.code === 'empty' && !touch.matches) tin.focus();
    /* 從「各地寫法」換模式：上方段落高度會變，把按到的地方留在原位 */
    const now = pin && $('#forms .three')?.getBoundingClientRect().top; if (now != null && y != null) scrollBy({ top: now - y, behavior: 'instant' });
  }
  async function restore(i) {
    const s = ui.kept[i]; if (!s) return; finish(); const now = touched() || (precious() && st.input !== s.input) ? shot() : null, here = st.input; ui.quiet = true; ui.demo = false; FH.setInput(s.before ?? s.input, 'restore'); let ok = true;
    if (s.lines) { await FH.convert(s.converter, { delay: 0 }); ok = !!st.result; if (ok) { compare(); remember(); if (s.text != null) { settle('convert'); graft(s.text); } else st.result.lines.splice(0, 1e9, ...structuredClone(s.lines)); if (s.input !== s.before) FH.setInput(s.input, 'restore'); } else FH.setInput(here, 'restore'); } else if (st.result) FH.closeSummary();
    if (ok) { ui.kept = ui.kept.filter((x) => x !== s); if (now) hold(now); } ui.quiet = false; ui.last = st.input; onInput({ how: 'restore' }); onResult({ how: st.result ? 'restore' : 'close' }); if (st.result) keepCopy(st.result); stowSoon(); tell(ok ? '已復原' : '現在無法復原，內容仍然保留');
    if (st.result) $('#modes button[aria-pressed="true"]')?.focus({ preventScroll: true }); else land();
  }
  /* 按完就消失的按鈕：把焦點交給接手的地方。觸控時不碰輸入框，免得跳出鍵盤 */
  const land = () => { const t = ui.view === 'out' && st.result ? tout : tin; if (!touch.matches) t.focus({ preventScroll: true }); else { $('#modes button').focus({ preventScroll: true }); ui.hint = null; describe(); } };
  function onInput({ how } = {}) {
    if (ui.quiet) return; if (how !== 'type') { if (how !== 'restore' && how !== 'session' && ui.boot && precious()) hold({ ...shot(), input: ui.last }); if (tin.value !== st.input) tin.value = st.input; }
    ui.last = st.input; ui.demo = false; ui.hint = null; quiet(); paintIn(); if (how !== 'type' && how !== 'restore') { if (st.result) FH.closeSummary(); else setView('in', null); scr.scrollTop = 0; } frame(); edge();
    if (FH.detectFormat(st.input) !== 'Ass') styleNames = [];
  }
  FH.on('input', onInput);
  FH.on('busy', () => { pop.hidden = true; tout.readOnly = true; ui.demo = false; if (ui.quiet) return; hero.classList.add('busy'); sheet.setAttribute('aria-busy', 'true'); frame2(); });
  /* 轉換中：畫面不動，只有選中的模式畫出底線 */
  const frame2 = () => { $$('#modes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.converter === st.converter))); $('#modes').classList.add('chosen'); describe(); };
  function onResult({ how }) {
    if (ui.quiet) return; hero.classList.remove('busy'); sheet.removeAttribute('aria-busy'); tout.readOnly = false; const r = st.result, fresh = how === 'convert' || how === 'refresh';
    clearTimeout(beat); mout.classList.remove('fade'); mout.dataset.beat = '';
    if (!r) { ui.demo = how === 'none'; snap = null; ui.shown = ''; tout.value = ''; mout.innerHTML = ''; setView('in'); later(); return; }
    if (fresh) remember();
    settle(how); const keep = topLine(), turn = how === 'convert' || how === 'restore'; if (turn) { ui.open = null; ui.allDiff = ui.allRead = false; const t = tally(); ui.kind = t.word && (place[r.converter] || t.word >= t.char) ? 'word' : t.char ? 'char' : 'hand'; }
    const soft = how === 'convert' && ui.boot && !still(), ph = FH.isPhonetic(r.converter) || ui.prevPh, plan = new Map(); if (how !== 'typed') pop.hidden = true;
    const show = (b, h) => { paintOut(plan, b); if (turn) setView('out', h); else { holdTop(h); frame(); edge(); } if (how === 'convert' && b !== 'out') reveal(); };
    if (soft && !ph) {
      const on = inView(); for (const l of r.lines) if (l.oldNo && l.new != null && on.has(String(l.oldNo))) plan.set(l, align(ui.prev.get(l.oldNo) ?? [E(l.old)], l.segs));
      const next = () => { show('in', topLine()); beat = setTimeout(finish, 300); };
      if ([...plan.values()].some((x) => x.was.some((c) => c.j))) { show('out', keep); beat = setTimeout(next, 110); } else { show('in', keep); beat = setTimeout(finish, 300); }
    } else { show('', keep); if (soft) { void mout.offsetWidth; mout.classList.add('fade'); } }
    if (!fresh) stowSoon(); how === 'typed' ? later() : below();
  }
  FH.on('result', onResult);
  let lt = 0; const later = () => { clearTimeout(lt); lt = setTimeout(below, 180); };

  tin.addEventListener('input', () => { typing = true; FH.setInput(tin.value, 'type'); track(); }); tout.addEventListener('input', () => { typing = true; pop.hidden = true; rewrite(tout.value); track(); });
  FH.bindDrop(sheet, (h) => sheet.classList.toggle('over', h), (r) => tell(r.message));
  $('#file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) tell((await FH.readFile(f)).message); };
  $('#starter').innerHTML = `<p id="why" role="status"></p><button class="t" type="button" data-act="open">開啟檔案</button><div role="group" aria-label="範例"><span>範例</span>${FH.samples.map((s) => `<button class="t" type="button" data-sample="${s.id}">${esc(s.name)}</button>`).join('')}</div>`;
  $('#modes').innerHTML = FH.converterGroups.map((g) => `<div role="group" aria-label="${esc(g.name)}">${g.items.map((c) => `<button type="button" data-converter="${c.id}" aria-pressed="false" aria-describedby="d-${c.id}"><span>${esc(c.name)}</span></button><span class="sr" id="d-${c.id}">${esc(c.desc)}</span>`).join('')}</div>`).join('');
  $('#modes').addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; ui.hint = e.target.closest('[data-converter]')?.dataset.converter ?? null; describe(); }); $('#modes').addEventListener('pointerleave', () => { ui.hint = null; describe(); });
  $('#modes').addEventListener('focusin', (e) => { ui.hint = e.target.dataset.converter ?? null; describe(); }); $('#modes').addEventListener('focusout', () => { ui.hint = null; describe(); });

  /* 點改過的字：看原文、還原 */
  const hit = (e) => document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches?.('#m-out .m'));
  tout.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') tout.style.cursor = hit(e) ? 'pointer' : ''; });
  const segOf = (id) => { for (const l of st.result?.lines ?? []) { const s = l.segs.find((x) => !x.eq && x.id === id); if (s) return [s, l]; } return []; };
  tout.addEventListener('click', (e) => { const m = tout.selectionStart === tout.selectionEnd && hit(e); if (!m) { pop.hidden = true; return; } show(m, e); });
  function show(m, at) { const [s, l] = segOf(Number(m.dataset.id)); if (!s) return; pop.innerHTML = l.old == null || (s.manual && !s.old) ? '<span>手動加上的文字</span>' : `<span>${s.reverted ? '改成' : '原文'}<b>${esc(s.reverted ? s.kept || '（刪除）' : s.old || '（沒有）')}</b></span><button class="t" type="button" data-toggle="${s.id}">${s.reverted ? '重新套用' : '還原'}</button>`; pop.hidden = false; const o = $('#s-out').getBoundingClientRect(), rs = [...m.getClientRects()], r = rs.find((q) => at && at.clientY >= q.top && at.clientY <= q.bottom) ?? rs[0]; pop.style.top = `${r.bottom - o.top + 6}px`; pop.style.left = `${Math.max(0, Math.min(r.left - o.left - 12, o.width - pop.offsetWidth))}px`; const over = pop.getBoundingClientRect().bottom - scr.getBoundingClientRect().bottom; if (over > 0) scr.scrollBy({ top: over + 24, behavior: still() ? 'auto' : 'smooth' }); }
  const toggle = (ids, back) => { ui.quiet = true; for (const id of ids) { const [s] = segOf(id); if (s && !!s.reverted !== back) FH.toggleSeg(id); } ui.quiet = false; onResult({ how: 'revert' }); };

  /* ---------- 往下捲：這次改了什麼 ---------- */
  const mark = (l, id) => { const f = fmtOf(), full = l.segs.map((s) => s.new).join(''), b = body(full, f), skip = full.length - b.length; let at = 0; return l.segs.map((s) => { const a = Math.max(0, skip - at), t = s.new.slice(a); at += s.new.length; return !t ? '' : s.id === id ? `<mark class="${klass(s)}">${esc(t)}</mark>` : esc(t); }).join(''); };
  const title = (t) => t.split('|').map((x) => `<span>${esc(x).replace(/，/g, '<i>，</i>')}</span>`).join('');
  function words() {
    const el = $('#words'), r = st.result, all = r && !FH.isPhonetic(r.converter) ? groups() : []; el.hidden = !all.length; if (el.hidden) { el.innerHTML = ''; return; }
    const t = tally(), kinds = ['word', 'char', 'hand'].filter((k) => all.some((g) => g.kind === k)); if (!kinds.includes(ui.kind)) ui.kind = kinds[0]; const list = all.filter((g) => g.kind === ui.kind), max = 8, more = list.length > max, show = ui.allWords ? list : list.slice(0, max);
    const n = t[ui.kind], to = /^(Simplified|China|WikiSimplified)$/.test(r.converter) ? '換成簡體' : r.converter === 'Mars' ? '換成火星文' : '換成繁體';
    const head = !t.all ? '改動|都還原了' : !n ? `${{ word: '用詞', char: '字形', hand: '手動修改' }[ui.kind]}|都還原了` : ui.kind === 'word' ? `${nf(n)} 處用詞，|${place[r.converter] ? `換成${place[r.converter]}的說法` : '換了寫法'}` : ui.kind === 'char' ? `${nf(n)} 處字形，|${to}` : `${nf(n)} 處|手動修改`;
    const label = { word: '用詞', char: '字形', hand: '手動' };
    paint(el, `<div class="words-h"><h2 id="h-words">${title(head)}</h2>${t.back ? `<p>已還原 ${nf(t.back)} 處。</p>` : ''}${kinds.length > 1 ? `<div class="sw2" role="group" aria-label="改動種類">${kinds.map((k) => `<button type="button" data-kind="${k}" data-k="kind-${k}" aria-pressed="${k === ui.kind}">${label[k]}</button>`).join('')}</div>` : ''}</div>
      <div class="words-l"><ul>${show.map((g) => { const on = ui.open === g.k, off = g.back === g.hits.length, b = g.kind === 'word' ? bare(g.old, [g.to]) : { old: g.old, forms: [g.to] }; return `<li class="k-${g.kind}${off ? ' off' : ''}"><button type="button" class="wd" data-word="${esc(g.k)}" data-k="w-${esc(g.k)}" aria-expanded="${on}"><span class="o">${esc(b.old || '（加上）')}</span><span class="n">${esc(b.forms[0] || '（刪除）')}</span><span class="c">${g.back ? `已還原 ${off && g.hits.length === 1 ? '' : g.back + ' 處'}` : g.hits.length > 1 ? `${g.hits.length} 處` : ''}</span></button>${on ? `<div class="wd-m"><ul>${g.hits.map((h) => `<li><button type="button" class="wd-s" data-goto="${h.id}" data-k="g-${h.id}">${mark(r.lines[h.li], h.id)}</button></li>`).join('')}</ul><button type="button" class="t" data-group="${esc(g.k)}" data-k="r-${esc(g.k)}">${off ? '重新套用' : g.hits.length > 1 ? `還原這 ${g.hits.length} 處` : '還原'}</button></div>` : ''}</li>`; }).join('')}</ul>${more ? `<button type="button" class="t" data-more="allWords" data-k="allWords" aria-expanded="${ui.allWords}">${ui.allWords ? '收合' : `看全部 ${list.length} 組`}</button>` : ''}</div>`);
  }
  /* 注音、拼音：音標排回每個字旁邊 */
  function read() {
    const el = $('#read'), r = st.result, bo = r?.converter === 'Bopomofo', lines = r && FH.isPhonetic(r.converter) ? r.lines.filter((l) => !l.promo && l.segs.some((s) => !s.eq)) : []; el.hidden = !lines.length; if (el.hidden) { el.innerHTML = ''; return; }
    const cell = (c, y) => { if (!bo) return `<ruby>${esc(c)}<rt>${esc(y)}</rt></ruby>`; const tone = /[ˊˇˋ]/.exec(y)?.[0] ?? '', light = y.includes('˙'), s = y.replace(/[ˊˇˋ˙]/g, ''); return `<span class="zh"><b>${esc(c)}</b><span class="zy">${light ? '<i>˙</i>' : ''}${U(s).map((x) => `<i>${x}</i>`).join('')}</span><span class="zt">${tone}</span></span>`; };
    let n = 0; const rows = lines.map((l) => { let ok = !l.edited, k = 0; const cells = [], tie = (c) => { const x = `<span class="pn">${esc(c)}</span>`; if (cells.length && /[，。、；：？！…）」』”]/.test(c)) cells.push(`<span class="g">${cells.pop()}${x}</span>`); else cells.push(x); }; if (ok) for (const s of l.segs) { if (s.eq) { if (k || l.old === s.old || !lead(l.old, r.textFormat)) for (const c of U(s.old)) tie(c); continue; } k++; const cs = U(s.old), ys = s.new.match(bo ? /[\u3105-\u312F]+[ˊˇˋ˙]?/g : /[a-zü]+\d/g) ?? []; if (cs.filter((c) => /\p{Script=Han}/u.test(c)).length !== ys.length) { ok = false; break; } let i = 0; for (const c of cs) if (/\p{Script=Han}/u.test(c)) { n++; cells.push(cell(c, ys[i++])); } else tie(c); } return ok ? cells.join('') : `<span class="raw">${esc(body(l.new))}</span>`; });
    const max = 3, more = rows.length > max; paint(el, `<h2 id="h-read">${title(`${nf(n)} 個字|都標上${bo ? '注音' : '拼音'}`)}</h2><div class="read-b ${bo ? 'bo' : 'pi'}">${(ui.allRead ? rows : rows.slice(0, max)).map((x) => `<p>${x}</p>`).join('')}</div>${more ? `<button type="button" class="t" data-more="allRead" data-k="allRead" aria-expanded="${ui.allRead}">${ui.allRead ? '收合' : `看全部 ${rows.length} 行`}</button>` : ''}`);
  }
  /* 同一個詞在各地的寫法 */
  let cmp = null;
  /* 字形不同但算同一個字的（里、裡、裏），由所有範例的純字形改動歸納 */
  const kin = new Map(), root1 = (c) => { while (kin.has(c)) c = kin.get(c); return c; }, fold = (t) => U(t).map(root1).join('');
  const learn = () => { if (kin.size) return; const tie = (x, y) => { const a = U(x), b = U(y); if (a.length === b.length) a.forEach((c, i) => { const p = root1(c), q = root1(b[i]); if (p !== q) kin.set(p, q); }); }; for (const s of window.FH_DATA.samples) for (const [id, r] of [...Object.entries(s.results), ...Object.entries(s.smart)]) if (r && id !== 'Mars' && !FH.isPhonetic(id)) for (const [, , g] of r.rows) for (const x of g ?? []) if (typeof x !== 'string') { tie(x[0], x[1]); if (x[3] !== 'w') tie(x[0], x[2]); } };
  /* 詞的前後多帶到的虛字（里、说…），各種寫法都一樣就不列進詞裡 */
  const bare = (old, forms) => { learn(); const LOOSE = '里裡裏说說的了在是就也都和与與吗嗎呢吧着著过過', same = (k) => len(old) > 2 && LOOSE.includes(old.at(k)) && forms.every((y) => len(y) > 1 && fold(U(y).at(k)) === fold(old.at(k))); let skip = 0;
    while (same(-1)) { old = old.slice(0, -1); forms = forms.map((y) => U(y).slice(0, -1).join('')); } while (same(0)) { old = old.slice(1); forms = forms.map((y) => U(y).slice(1).join('')); skip++; } return { old, forms, skip }; };
  const three = ['China', 'Hongkong', 'Taiwan'];
  function compare() {
    const r = st.result; if (cmp?.id === r?.sample.id) return cmp; if (!r || FH.sampleOf()?.id !== r.sample.id) return null;
    const all = FH.convertAll(), c = FH.compare(all), res = c.cols.map((x) => all.find((y) => y.converter === x.id)), at = (id) => c.cols.findIndex((x) => x.id === id), L = r.before.split('\n'), rows = [];
    for (const x of c.rows) {
      if (x.forms.some((f) => f == null)) continue; const line = L[x.oldNo - 1], cp = (i) => len(line.slice(0, i)); let a = -1; do a = line.indexOf(x.old, a + 1); while (a >= 0 && !res.every((q, k) => FH.trace(q, x.oldNo, cp(a), cp(a + x.old.length)) === x.forms[k])); if (a < 0) a = line.indexOf(x.old);
      const { old, forms: f, skip } = bare(x.old, x.forms); a += skip;
      if (len(old) > 1 && new Set(three.map((id) => fold(f[at(id)]))).size > 1 && !rows.some((y) => y.old === old && y.forms.join() === f.join())) rows.push({ old, no: x.oldNo, at: a, forms: f, label: old });
    }
    /* 同一個詞隨上下文有兩種寫法：帶上旁邊的詞，才分得出來 */
    for (const x of rows) if (seg && rows.some((y) => y !== x && y.old === x.old)) { const w = [...seg.segment(L[x.no - 1])], z = x.at + x.old.length, han = (y) => y && /^\p{Script=Han}{1,4}$/u.test(y.segment), n = w.find((y) => y.index === z), p = w.find((y) => y.index + y.segment.length === x.at); x.label = han(n) ? x.old + n.segment : han(p) ? p.segment + x.old : x.old; }
    const far = (x, a, b) => fold(x.forms[at(a)]) !== fold(x.forms[at(b)]), short = (x) => Math.max(...x.forms.map(len)) < 4, pick = [(x) => far(x, 'Hongkong', 'Taiwan') && far(x, 'China', 'Taiwan') && far(x, 'China', 'Hongkong') && short(x), (x) => far(x, 'Hongkong', 'Taiwan')].map((g) => rows.findIndex(g)).find((i) => i >= 0);
    cmp = { id: r.sample.id, cols: c.cols, rows, at }; ui.form = pick ?? 0; ui.allForms = false; return cmp;
  }
  function forms() {
    const el = $('#forms'), r = st.result, c = r && !FH.isPhonetic(r.converter) ? compare() : null; el.hidden = !c?.rows.length; if (el.hidden) { el.innerHTML = ''; return; }
    const w = c.rows[ui.form] ?? c.rows[0], n = Math.max(...three.map((id) => len(w.forms[c.at(id)]))), full = r.before.split('\n')[w.no - 1], line = body(full, r.textFormat), i = w.at - (full.length - line.length);
    paint(el, `<div class="in"><h2 id="h-forms">${title(`${c.rows.length > 1 ? `${nf(c.rows.length)} 個詞` : '同一個詞'}，|各地寫法不同`)}</h2>
      ${c.rows.length > 1 ? `<div class="pickw" role="group" aria-label="選一個詞">${c.rows.map((x, k) => `<button type="button" data-form="${k}" data-k="f-${k}" aria-pressed="${x === w}">${esc(x.label)}</button>`).join('')}</div>` : ''}
      <dl class="three" style="--n:${n}">${three.map((id) => `<div><dd>${esc(w.forms[c.at(id)])}</dd><dt><button type="button" class="t" data-go="${id}" data-k="go-${id}" aria-pressed="${id === r.converter}">${cname(id)}</button></dt></div>`).join('')}</dl>
      <p class="ctx">${i < 0 ? esc(line) : `${esc(line.slice(0, i))}<b>${esc(w.old)}</b>${esc(line.slice(i + w.old.length))}`}</p>
      ${ui.allForms ? `<div class="tbl" tabindex="0" role="region" aria-label="各模式的寫法"><table><thead><tr><th scope="col">原文</th>${c.cols.map((x) => `<th scope="col">${esc(x.name)}</th>`).join('')}</tr></thead><tbody>${c.rows.map((x) => `<tr><th scope="row">${esc(x.label)}</th>${x.forms.map((f, k) => `<td class="${c.cols[k].id === r.converter ? 'on' : ''}">${esc(f)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      <button type="button" class="t" data-more="allForms" data-k="allForms" aria-expanded="${ui.allForms}">${ui.allForms ? '收合' : `看全部 ${c.cols.length} 種模式`}</button></div>`);
  }
  const box = $('#diff-container'); let html0 = '';
  /* 差異表裡真正有改動的行；處理資訊與已還原的另外算 */
  const differ = () => { const d = FH.diffRows(), rows = d ? d.hunks.flat().filter((x) => x.changed && !x.promo) : [], on = (x) => x.segs.some((s) => !s.eq && !s.reverted); return { d, live: rows.filter(on).length, back: rows.filter((x) => !on(x)).length }; };
  /* 標示沿用首屏的分類：用詞、字形、手動、已還原 */
  const tint = (d) => { const T = S.get('config-diff-template'); if (T === 'Unified' || T === 'Context') return; const trs = $$('tbody tr', box); let i = 0; for (const x of d.hunks.flat()) { const n = T === 'Inline' && x.changed ? (x.from != null) + (x.to != null) : 1, on = x.segs.filter((s) => !s.eq && s.to); for (const tr of trs.slice(i, i += n)) $$('ins', tr).forEach((e, k) => { e.className = on[k] ? klass(on[k]) : ''; }); } };
  function diff() {
    const el = $('#diff'), r = st.result; el.hidden = !r; if (!r) { box.innerHTML = html0 = ''; return; } const on = S.get('config-diff-enable'), { d, live: n, back } = differ(), t = tally(), notes = [], add = r.lines.filter((l) => l.promo).length;
    $('#h-diff').innerHTML = title(!on ? '未啟用|差異比較' : n ? `${nf(n)} 行|有差異` : back || (t.any && !t.all) ? '改動|都還原了' : !t.any ? '轉換前後文字|沒有任何改變' : '沒有要|顯示的差異');
    if (!on) notes.push('未啟用此功能。到<a href="#tab-convert-preference">偏好設定</a>可以打開。'); else if (!t.any) notes.push(add ? '' : `這段文字已經是${esc(cname(r.converter))}後的樣子，可以直接使用。`); else if (!n && t.all && d.smart && !d.hidden) notes.push('這次只換了字形；關閉智慧型本地化差異比較，就會列出來。');
    if (d?.smart && n) notes.push('因啟用了「智慧型本地化差異比較」，此差異比較僅顯示本地化的部分。'); if (d?.hidden) notes.push('某些差異比較已經因為使用者設定而被隱藏。'); if (t.back) notes.push(`已還原 ${nf(t.back)} 處。`); if (on && add) notes.push(`繁化姬另外加了 ${add} 行處理資訊${n ? '，這裡不列出' : ''}。`);
    const a = document.activeElement, li = box.contains(a) ? a.dataset.li : null, html = n ? FH.diffHTML() : ''; if (html0 !== html) { box.innerHTML = html0 = html; } if (n) tint(d); if (li != null) box.querySelector(`.edit[data-li="${li}"]`)?.focus({ preventScroll: true });
    $('#tpl').value = S.get('config-diff-template'); $('#diff-c').hidden = $('#diff-b').hidden = !n; if (!n && el.classList.contains('full')) fullDiff(false); $('#diff-n').innerHTML = notes.filter(Boolean).map((x) => `<p>${x}</p>`).join(''); clip();
  }
  const clip = () => { const b = $('#diff-b'), full = $('#diff').classList.contains('full'), tall = !b.hidden && box.offsetHeight > parseFloat(getComputedStyle(root).fontSize) * 36; b.classList.toggle('clip', tall && !ui.allDiff && !full); $('#diff-all').hidden = !tall || full; $('#diff-all').textContent = ui.allDiff ? '收合' : '看全部差異'; $('#diff-all').setAttribute('aria-expanded', String(ui.allDiff)); if (tall && !ui.allDiff) b.scrollTop = 0; };
  box.addEventListener('focusin', () => { if ($('#diff-b').classList.contains('clip')) { ui.allDiff = true; clip(); } });
  /* Esc 先還原正在改的那一行，再按一次才離開全螢幕 */
  let undone = null; box.addEventListener('keydown', (e) => { const el = e.target.closest('.edit[data-li]'); undone = el && e.key === 'Escape' && el.textContent !== st.result.lines[el.dataset.li].new ? el.dataset.li : null; }, true);
  FH.bindDiffEditing(box, (r) => tell(r.message)); $('#tpl').innerHTML = S.field('config-diff-template').options.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''); $('#tpl').onchange = (e) => S.set('config-diff-template', e.target.value);
  function info() {
    const el = $('#convert-summary'), r = st.result; el.hidden = !r; if (!r) { el.innerHTML = ''; return; } const t = tally(), strat = (id) => FH.jpStrategies.find((x) => x[0] === id)[1], d = new Date(r.revisions.time * 1000), p2 = (x) => String(x).padStart(2, '0'), add = r.lines.filter((l) => l.promo).length;
    const strat2 = (id) => FH.jpStrategies.find((x) => x[0] === id)[2];
    const rows = [['轉換模式', esc(r.info.name), esc(r.info.desc)], ['文字格式', esc(r.textFormatName), add ? `繁化姬另外加了 ${add} 行處理資訊。` : ''], ['使用模組', r.usedModules.length ? esc(r.usedModules.map((m) => FH.info.modules[m]?.name ?? m).join('、')) : '未使用任何模組', ''], ['一般日文', esc(strat(r.jpText)), esc(strat2(r.jpText))], ['日文樣式的處理', esc(strat(r.jpStyle)), r.jpStyle === r.jpText ? '' : esc(strat2(r.jpStyle))], ['日文樣式', r.jpTextStyles.length ? esc(r.jpTextStyles.join('、')) : '沒有日文樣式', ''], ['字詞庫版本', esc(r.revisions.build), `${esc(r.revisions.msg)}。${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}，${FH.ago(r.revisions.time)}更新。`]];
    paint(el, `<div class="info-h"><h2 id="h-info">${title(`${r.execTime.toFixed(3)} 秒|轉換完成`)}</h2>${t.back || t.hand ? `<p>${[t.hand && `手動改過 ${nf(t.hand)} 處`, t.back && `已還原 ${nf(t.back)} 處`].filter(Boolean).join('，')}。</p>` : ''}<button type="button" class="t" data-action="close-summary" data-k="close">關閉結果，回到原文</button></div><dl>${rows.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}${c ? `<small>${c}</small>` : ''}</dd></div>`).join('')}</dl>`);
  }
  const below = () => { pages[FH.routes[0][0]].classList.toggle('calm', !!st.result && !st.result.lines.some((l) => !l.promo && l.segs.some((s) => !s.eq))); words(); read(); forms(); diff(); info(); };

  /* ---------- 全螢幕：其餘內容停用，Esc 離開；寬螢幕時原文與結果並排 ---------- */
  let from = null; const rest = (el, on) => { for (let n = el; n && n !== document.body; n = n.parentElement) for (const s of n.parentElement.children) if (s !== n && !['SCRIPT', 'STYLE'].includes(s.tagName) && s.id !== 'toast' && s.tagName !== 'DIALOG') s.inert = on; };
  const fullSheet = (on) => { if (on === ui.full) return; const keep = topLine(); if (on) from = document.activeElement; ui.full = on; hero.classList.toggle('full', on); root.classList.toggle('lock', on); rest(hero, on); quiet(); setView(ui.view, keep); requestAnimationFrame(() => { holdTop(keep); edge(); }); if (on) $('#unfull').focus(); else (from?.isConnected && from.offsetParent ? from : $('#more-btn')).focus(); };
  const fullDiff = (on) => { const d = $('#diff'), b = $('[data-action="fullscreen-diff"]'); if (on) from = b; d.classList.toggle('full', on); root.classList.toggle('lock', on); rest(d, on); b.textContent = on ? '離開全螢幕' : '全螢幕'; b.setAttribute('aria-pressed', String(on)); clip(); b.focus(); };
  $('#unfull').onclick = () => fullSheet(false);

  /* ---------- 設定頁 ---------- */
  const pages = Object.fromEntries($$('.page').map((p) => [p.dataset.route, p]));
  const control = (f) => { const v = S.get(f.id), h = f.help || f.id === 'config-api-entry' ? ` aria-describedby="${f.id}-h"` : '';
    if (f.type === 'bool') return `<input type="checkbox" class="switch" id="${f.id}"${h}${v ? ' checked' : ''}>`;
    if (f.type === 'select') return `<span class="pick"><select id="${f.id}"${h}>${f.options.map((o) => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></span>`;
    if (f.type === 'lines') return `<textarea id="${f.id}"${h} spellcheck="false" placeholder="${esc(f.placeholder ?? '')}">${esc(v)}</textarea>`;
    if (f.type === 'int') return `<input type="number" id="${f.id}"${h} min="${f.min}" max="${f.max}" step="1" value="${v}">`;
    return `<input type="${f.secret ? 'password' : 'text'}" id="${f.id}"${h} value="${esc(v)}" autocomplete="off" spellcheck="false">`; };
  const optHelp = (f) => f.param?.startsWith('jp') ? FH.jpStrategies.find((o) => o[0] === S.get(f.id))[2] + '。' : '';
  const rowOf = (f) => `<div class="set set-${f.type}"><div class="set-l"><label for="${f.id}">${esc(f.label)}</label>${f.help ? `<p id="${f.id}-h">${esc(f.help)}</p>` : ''}</div><div class="set-r">${control(f)}${f.param?.startsWith('jp') ? `<p id="${f.id}-o">${esc(optHelp(f))}</p>` : ''}</div></div>`;
  const group = (name, rows, note = '') => `<section class="grp"><div class="grp-h"><h2>${name}</h2>${note}</div><div class="grp-b">${rows}</div></section>`;
  const head = (t, p) => `<header class="ph"><h1>${t}</h1><p>${p}</p></header>`, foot = () => `<div class="pf"><button class="go" type="button" data-action="save-settings">儲存設定</button><button class="t" type="button" data-action="clear-settings">清除本機設定</button><p class="pf-s"></p></div>`;
  const PREF = 'tab-convert-preference', REPL = 'tab-convert-user-replace', MODS = 'tab-convert-module';
  pages[PREF].innerHTML = head('偏好設定', '改了就會用在下一次轉換。按下儲存，下次打開還會記得。') + ['general', 'cleanup', 'diff'].map((g) => group(S.groups[g], S.fields.filter((f) => f.group === g).map(rowOf).join(''), g === 'general' ? `<p>${ext('日文處理策略怎麼選', FH.links.jpStrategy)}</p>` : '')).join('') + group(S.groups.styles, `<div class="set"><div class="set-l"><span class="lb">日文樣式與不要處理的樣式</span><p>轉換 ASS 字幕時才會用到。</p></div><div class="set-r"><button class="t" type="button" data-act="styles" aria-haspopup="dialog">設定樣式</button></div></div>`) + foot();
  const N = FH.flow.length;
  pages[REPL].innerHTML = head('自訂取代', '繁化姬沒改到、或不該改的詞，在這裡補上。') + `<div class="flow" id="flow"><ol>${FH.flow.map((n, i) => `<li class="${n.compare ? 'cmp' : ''}">${n.setting ? `<button type="button" data-node="${i}" aria-describedby="flow-d"><b>${esc(n.name)}</b><span></span></button>` : `<div data-node="${i}"><b>${esc(n.name)}</b><span></span></div>`}</li>`).join('')}</ol><p id="flow-d"></p></div>` + `<div class="grp-b rep">${S.fields.filter((f) => f.group === 'replace').map((f) => `<div class="set set-lines"><div class="set-l"><label for="${f.id}">${esc(f.label)}</label><p id="${f.id}-h">${esc(f.help)}。</p><p class="rule" id="${f.id}-r" role="status"></p><button class="t" type="button" data-empty="${f.id}" hidden>清空這一欄</button></div><div class="set-r">${control(f)}</div></div>`).join('')}</div>` + foot();
  const flowNote = (i) => { const n = FH.flow[i]; $('#flow-d').textContent = n?.desc ? `${n.desc}。` : '空心圓是差異比較的兩個比較點：拿「輸入」和「輸出」相比。'; };
  $('#flow').addEventListener('pointerover', (e) => flowNote(e.target.closest('[data-node]')?.dataset.node)); $('#flow').addEventListener('pointerleave', () => flowNote()); $('#flow').addEventListener('focusin', (e) => flowNote(e.target.closest('[data-node]')?.dataset.node)); $('#flow').addEventListener('focusout', () => flowNote()); flowNote();
  function rules() {
    FH.flow.forEach((n, i) => { const el = $(`#flow [data-node="${i}"] span`); if (n.setting === 'modules') { const k = FH.modules.filter((m) => S.module(m.id) !== '0').length; el.textContent = `${k} 個模組可用`; return; } if (!n.setting) { el.textContent = n.compare ? '比較點' : ''; return; } const pro = n.setting.includes('protect'), c = pro ? S.get(n.setting).split('\n').filter((x) => x.trim()).length : FH.parseRules(S.get(n.setting)).filter((x) => x.ok).length; el.textContent = c ? `${c} ${pro ? '個字詞' : '條規則'}` : '未設定'; el.closest('li').classList.toggle('on', !!c); });
    for (const f of S.fields.filter((x) => x.group === 'replace')) { const v = S.get(f.id), pro = f.id.includes('protect'), a = v.split('\n').filter((x) => x.trim()), R = FH.parseRules(v), bad = pro ? [] : R.filter((x) => !x.ok), el = $(`[id="${f.id}-r"]`); el.classList.toggle('bad', !!bad.length); const msg = !a.length ? '' : bad.length ? `${bad.slice(0, 3).map((x) => `第 ${x.n} 行「${U(x.raw).slice(0, 10).join('')}${len(x.raw) > 10 ? '…' : ''}」${x.raw.includes('=') ? '等號左邊沒有字' : '少了等號'}`).join('，')}${bad.length > 3 ? `，另外還有 ${bad.length - 3} 行` : ''}，不會生效。` : pro ? `會保護 ${a.length} 個字詞。` : `${R.length} 條規則有效。`; if (el.textContent !== msg) el.textContent = msg; $(`[data-empty="${f.id}"]`).hidden = !v; face(document.getElementById(f.id), v); }
  }
  /* 23 個模組：先分「自動判斷」與「必須手動啟用」，狀態各用一個安靜的選單 */
  const cats = [...new Set(FH.modules.map((m) => m.catName))].sort((a, b) => (a === '其他') - (b === '其他'));
  pages[MODS].innerHTML = head('詞語模組', '自動的會看內容決定要不要用；其餘要你打開才會生效。') + `<div class="mf"><div class="sw2" role="group" aria-label="分類">${['', ...cats].map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="${!c}">${esc(c || '全部')}</button>`).join('')}</div><span class="sp"></span><label class="find"><span class="sr">搜尋模組</span><input type="search" id="m-q" placeholder="搜尋名稱或說明" autocomplete="off"></label><label class="pick"><span>排序</span><select id="m-sort"><option value="cat">依分類</option><option value="name">依名稱</option><option value="state">已啟用的在前</option></select></label></div><div id="mods"></div>` + foot();
  const modRow = (m) => `<li data-mod="${m.id}"><div class="mod-l"><label for="mod-${m.id}">${esc(m.name)}</label><p>${esc(m.desc.trim())}</p></div><div class="mod-r"><code>${m.id}</code><span>${esc(m.catName)}</span></div><span class="pick"><select id="mod-${m.id}" data-module="${m.id}">${FH.moduleOptions(m.id).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></span></li>`;
  $('#mods').innerHTML = [['auto', '自動判斷', (m) => !m.isManual], ['man', '必須手動啟用', (m) => m.isManual]].map(([k, n, f]) => `<section class="grp" data-g="${k}"><div class="grp-h"><h2>${n}</h2><p></p></div><ul class="grp-b mods">${FH.modules.filter(f).map(modRow).join('')}</ul></section>`).join('') + '<p class="nil" id="m-nil" hidden></p>';
  const coll = new Intl.Collator('zh-Hant-TW');
  function mods() {
    const q = ui.mQ.trim().toLowerCase(), a = document.activeElement; let total = 0;
    for (const g of $$('#mods .grp')) { const ul = $('ul', g), items = $$('li', ul).map((li) => [li, FH.info.modules[li.dataset.mod], li.dataset.mod]); let n = 0;
      items.forEach(([li, m, id]) => { const cn = FH.info.moduleCategories[m.cat] ?? m.cat; li.hidden = !((!ui.mCat || cn === ui.mCat) && (!q || `${m.name} ${m.desc} ${id} ${cn}`.toLowerCase().includes(q))); if (!li.hidden) n++; const s = $('select', li); s.value = S.module(id); li.classList.toggle('on', S.module(id) === '1'); li.classList.toggle('off', S.module(id) === '0' && !m.isManual); });
      const ord = (x) => ui.mSort === 'cat' ? cats.indexOf(FH.info.moduleCategories[x[1].cat] ?? x[1].cat) : ui.mSort === 'state' ? -Number(S.module(x[2])) : 0; const want = items.sort((x, y) => ord(x) - ord(y) || coll.compare(x[1].name, y[1].name)).map((x) => x[0]); if (want.some((li, i) => ul.children[i] !== li)) ul.append(...want); g.hidden = !n; $('.grp-h p', g).textContent = `${n} 個`; total += n; }
    if (a?.isConnected && document.activeElement !== a) a.focus({ preventScroll: true }); $('#m-nil').hidden = !!total; $('#m-nil').textContent = `沒有符合「${ui.mQ}」的模組。`; $$('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === ui.mCat)));
  }
  $('#m-q').addEventListener('input', (e) => { ui.mQ = e.target.value; mods(); }); $('#m-sort').onchange = (e) => { ui.mSort = e.target.value; mods(); };
  const sync = () => { for (const f of S.fields) { const el = document.getElementById(f.id); if (!el || f.type === 'tags') continue; const v = S.get(f.id); if (f.type === 'bool') el.checked = v; else if (el !== document.activeElement || el.tagName === 'SELECT') el.value = v; const o = document.getElementById(`${f.id}-o`); if (o) o.textContent = optHelp(f); } $('#nav-save').hidden = !S.dirty; $$('.pf-s').forEach((p) => { p.textContent = S.dirty ? '有還沒儲存的變更。' : S.hasSaved ? '設定已存在這台電腦。' : ''; }); $('#nav').classList.toggle('free', S.get('config-no-sticky-page-header')); rules(); mods(); styles(); };
  document.addEventListener('input', (e) => { const f = S.field(e.target.id); if (!f || f.type === 'bool' || f.type === 'select') return; if (f.type === 'int') { if (e.target.value !== '' && !S.set(f.id, e.target.value)) tell(`請輸入 ${f.min} 到 ${f.max}`); } else S.set(f.id, e.target.value); });
  document.addEventListener('change', (e) => { const f = S.field(e.target.id); if (f?.type === 'bool') S.set(f.id, e.target.checked); else if (f?.type === 'select') S.set(f.id, e.target.value); else if (f?.type === 'int') e.target.value = S.get(f.id); const m = e.target.dataset?.module; if (m) S.setModule(m, e.target.value); });
  FH.on('settings', ({ id }) => { sync(); if (id === 'config-auto-save-result-if-edited') stowSoon(); warn(); if (st.result && /^config-(diff|user-tedious)|^\*$/.test(id)) diff(); });

  /* ---------- 字幕樣式 ---------- */
  let styleNames = []; const dlg = $('#styles');
  function styles() {
    const box = (id) => { const v = S.get(id), all = [...new Set([...styleNames, ...v])], f = S.field(id); return `<fieldset><legend>${esc(f.label)}</legend><p>${esc(f.help)}</p><div class="tags" id="${id}">${all.map((n) => `<button type="button" data-tag="${esc(n)}" data-of="${id}" data-k="${id}-${esc(n)}" aria-pressed="${v.includes(n)}">${esc(n)}</button>`).join('')}<input type="text" data-add="${id}" data-k="${id}-add" aria-label="新增${esc(f.label)}" placeholder="輸入樣式名稱，按 Enter" autocomplete="off" spellcheck="false"></div></fieldset>`; };
    paint(dlg, `<h2 id="sty-h">字幕樣式</h2><p>${styleNames.length ? '點一下樣式名稱，就會加入或移除。' : '先載入樣式表，或自己輸入樣式名稱。'}</p>${box('config-jp-text-styles')}<div class="set"><div class="set-l"><label for="config-no-auto-jp-text-styles">不要自動猜測日文樣式</label><p>${esc(S.field('config-no-auto-jp-text-styles').help)}</p></div><div class="set-r"><input type="checkbox" class="switch" id="config-no-auto-jp-text-styles" data-k="noauto"${S.get('config-no-auto-jp-text-styles') ? ' checked' : ''}></div></div>${box('config-ignore-text-styles')}<div class="dlg-b"><button class="t" type="button" data-action="load-styles" data-k="load">載入樣式表</button><span class="sp"></span><button class="go" type="button" id="sty-ok" data-k="ok">完成</button></div><p id="dlg-say" role="status"></p>`);
  }
  const loadStyles = () => { const a = FH.analyzeStyles(); styleNames = a.list; if (a.list.length) S.set('config-jp-text-styles', a.jp); else styles(); return a; };
  const openStyles = () => { if (!styleNames.length) styleNames = FH.analyzeStyles().list; styles(); dlg.showModal(); };
  const tag = (id, n, on) => { n = n.trim(); if (!n) return; const v = S.get(id); S.set(id, on ?? !v.includes(n) ? [...new Set([...v, n])] : v.filter((x) => x !== n)); };
  dlg.addEventListener('keydown', (e) => { const id = e.target.dataset.add; if (id && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const v = e.target.value; if (v.trim() && !styleNames.includes(v.trim())) styleNames.push(v.trim()); tag(id, v, true); } });
  for (const d of $$('dialog')) d.addEventListener('click', (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } });

  /* ---------- 頁尾 ---------- */
  const L = FH.legal, col = (t, l) => `<div><h3>${t}</h3><ul>${l.map((x) => `<li>${ext(x[0], x[1])}${x[2] ? ` <span>${esc(x[2])}</span>` : ''}</li>`).join('')}</ul></div>`;
  $('#legal').innerHTML = `本程式使用了<a href="${L.url}" target="_blank" rel="noopener">繁化姬</a>的 API 服務，${ext(L.commercial, L.commercialUrl)}。${esc(L.unofficial)}。`;
  $('#ft').innerHTML = `<div class="ft-c">${col('說明', FH.links.primary)}${col('社群', FH.links.community)}${col('字典', FH.links.dictionaries)}${col('桌面版', FH.links.desktop)}${col('繁化姬作者', FH.links.author)}</div><div class="ft-l"><p><b>留言板</b>　官方網站的留言板使用 Disqus，示範版不載入。想討論或回報問題，請到上面的社群。</p><p>本程式使用了<a href="${L.url}" target="_blank" rel="noopener">繁化姬</a>的 API 服務。${ext(L.commercial, L.commercialUrl)}。${esc(L.unofficial)}。</p><p>${esc(L.demo)}${esc(L.disclaimer)}</p></div>`;

  /* ---------- 路由 ---------- */
  const menu = (on) => { root.classList.toggle('menu', on); root.classList.toggle('lock', on); $('#menu-btn').setAttribute('aria-expanded', String(on)); $('#menu-btn').textContent = on ? '關閉' : '選單'; $('#main').inert = $('#ft').inert = on; };
  const go = (user) => { const r = FH.route(); menu(false); if (ui.full) fullSheet(false); for (const [k, p] of Object.entries(pages)) p.hidden = k !== r; $$('#menu a').forEach((a) => a.hash === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); document.title = `${FH.routes.find((x) => x[0] === r)[1]} | 繁化姬（第三方網頁版）`; if (user) { quiet(); scrollTo(0, 0); } if (r === FH.routes[0][0]) { edge(); clip(); } };
  addEventListener('hashchange', () => go(true));

  /* ---------- 點擊 ---------- */
  const more = (on) => { $('#quiet').classList.toggle('open', on); $('#more-btn').setAttribute('aria-expanded', String(on)); };
  const leap = (id, kind) => { if (kind) { ui.kind = kind; ui.open = null; ui.allWords = false; words(); } const el = $('#' + id), h = $('h2', el); h.tabIndex = -1; h.focus({ preventScroll: true }); el.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); };
  const actions = {
    clear() { if (!st.input) return tell('沒有文字需要清空'); FH.setInput('', 'clear'); scrollTo(0, 0); if (!touch.matches) tin.focus(); },
    async copy(b) { const r = await FH.copy(); tell(r.message); if (r.ok) { b.textContent = '已複製'; setTimeout(() => { b.textContent = '複製'; }, 1800); } },
    download() { tell(FH.download().message); }, screenshot() { const c = getComputedStyle(root), v = (n) => c.getPropertyValue(n).trim(); tell(FH.screenshot({ bg: v('--paper'), ink: v('--ink'), dim: v('--mid'), del: v('--line'), ins: v('--wash') }).message); },
    'fullscreen-input': () => fullSheet(true), 'fullscreen-output': () => fullSheet(true), 'fullscreen-diff': () => fullDiff(!$('#diff').classList.contains('full')),
    'close-summary'() { const keep = touched() ? shot() : null; FH.closeSummary(); if (keep) { hold(keep); warn(); } scrollTo({ top: 0 }); land(); },
    'load-styles'() { tell(loadStyles().message); },
    'save-settings'(b) { tell(S.save().message); if (b.id === 'nav-save' && b.hidden) ($(`.page:not([hidden]) .pf .go`) ?? [$('#theme'), $('#menu-btn')].find((x) => x.checkVisibility())).focus({ preventScroll: true }); }, 'clear-settings': () => $('#ask').showModal(), 'confirm-clear'() { $('#ask').close(); styleNames = []; const x = S.clear(); clearTimeout(st0); st0 = 0; try { localStorage.removeItem(BOX); } catch { /* 略 */ } tell(x.message); },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, a'); if (!e.target.closest('#quiet, #more-btn')) more(false); if (!e.target.closest('#pop, #text-output')) pop.hidden = true; if (!b) return; const d = b.dataset;
    if (d.converter) return void run(d.converter); if (d.action) { actions[d.action]?.(b); if (b.closest('#quiet')) more(false); return; }
    if (d.sample) { const to = ui.demo ? st.converter : null; FH.loadSample(d.sample); scrollTo(0, 0); land(); if (to) run(to); return; } if (d.jump) return leap(d.jump, d.jk); if (d.act === 'open') return $('#file').click(); if (d.act === 'styles' || b.id === 'styles-btn') return openStyles();
    if (d.view) return setView(d.view); if (d.toggle) { const id = Number(d.toggle), [s] = segOf(id); toggle([id], !s.reverted); tout.focus({ preventScroll: true }); tell(s.reverted ? '已還原這一處' : '已重新套用'); return; }
    if (d.kind) { ui.kind = d.kind; ui.allWords = false; ui.open = null; return words(); } if (d.word != null) { ui.open = ui.open === d.word ? null : d.word; return words(); } if (d.group != null) { const g = groups().find((x) => x.k === d.group); const back = g.back !== g.hits.length, n = back ? g.hits.length - g.back : g.back; toggle(g.hits.map((h) => h.id), back); tell(`${back ? '已還原' : '已重新套用'} ${nf(n)} 處`); return; }
    if (d.goto) { setView('out'); hero.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); const m = $(`.m[data-id="${d.goto}"]`, mout); if (m) { scr.scrollTop += m.getBoundingClientRect().top - scr.getBoundingClientRect().top - scr.clientHeight * .35; show(m); tout.focus({ preventScroll: true }); } return; }
    if (d.more) { ui[d.more] = !ui[d.more]; ({ allWords: words, allForms: forms, allRead: read })[d.more](); if (!ui[d.more]) b.isConnected || $(`[data-k="${d.more}"]`)?.scrollIntoView({ block: 'nearest' }); return; } if (d.form) { ui.form = Number(d.form); return forms(); } if (d.go) return d.go === st.result?.converter ? undefined : void run(d.go, true);
    if (d.node) { const n = FH.flow[d.node]; if (n.setting === 'modules') location.hash = MODS; else document.getElementById(n.setting)?.focus(); return; } if (d.empty) { S.set(d.empty, ''); const t = document.getElementById(d.empty); t.value = ''; t.focus(); return; } if (d.cat != null) { ui.mCat = d.cat; return mods(); } if (d.tag) return tag(d.of, d.tag);
    if (b.id === 'more-btn') return more(!$('#quiet').classList.contains('open')); if (b.id === 'menu-btn') return menu(!root.classList.contains('menu')); if (b.closest('#menu')) return menu(false); if (d.undo) return void restore(Number(d.undo)); if (b.id === 'forget') { ui.kept = []; stow(); if (!touched()) try { localStorage.removeItem('fh-demo:saved-result-text'); } catch { /* 略 */ } warn(); return land(); } if (b.id === 'saved') { FH.setInput(FH.savedResult(), 'file'); return land(); }
    if (b.id === 'diff-all') { ui.allDiff = !ui.allDiff; clip(); if (!ui.allDiff) $('#diff').scrollIntoView({ block: 'start' }); return; } if (b.id === 'ask-no') return $('#ask').close(); if (b.id === 'sty-ok') return dlg.close(); if (b.id === 'skip') { e.preventDefault(); if (FH.route() === FH.routes[0][0]) (ui.view === 'out' && st.result ? tout : tin).focus(); else $$('textarea, input, select', pages[FH.route()]).find((x) => x.checkVisibility()).focus(); return; }
    if (b.id === 'theme') { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; root.dataset.theme = t; try { localStorage.setItem(KEY, t); } catch { /* 略 */ } themeText(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.isComposing) return; if (undone != null) { const li = undone; undone = null; html0 = ''; diff(); box.querySelector(`.edit[data-li="${li}"]`)?.focus({ preventScroll: true }); } else if ($('#quiet').classList.contains('open')) { more(false); $('#more-btn').focus(); } else if (!pop.hidden) { pop.hidden = true; tout.focus({ preventScroll: true }); } else if (root.classList.contains('menu')) { menu(false); $('#menu-btn').focus(); } else if (ui.full) fullSheet(false); else if ($('#diff').classList.contains('full')) fullDiff(false); else e.target.closest?.('.edit')?.focus({ preventScroll: true }); });
  const themeText = () => { $('#theme').textContent = root.dataset.theme === 'dark' ? '淺色' : '深色'; }; themeText();
  const line = () => $('#nav').classList.toggle('line', scrollY > 4); addEventListener('scroll', line, { passive: true }); line();
  wide.addEventListener('change', () => { if (ui.full) setView(ui.view); });
  document.fonts.ready.then(() => { fits.clear(); fitAll(); hem(); edge(); }); addEventListener('resize', () => { fitAll(); hem(); edge(); if (innerWidth > 760 && root.classList.contains('menu')) menu(false); pop.hidden = true; });

  sync(); go(false); paintIn(); setView('in', null);
  FH.boot().then(() => { ui.boot = true; ui.last = st.input; recall(); frame(); if (!st.input && !touch.matches && FH.route() === FH.routes[0][0]) tin.focus({ preventScroll: true }); });
})();
