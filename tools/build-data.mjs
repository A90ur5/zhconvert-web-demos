/* 讀 shared/data.js 的原始回應，預先算好逐行對齊與字詞差異，寫回同一檔案。用法: node tools/build-data.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
const F = new URL('../shared/data.js', import.meta.url), HEAD = '/* 由 tools/capture.py 與 tools/build-data.mjs 產生：繁化姬 API 的真實回應快照，請勿手改 */\nwindow.FH_DATA = ';
const D = JSON.parse(readFileSync(F, 'utf8').split('window.FH_DATA = ')[1].trim().replace(/;$/, ''));
const cs = (s) => Array.from(s), VAR = new Set('裏羣峯着啓衞麪牀臺啟群峰衛麵床台裡里周週');
const lcs = (a, b) => { const m = a.length, n = b.length, t = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1)); for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]); return t; };
const sim = (a, b) => { if (a === b) return 1; const x = cs(a), y = cs(b); return x.length && y.length ? lcs(x, y)[0][0] / Math.max(x.length, y.length) : 0; };
/* 逐行對齊：回傳 [oldIndex|-1, newIndex|-1] */
function align(A, B) {
  if (A.length === B.length) return A.map((_, i) => [i, i]);
  const m = A.length, n = B.length, G = .55, c = Array.from({ length: m + 1 }, () => new Float64Array(n + 1)), w = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1));
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { if (!i && !j) continue; let best = Infinity, k = 0;
    if (i && c[i - 1][j] + G < best) best = c[i - 1][j] + G, k = 1; if (j && c[i][j - 1] + G <= best) best = c[i][j - 1] + G, k = 2;
    if (i && j) { const v = c[i - 1][j - 1] + 1 - sim(A[i - 1], B[j - 1]); if (v <= best) best = v, k = 3; } c[i][j] = best; w[i][j] = k; }
  const r = []; for (let i = m, j = n; i || j;) { const k = w[i][j]; if (k === 3) r.push([--i, --j]); else if (k === 1) r.push([--i, -1]); else r.push([-1, --j]); } return r.reverse();
}
const seg = new Intl.Segmenter('zh-Hant', { granularity: 'word' });
/* 一行 → 片段陣列；相同為字串，改動為 [原文, 維基字形, 新文, 'c'字形|'w'用詞] */
function line(o, b, n) {
  if (o === n) return [o];
  const O = cs(o), Bs = cs(b), N = cs(n); const base = O.length === Bs.length ? Bs : O;
  const t = lcs(base, N); if (t[0][0] / Math.max(1, Math.min(base.length, N.length)) < .25) return [[o, base.join(''), n, 'w']];
  const runs = []; let i = 0, j = 0;                                   // [eq, i0,i1,j0,j1]
  while (i < base.length || j < N.length) { const e = i < base.length && j < N.length && base[i] === N[j];
    const last = runs.at(-1); let di = 0, dj = 0; if (e) di = dj = 1; else if (j >= N.length || (i < base.length && t[i + 1][j] >= t[i][j + 1])) di = 1; else dj = 1;
    if (last && last[0] === e) { last[2] += di; last[4] += dj; } else runs.push([e, i, i + di, j, j + dj]); i += di; j += dj; }
  const bounds = []; let at = 0; for (const s of seg.segment(n)) { const l = cs(s.segment).length; bounds.push([at, at += l]); }
  const oneVar = (i0, i1, j0, j1) => i1 - i0 === 1 && j1 - j0 === 1 && VAR.has(N[j0]) && VAR.has(base[i0]);
  /* 新文區間 → 原文區間；碰到其他改動就整段納入 */
  const span = (a, z) => { for (let go = true; go;) { go = false; for (const r of runs) if (!r[0] && r[4] > a && r[3] < z && (r[3] < a || r[4] > z)) { a = Math.min(a, r[3]); z = Math.max(z, r[4]); go = true; } }
    let lo = Infinity, hi = -1; for (const r of runs) { if (r[0]) { const x = Math.max(a, r[3]), y = Math.min(z, r[4]); if (x < y) { lo = Math.min(lo, r[1] + x - r[3]); hi = Math.max(hi, r[1] + y - r[3]); } } else if (r[3] === r[4] ? r[3] > a && r[3] < z : r[4] > a && r[3] < z) { lo = Math.min(lo, r[1]); hi = Math.max(hi, r[2]); } } return [lo, hi, a, z]; };
  const mg = []; const push = (c) => { const l = mg.at(-1); if (l && (c[2] < l[3] || c[0] < l[1] || ((c[0] === l[1] && c[2] === l[3]) && (c[0] === c[1] || c[2] === c[3] || l[0] === l[1] || l[2] === l[3] || c.word)))) { l[0] = Math.min(l[0], c[0]); l[1] = Math.max(l[1], c[1]); l[2] = Math.min(l[2], c[2]); l[3] = Math.max(l[3], c[3]); } else mg.push([...c]); };
  const chg = runs.filter((r) => !r[0]).map((r) => { const [, i0, i1, j0, j1] = r; if (j0 === j1 || oneVar(i0, i1, j0, j1)) return [i0, i1, j0, j1];
    let a = j0, z = j1; for (const [x, y] of bounds) if (x < j1 && y > j0 && y - x <= 5) { a = Math.min(a, x); z = Math.max(z, y); } return span(a, z); });
  chg.sort((x, y) => x[2] - y[2] || x[0] - y[0]).forEach(push);
  for (let k = 0; k < mg.length; k++) { const c = mg[k]; if (c[2] === c[3] || c[0] === c[1]) { if (c[0] > (mg[k - 1]?.[1] ?? 0) && c[2] > (mg[k - 1]?.[3] ?? 0)) c[0]--, c[2]--; else if (c[1] < base.length && c[3] < N.length) c[1]++, c[3]++; } }
  const out = [], eq = (i0, i1) => { for (let k = i0; k < i1; k++) { if (O[k] === base[k]) typeof out.at(-1) === 'string' ? out[out.length - 1] += O[k] : out.push(O[k]); else { const l = out.at(-1); if (Array.isArray(l) && l[3] === 'c' && l.adj === k) { l[0] += O[k]; l[1] += base[k]; l[2] += base[k]; l.adj = k + 1; } else { const s = [O[k], base[k], base[k], 'c']; s.adj = k + 1; out.push(s); } } } };
  let p = 0; for (const [i0, i1, j0, j1] of mg) { eq(p, i0); const a = O.slice(i0, i1).join(''), bb = base.slice(i0, i1).join(''), c = N.slice(j0, j1).join(''); if (bb === c) eq(i0, i1); else out.push([a, bb, c, i1 - i0 === 1 && j1 - j0 === 1 && VAR.has(c) && VAR.has(bb) ? 'c' : 'w']); p = i1; } eq(p, base.length);
  const res = out.map((x) => Array.isArray(x) && x[0] !== x[2] ? x.slice(0, 4) : Array.isArray(x) ? x[0] : x).reduce((a, x) => (typeof x === 'string' && typeof a.at(-1) === 'string' ? a[a.length - 1] += x : a.push(x), a), []); const chk = res.map((x) => Array.isArray(x) ? x[2] : x).join(''), chk0 = res.map((x) => Array.isArray(x) ? x[0] : x).join('');
  if (chk !== n || chk0 !== o) { globalThis.fb = (globalThis.fb ?? 0) + 1; return [[o, base.join(''), n, 'w']]; } return res;
}
let bad = 0;
for (const s of D.samples) { const A = s.text.split('\n'), wt = s.results.WikiTraditional.text, ws = s.results.WikiSimplified.text;
  const pick = (w) => { const L = w.split('\n'), m = new Map(align(A, L).filter((x) => x[0] >= 0 && x[1] >= 0)); return A.map((l, i) => m.has(i) ? L[m.get(i)] : l); }; const WT = pick(wt), WS = pick(ws);
  for (const c in s.results) for (const r of [s.results[c], s.smart[c]].filter(Boolean)) { const B = r.text.split('\n'), base = ['Simplified', 'China', 'WikiSimplified'].includes(c) ? WS : ['Pinyin', 'Bopomofo'].includes(c) ? A : WT;
    r.rows = align(A, B).map(([i, j]) => [i, j, i >= 0 && j >= 0 ? line(A[i], base[i], B[j]) : null]);
    const back = r.rows.filter((x) => x[1] >= 0).map((x) => x[2] ? x[2].map((q) => Array.isArray(q) ? q[2] : q).join('') : B[x[1]]).join('\n'); if (back !== r.text) bad++, console.log('MISMATCH', s.id, c); } }
writeFileSync(F, HEAD + JSON.stringify(D) + ';\n'); console.log('mismatch', bad, 'fallback', globalThis.fb ?? 0);
for (const [id, c] of [['article', 'Taiwan'], ['movie', 'Taiwan'], ['anime', 'Taiwan'], ['article', 'Hongkong'], ['short', 'Taiwan'], ['ready', 'China'], ['article', 'Mars']]) { const r = D.samples.find((s) => s.id === id).results[c]; const q = r.rows.flatMap((x) => (x[2] ?? []).filter(Array.isArray)); console.log(id, c, 'w:', q.filter((x) => x[3] === 'w').map((x) => x[0] + '→' + x[2]).join(' '), '| c:', q.filter((x) => x[3] === 'c').length, '| ins', r.rows.filter((x) => x[0] < 0).length); }
