(() => {
  'use strict';
  const { esc, state, settings } = FH, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ic = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`, B = document.body, len = (s) => Array.from(s).length, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('fh-5-studio-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('fh-5-studio-' + k, JSON.stringify(v)); } catch { /* 無痕視窗 */ } } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width:999px)');
  const fmtName = (f) => FH.info.textFormats[f] ?? f, ext = (href, t, extra = '') => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(t)}${extra}</a>`;
  const MAX = 1500;

  /* ---------- 提示 ---------- */
  let toastT; const toast = (m, warn) => { if (!m) return; $('#toast').innerHTML = `<div>${warn ? ic('warn') : ''}<span>${esc(m)}</span></div>`; clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').textContent = ''; }, 5000); };
  const say = (r) => toast(r.message, !r.ok);

  /* ---------- 片段：有時間碼的用秒，沒有的用字數 ---------- */
  function build(text) {
    const L = text.replace(/\r\n?/g, '\n').split('\n'), fmt = FH.detectFormat(text), q = FH.cues(text, fmt);
    if (q.length) {
      const declared = [...text.matchAll(/^Style:\s*([^,\r\n]+)/gim)].map((m) => m[1].trim()), used = [...new Set(q.map((c) => c.style))];
      const names = [...declared.filter((n) => used.includes(n)), ...used.filter((n) => !declared.includes(n))];
      const all = q.sort((a, b) => a.start - b.start), units = all.slice(0, MAX).map((c, i) => ({ i, start: c.start, end: c.end, lines: Array.from({ length: Math.max(1, c.to - c.from + 1) }, (_, k) => c.from + k), track: names.indexOf(c.style), style: c.style, actor: c.actor, n: c.n }));
      /* 同一軌時間重疊的句子往下排成子列，每一句都看得到、點得到 */
      const tracks = names.map((n) => ({ name: n ?? '字幕', style: n, ends: [] })), gaps = []; let far = 0;
      for (const u of units) { const e = tracks[u.track].ends, r = e.findIndex((x) => x <= u.start + 1e-6); u.row = r < 0 ? e.length : r; e[u.row] = u.end; if (u.start - far > 10) gaps.push([far, u.start]); far = Math.max(far, u.end); }
      return { kind: 'time', fmt, L, units, gaps, more: all.length - units.length, end: far, tracks: tracks.map(({ name, style, ends }) => ({ name, style, rows: ends.length })) };
    }
    let at = 0; const all = []; L.forEach((l, i) => { const n = len(l.replace(/\s/g, '')); if (n) { all.push({ i: all.length, start: at, end: at + n, lines: [i], track: 0, row: 0, n: i + 1 }); at += n; } });
    const units = all.slice(0, MAX); return { kind: units.length > 1 ? 'char' : units.length ? 'one' : 'none', fmt, L, units, gaps: [], more: all.length - units.length, end: units.at(-1)?.end ?? 0, tracks: [{ name: units.length > 1 ? '段落軌' : '單句', style: null, rows: 1 }] };
  }
  /* 時間 → 橫向位置。空檔壓成固定寬度的斷點；放得下原長時就照原長畫 */
  function axis(m, room, { zoom = 0, pack = true, gw = 84, lo = 0, max = 34 } = {}) {
    const all = pack ? m.gaps : [], sum = (g) => g.reduce((a, [x, y]) => a + y - x, 0); if (all.length) gw = Math.max(14, Math.min(gw, room * .4 / all.length));
    const fitOf = (g) => Math.max(1e-6, (room - g.length * gw) / Math.max(.1, m.end - sum(g))); let g = all, fit = fitOf(g); for (let k = 0; k < 4; k++) { g = all.filter(([x, y]) => (y - x) * fit > gw * 1.2); fit = fitOf(g); }
    const base = Math.max(fit, lo), pps = base * (Math.max(max, base * 2) / base) ** (zoom / 100); g = all.filter(([x, y]) => (y - x) * pps > gw * 1.2);
    const seg = []; let t = 0, x = 0; const add = (t1, w, gap) => { if (t1 > t) { seg.push({ t0: t, t1, x0: x, x1: x + w, gap }); t = t1; x += w; } }; for (const [a, b] of g) { add(a, (a - t) * pps); add(b, gw, true); } add(m.end, (m.end - t) * pps); if (!seg.length) seg.push({ t0: 0, t1: 1, x0: 0, x1: 1 });
    const on = (k0, k1, v) => { const s = seg.find((s) => v <= s[k1]) ?? seg.at(-1), o = k0 === 't0' ? ['x0', 'x1'] : ['t0', 't1']; return s[o[0]] + (v - s[k0]) / (s[k1] - s[k0]) * (s[o[1]] - s[o[0]]); };
    return { pps, seg, end: x, X: (v) => on('t0', 't1', v), at: (v) => on('x0', 'x1', v) };
  }
  /* 每軌一色；第 7 軌起沿用色相，改深淺並加網點或橫紋（斜紋留給日文） */
  const tint = (i, m = S.m) => { if (m.kind !== 'time') return '--c:var(--t2)'; const c = `var(--t${i % 6})`, v = Math.floor(i / 6) % 3; return v ? `--c:color-mix(in srgb,${c} ${v === 1 ? 58 : 84}%,${v === 1 ? '#fff' : '#000'});--tex:var(--tex${v})` : `--c:${c}`; };
  const S = { m: build(''), text: '', sel: 0, t: 0, ax: null, zoom: 0, pack: store.get('pack') !== false, playing: false, wipe: 50, wiped: false, picked: false, layout: 'write', ltab: 'text', wtab: 'diff', demo: '', stale: false, map: new Map() };

  /* 行內片段：ASS 只取對白欄位 */
  const prefix = (raw) => S.m.fmt === 'Ass' ? (/^(?:Dialogue|Comment):(?:[^,]*,){9}/.exec(raw ?? '')?.[0].length ?? 0) : 0;
  const lineOf = (k) => state.result ? S.map.get(k + 1) : null;
  const parts = (k) => {
    const l = lineOf(k); if (!l) { const s = S.m.L[k].slice(prefix(S.m.L[k])); return [{ eq: true, old: s, new: s }]; }
    const po = prefix(l.old), pn = prefix(l.new); let a = 0, b = 0; const out = [];
    for (const s of l.segs) { const o = s.old.slice(Math.max(0, po - a)), n = s.new.slice(Math.max(0, pn - b)); a += s.old.length; b += s.new.length; if (o || n) out.push({ ...s, old: o, new: n }); }
    return out;
  };
  /* 預覽用：去掉特效標籤，\N 換行 */
  const clean = (ps) => { let io = false, inn = false; const f = (s, st) => { let r = ''; for (const c of s) { if (c === '{') { st = true; continue; } if (c === '}' && st) { st = false; continue; } if (!st) r += c; } return [r.replace(/\\N/gi, '\n').replace(/\\h/g, ' '), st]; };
    return ps.map((s) => { let o, n; [o, io] = f(s.old, io); [n, inn] = f(s.new, inn); return { ...s, old: o, new: n }; }).filter((s) => s.old || s.new); };
  const view = (u) => { const ps = []; u.lines.forEach((k, i) => { if (i) ps.push({ eq: true, old: '\n', new: '\n' }); ps.push(...(S.m.fmt === 'Ass' ? clean(parts(k)) : parts(k))); }); return ps; };
  const textOf = (u, side) => view(u).map((s) => s[side]).join('');
  const changesOf = (u) => u.lines.flatMap(parts).filter((s) => !s.eq);
  const phonetic = () => !!state.result && FH.isPhonetic(state.result.converter);
  /* 還原過的不算改動；摘要、清單、軌頭、用詞對照都用同一個判斷 */
  const live = (s) => !s.eq && !s.reverted && s.old !== s.new;
  const tally = (r) => { const t = { ...FH.stats(r), words: 0, chars: 0, undone: 0 }; for (const l of r.lines) if (!l.promo) for (const s of l.segs) if (live(s)) t[s.kind === 'word' ? 'words' : 'chars']++; else if (s.reverted) t.undone++; return t; };
  const countText = (u) => { const n = changesOf(u).filter(live).length; return phonetic() ? (n ? `整${unitName()}改寫` : '沒有改動') : n ? `改 ${n} 處` : '沒有改動'; };
  const span = (u) => S.m.kind === 'time' ? `${FH.clock(u.start)}–${FH.clock(u.end)}` : `${u.end - u.start} 字`;
  const unitName = () => S.m.kind === 'time' ? '句' : '行';

  /* 改動波形：每個字一根，高＝用詞、中＝字形、低＝沒改 */
  function wave(ps) {
    if (phonetic() && ps.some((s) => !s.eq)) return '<svg viewBox="0 0 1 20" preserveAspectRatio="none" aria-hidden="true"><path class="p" d="M0 0h1v20h-1z"/></svg>';
    let x = 0; const d = { w: '', c: '', z: '' };
    for (const s of ps) { const k = s.eq || s.reverted ? 'z' : s.kind === 'word' ? 'w' : 'c', h = { w: 20, c: 10, z: 2 }[k]; for (let i = 0, n = Math.max(len(s.old.trim()), s.eq ? 0 : 1); i < n; i++, x++) d[k] += `M${x} 20v-${h}h.66v${h}z`; }
    return `<svg viewBox="0 0 ${Math.max(x, 1)} 20" preserveAspectRatio="none" aria-hidden="true">${Object.entries(d).map(([k, p]) => p && `<path class="${k}" d="${p}"/>`).join('')}</svg>`;
  }

  /* 日文軌：轉換後看伺服器回報的樣式，轉換前看使用者的設定 */
  const strat = (v) => FH.jpStrategies.find((x) => x[0] === v)?.[1] ?? v;
  const jpTag = (style) => { if (!style) return ''; const r = state.result, hit = (r ? r.jpTextStyles : settings.get('config-jp-text-styles')).includes(style); if (!hit) return settings.get('config-ignore-text-styles').includes(style) ? '不處理' : ''; const v = r ? r.jpStyle : settings.get('config-jp-style-conversion-strategy'); return v === 'none' ? '日文，當中文處理' : v === 'fix' ? '日文，修正漢字' : v === 'protect' ? '日文，受保護' : '日文，受保護'; };
  const guarded = (style) => /受保護|不處理/.test(jpTag(style));

  /* ---------- 同步 ---------- */
  function rebuild(reset) {
    const text = state.result ? state.result.before : state.input, same = text === S.text;
    if (!same) { S.text = text; S.m = build(text); }
    S.map = new Map(state.result?.lines.filter((l) => l.oldNo).map((l) => [l.oldNo, l]));
    if (!same || reset) { S.sel = 0; S.t = S.m.units[0]?.start ?? 0; S.zoom = 0; S.picked = false; stop(); }
    S.stale = !!state.result && state.input.replace(/\r\n?/g, '\n').replace(/\n+$/, '') !== state.result.before.replace(/\n+$/, '');
    B.dataset.state = state.busy ? 'busy' : state.result ? 'result' : S.demo ? 'demo' : state.input.trim() ? 'input' : 'empty'; B.dataset.axis = S.m.kind; B.classList.toggle('phon', phonetic());
    /* write：輸入框在中央；review：清單、預覽、結果。出結果才換過去，打字途中不跳版面 */
    const st = B.dataset.state; if (st === 'empty') S.layout = 'write'; else if (st === 'result' || st === 'demo') S.layout = 'review'; if (S.layout === 'write' && B.classList.contains('noleft')) fold('left', false); if (S.layout === 'write' && st === 'empty') S.ltab = 'text'; B.dataset.layout = S.layout;
  }
  function all() { rebuild(); const sid = FH.sampleOf()?.id; $$('#bin [data-sample]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.sample === sid)); inputInfo(); list(); timeline(); stage(); lower(); inspector(); notice(); tabs(); }

  /* ---------- 頂列、頁尾 ---------- */
  $('#tabs').innerHTML = FH.routes.map(([id, n]) => `<a href="#${id}">${n}</a>`).join('');
  const L = FH.links, menu = (n, items, extra = '') => `<details class="menu" name="top"><summary>${n}</summary><div class="drop">${items.map(([t, h, v]) => ext(h, t, v ? `<small>${esc(v)}</small>` : '')).join('')}${extra}</div></details>`;
  $('#links').innerHTML = L.primary.map(([n, h]) => ext(h, n)).join('') + menu('社群', L.community) + menu('字典', L.dictionaries) + menu('桌面版', L.desktop) + menu('留言板', [L.community[0], L.community[1]], '<p>官網的留言板用 Disqus，這個示範版沒有載入。想留言或回報問題，可以到上面這兩個地方。</p>');
  const G = FH.legal;
  $('#foot').innerHTML = `<p><span>${esc(G.service).replace('繁化姬', `<a href="${G.url}" target="_blank" rel="noopener">繁化姬</a>`)}。</span><span>${ext(G.commercialUrl, G.commercial)}。</span><span>${esc(G.unofficial)}。</span><span>繁化姬作者：${L.author.map(([n, h]) => ext(h, n)).join('、')}</span></p><p><span>${esc(G.demo)}</span><span>${esc(G.disclaimer)}</span></p>`;
  const theme = (t) => { document.documentElement.dataset.theme = t; const d = t === 'dark'; $('#theme').innerHTML = `${ic(d ? 'light' : 'dark')}${d ? '淺色' : '深色'}`; $('#theme').setAttribute('aria-label', d ? '切換到淺色主題' : '切換到深色主題'); };
  theme(document.documentElement.dataset.theme); $('#theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; theme(t); try { localStorage.setItem('fh-5-studio-theme', t); } catch { /* 無痕視窗 */ } };
  $('#linksbtn').onclick = () => { const o = $('#links').classList.toggle('open'); $('#linksbtn').setAttribute('aria-expanded', o); };
  document.addEventListener('click', (e) => { $$('details.menu[open]').forEach((d) => d.contains(e.target) || (d.open = false)); if (!e.target.closest('#links,#linksbtn')) { $('#links').classList.remove('open'); $('#linksbtn').setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; const d = $('details.menu[open]'); if (d) { d.open = false; $('summary', d).focus(); } else if ($('#links').classList.contains('open')) $('#linksbtn').click(), $('#linksbtn').focus(); });
  $('#skip').onclick = (e) => { e.preventDefault(); if (FH.route() !== 'tab-convert-main') location.hash = '#tab-convert-main'; ltab('text'); $('#text-input').focus(); };
  function notice() { const n = FH.notReflected(), el = $('#notice'); el.hidden = !(state.result && n.length); el.textContent = el.hidden ? '' : `示範版的結果不會反映：${n.join('、')}。`; const d = settings.dirty; B.classList.toggle('dirty', d); $('#savelabel').textContent = d ? '儲存設定（有更動）' : '儲存設定'; $('[data-action="save-settings"]').classList.toggle('on', d); B.classList.toggle('nosticky', settings.get('config-no-sticky-page-header')); }

  /* ---------- 左：文字與清單 ---------- */
  const ltab = (v) => { S.ltab = v; tabs(); };
  function tabs() {
    $('#lt-list').textContent = S.m.kind === 'time' || S.m.kind === 'none' ? '字幕清單' : '逐行清單';
    for (const [a, cur, pre] of [['ltab', S.ltab, 'lp-'], ['wtab', S.wtab, 'wp-']]) $$(`[data-${a}]`).forEach((b) => { const on = b.dataset[a] === cur; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#' + pre + b.dataset[a]).hidden = !on; });
    $$('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== S.wtab; });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-ltab],[data-wtab]'); if (!b) return; if (b.dataset.ltab) S.ltab = b.dataset.ltab; else { S.wtab = b.dataset.wtab; if (S.wtab === 'word') words(); } tabs(); if (b.dataset.ltab === 'list') showRow(); });
  $$('.tl-tabs').forEach((t) => t.addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); const b = $$('[role=tab]', t), n = b[(b.indexOf(document.activeElement) + k + b.length) % b.length]; n.click(); n.focus(); }));

  const inp = $('#text-input');
  function inputInfo() { if (inp.value.replace(/\r\n?/g, '\n') !== state.input.replace(/\r\n?/g, '\n')) inp.value = state.input; if (state.busy) { $('#ininfo').innerHTML = `<span>正在轉換成「${esc(FH.info.converters[state.converter].name)}」</span>`; return; } const t = state.input, n = len(t.replace(/\s/g, '')), b = FH.byteLength(t); $('#ininfo').innerHTML = n ? `<span>${esc(fmtName(FH.detectFormat(t)))}</span><span>${t.split('\n').length} 行</span><span>${n.toLocaleString()} 字</span><span>${b < 1024 ? b + ' B' : (b / 1024).toFixed(1) + ' KB'}</span>` : '<span>支援 SRT、ASS/SSA、WebVTT、LRC、PO、純文字，檔案最大 10 MB</span>'; }
  inp.addEventListener('input', () => { S.demo = ''; FH.setInput(inp.value, 'type'); });
  const openFile = async (f) => { if (/^(video|audio|image)\//.test(f?.type ?? '')) return toast('這不是文字檔。請放字幕檔或純文字檔', true); const r = await FH.readFile(f); if (r.ok) { if ($('#full').open) $('#full').close(); if (FH.route() !== 'tab-convert-main') location.hash = '#tab-convert-main'; } say(r); };
  $('#openfile').onclick = () => $('#file').click(); $('#file').onchange = async (e) => { await openFile(e.target.files[0]); e.target.value = ''; };
  /* 整頁都能放檔案，任何狀態、任何分頁都一樣。頁面內拖曳文字不攔，輸入框維持瀏覽器原本的插入行為 */
  let within = false; const D = document, veil = $('#veil'), hasFile = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files'), field0 = (e) => e.target.closest?.('textarea,input,[contenteditable]'), cover = (on) => { if (on) $('small', veil).textContent = state.input.trim() ? '目前的文字會換成檔案內容。' : 'SRT、ASS/SSA、WebVTT、LRC、PO、純文字，最大 10 MB'; veil.hidden = !on; D.documentElement.classList.toggle('dropping', on); };
  D.addEventListener('dragstart', () => { within = true; }); D.addEventListener('dragend', () => { within = false; });
  D.addEventListener('dragenter', (e) => { if (hasFile(e)) { e.preventDefault(); if (veil.hidden) cover(true); } });
  D.addEventListener('dragover', (e) => { if (hasFile(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (veil.hidden) cover(true); } else if (!within && !field0(e)) e.preventDefault(); });
  D.addEventListener('dragleave', (e) => { if (!e.relatedTarget) cover(false); });
  D.addEventListener('drop', (e) => { const f = hasFile(e); cover(false); if (f) { e.preventDefault(); openFile(e.dataTransfer.files[0]); } else if (!within && !field0(e)) { e.preventDefault(); const t = e.dataTransfer?.getData('text'); if (t) { FH.setInput(t, 'drop'); toast('已放入文字'); } } });

  const hl = (ps, side) => ps.map((s) => { const t = esc(s[side]); return s.eq || !t || phonetic() ? t : side === 'old' ? (s.kind === 'word' ? `<s>${t}</s>` : t) : s.reverted ? t : `<mark class="${s.kind === 'word' ? 'w' : 'z'}">${t}</mark>`; }).join('');
  function list() {
    const m = S.m, r = state.result, box = $('#list'), top = box.scrollTop;
    if (!m.units.length) { box.innerHTML = '<p class="listnote">還沒有內容。到「文字」分頁貼上字幕，這裡會一句一句列出來。</p>'; return; }
    let h = m.units.map((u) => { const tr = m.tracks[u.track], tag = jpTag(tr.style);
      return `<div class="cue-row" data-u="${u.i}" style="${tint(u.track)}"><button type="button" class="cue-h" data-go="${u.i}"><b>${u.n}</b><span>${span(u)}</span>${tr.style ? `<span>${esc(tr.style)}${u.actor ? `，${esc(u.actor)}` : ''}</span>` : ''}${tag ? `<span class="tag">${guarded(tr.style) ? ic('lock') : ''}${tag}</span>` : ''}${r && !guarded(tr.style) ? `<span class="n">${countText(u)}</span>` : ''}</button>${u.lines.map((k) => { const ps = parts(k), l = lineOf(k); if (!l) return `<p>${hl(ps, 'old')}</p>`; const ch = l.old !== l.new; return `${ch ? `<p class="b">${hl(ps, 'old')}</p>` : ''}${l.new == null ? '' : `<p class="a" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-label="編輯第 ${u.n} ${unitName()}結果，按 Enter 套用" data-k="${k}">${hl(ps, 'new')}</p>`}`; }).join('')}</div>`; }).join('');
    if (m.more) h += `<p class="listnote">只列出前 ${MAX} ${unitName()}，另外 ${m.more} ${unitName()}請看「轉換後文字」。</p>`;
    if (r && m.kind === 'time') { const inside = new Set(m.units.flatMap((u) => u.lines.map((k) => k + 1))), o = r.lines.filter((l) => l.oldNo && !inside.has(l.oldNo) && l.old !== l.new).length; if (o) h += `<p class="listnote">另有 ${o} 行改動不在字幕裡（例如註解），請看「差異比較」。</p>`; if (r.lines.some((l) => l.promo)) h += '<p class="listnote">結果裡多了繁化姬加上的一行版本註記。</p>'; }
    box.innerHTML = h; box.scrollTop = top; mark();
  }
  const commit = (el) => { const k = +el.dataset.k, l = lineOf(k); if (!l) return; const li = state.result.lines.indexOf(l), t = l.new.slice(0, prefix(l.new)) + el.textContent; if (FH.editLine(li, t)) { toast('已更新到轉換結果'); return true; } };
  $('#list').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go, 'list'); });
  $('#list').addEventListener('focusin', (e) => { const r = e.target.closest('.a')?.closest('.cue-row'); if (r) go(+r.dataset.u, 'list'); });
  $('#list').addEventListener('keydown', (e) => { const el = e.target.closest('.a'); if (!el || e.isComposing) return; const k = el.dataset.k; if (e.key === 'Enter') { e.preventDefault(); if (commit(el)) $(`#list [data-k="${k}"]`)?.focus(); } if (e.key === 'Escape') { el.innerHTML = hl(parts(+k), 'new'); el.blur(); } });
  $('#list').addEventListener('focusout', (e) => { const el = e.target.closest?.('.a'); if (el?.isConnected) commit(el); });
  const scrollIn = (box, el, pad = 8) => { if (!el || !box.clientHeight) return; const a = box.getBoundingClientRect(), b = el.getBoundingClientRect(); if (b.top < a.top + pad) box.scrollTop -= a.top + pad - b.top; else if (b.bottom > a.bottom - pad) box.scrollTop += Math.min(b.bottom - a.bottom + pad, b.top - a.top - pad); };
  const showRow = () => scrollIn($('#list'), $(`#list [data-u="${S.sel}"]`));

  /* ---------- 選取與時間 ---------- */
  const active = () => S.m.units.filter((u) => S.t >= u.start - 1e-6 && S.t < u.end - 1e-6);
  function mark() { const a = new Set(active().map((u) => u.i)); $$('.cue-row,.clip').forEach((el) => { const i = +el.dataset.u; el.classList.toggle('live', a.has(i)); const c = i === S.sel; el.classList.toggle('cur', c); if (el.classList.contains('clip')) { el.tabIndex = c ? 0 : -1; el.setAttribute('aria-current', c); } });
    $$('#diff-container tr.cur').forEach((x) => x.classList.remove('cur')); const u = S.m.units[S.sel]; if (u && state.result) for (const k of u.lines) { const no = k + 1; $$('#diff-container tr').forEach((x) => { if (+x.dataset.o === no) x.classList.add('cur'); }); } }
  function go(i, from) { const u = S.m.units[i]; if (!u) return; S.sel = i; if (from !== 'auto') S.picked = true; if (!(S.t >= u.start && S.t < u.end) || from !== 'time') S.t = u.start; moved(from); }
  function moved(from) { mark(); stage(); headPos(); clockText(); if (from !== 'list') showRow(); if (from !== 'diff') scrollIn($('#diff-container'), $('#diff-container tr.cur'), 34); if (from !== 'tl') reveal(); if (!S.wiped && from !== 'auto') slide(wipeHome(), 180); }
  function seek(t, from = 'time') { S.t = clamp(t, 0, S.m.end); const a = active(), old = S.sel, key = a.map((u) => u.i).join(); if (a.length && !a.some((u) => u.i === S.sel)) S.sel = (a.find((u) => !guarded(u.style)) ?? a[0]).i; if (key !== S.key || old !== S.sel) { S.key = key; mark(); stage(); showRow(); scrollIn($('#diff-container'), $('#diff-container tr.cur'), 34); } headPos(); clockText(); if (from === 'play') reveal(); }
  const step = (d) => go(clamp(S.sel + d, 0, S.m.units.length - 1), 'btn');

  /* ---------- 中央：預覽 ---------- */
  const styleInfo = (name) => { const L = S.m.L, i = L.findIndex((l) => /^\[V4\+ Styles\]/i.test(l)); if (i < 0) return null; const f = L.slice(i).find((l) => /^Format:/i.test(l))?.slice(7).split(',').map((x) => x.trim()), row = L.find((l) => l.startsWith(`Style: ${name},`))?.slice(6).split(',').map((x) => x.trim()); return f && row ? Object.fromEntries(f.map((k, j) => [k, row[j]])) : null; };
  const color = (c) => { const m = /^&H([0-9a-f]{2})?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c ?? ''); return m ? `#${m[4]}${m[3]}${m[2]}` : null; };
  const playRes = () => [+(/PlayResX:\s*(\d+)/i.exec(S.text)?.[1] ?? 384), +(/PlayResY:\s*(\d+)/i.exec(S.text)?.[1] ?? 288)];
  function zones(units) {
    const z = { top: '', mid: '', bot: '', free: '' }, sizes = S.m.fmt === 'Ass' ? S.m.tracks.map((t) => +styleInfo(t.style)?.Fontsize || 0) : [0], big = Math.max(...sizes, 1);
    for (const u of units) { const st = u.style != null ? styleInfo(u.style) : null, raw = S.m.L[u.lines[0]]; let an = +(/\\an(\d)/.exec(raw)?.[1] ?? st?.Alignment ?? 2); const pos = S.m.fmt === 'Ass' && /\\pos\(\s*([\d.]+)\s*,\s*([\d.]+)/.exec(raw), css = [];
      if (st) css.push(`--fs:${((+st.Fontsize || big) / big).toFixed(3)}`, `--pc:${color(st.PrimaryColour) ?? '#fff'}`, `--oc:${color(st.OutlineColour) ?? '#111'}`);
      const body = view(u).map((s) => s.eq || s.old === s.new ? `<span>${esc(s.new)}</span>` : `<span class="pr ${phonetic() ? '' : s.kind === 'word' ? 'w' : 'c'}"><i class="o">${esc(s.old)}</i><i class="n">${esc(s.new)}</i></span>`).join('');
      const h = `<div data-su="${u.i}" class="sub${st?.Bold === '-1' ? ' bold' : ''}${S.m.kind === 'time' ? '' : ' para'}" style="${css.join(';')}">${body}</div>`;
      if (pos) { const [w, hh] = playRes(); z.free += `<div class="zone z-free" style="--x:${clamp(pos[1] / w * 100, 8, 92)}%;--y:${clamp(pos[2] / hh * 100, 18, 88)}%">${h}</div>`; } else z[S.m.kind !== 'time' ? 'mid' : an > 6 ? 'top' : an > 3 ? 'mid' : 'bot'] += h; }
    return ['top', 'mid', 'bot'].map((k) => z[k] && `<div class="zone z-${k}">${z[k]}</div>`).join('') + z.free;
  }
  const brief = (t) => len(t) > 16 ? Array.from(t).slice(0, 15).join('') + '…' : t;
  function stage() {
    const m = S.m, r = state.result, a = m.kind === 'time' ? active() : m.units[S.sel] ? [m.units[S.sel]] : [], u = m.units[S.sel];
    $$('#stage .void').forEach((x) => x.remove()); $('#stagenote').textContent = m.kind === 'time' ? '沒有影片，只預覽字幕' : '一次看一行';
    const h = zones(a); $('#lb').innerHTML = h; $('#la').innerHTML = r ? h : ''; fit(); setWipe(S.wipe);
    $('#stagetext').textContent = a.map((x) => r ? `轉換前：${textOf(x, 'old')}。轉換後：${textOf(x, 'new')}。` : textOf(x, 'old')).join(' ');
    if (!a.length && m.units.length) { const n = m.units.find((x) => x.start > S.t); $('#stage').insertAdjacentHTML('beforeend', `<div class="void"><span>這個時間沒有字幕</span>${n ? `<button type="button" class="btn" data-go2="${n.i}">跳到下一句 ${FH.clock(n.start)}</button>` : ''}</div>`); }
    $('#wipe').hidden = !a.length; if (!a.length) $('#stage').style.setProperty('--w', '100%');
    const st = $('#strip'); if (!u) { st.textContent = ''; return; }
    const who = `<span class="who">第 ${u.n} ${unitName()}　${span(u)}</span>`;
    if (state.busy) st.innerHTML = `${who}<span>正在轉換成「${esc(FH.info.converters[state.converter].name)}」</span>`;
    else if (!r) st.innerHTML = who + (S.demo ? `<span>${esc(S.demo)}</span>` : `<span>選一個轉換模式，這裡會左右對照轉換前後。</span>`);
    else if (S.stale) st.innerHTML = `<span class="stale">文字改過了，這裡還是改之前的結果。<button type="button" class="btn" data-redo>用「${esc(r.info.name)}」重新轉換</button></span>`;
    else if (!a.length) st.innerHTML = `<span class="who">${FH.clock(S.t)}</span><span>兩句之間的空白</span>`;
    else { const c = changesOf(u); st.innerHTML = who + (!c.length ? `<span>${guarded(u.style) ? '這一軌是日文，保留原樣。' : r.unchanged ? '轉換前後文字沒有任何改變。' : '這一' + unitName() + '沒有改動。'}</span>` : phonetic() ? `<span>整${unitName()}都改寫了，拖曳分割線可以對照原文。</span>` : c.map((s) => `<button type="button" class="chg ${s.kind === 'word' ? 'w' : 'c'}" data-seg="${s.id}" aria-pressed="${!s.reverted}" title="${s.reverted ? '再套用這處改動' : '還原這處改動'}"><s>${esc(brief(s.old)) || '（無）'}</s><b>${esc(brief(s.reverted ? s.kept : s.new)) || '（刪除）'}</b>${ic(s.reverted ? 'right' : 'undo')}<span class="sr">${s.reverted ? '已還原，按一下再套用' : '按一下還原'}</span></button>`).join('')); }
  }
  /* 放不下就縮小字級（最小 16px）；再放不下就靠上排，左右兩層一起捲 */
  const film = $('#film');
  function fit() {
    const s = $('#stage'), H = s.clientHeight; s.classList.remove('long'); s.style.removeProperty('--k'); film.removeAttribute('tabindex'); film.removeAttribute('role'); film.removeAttribute('aria-label'); const subs = $$('#lb .zone:not(.z-free) .sub'); if (!H || !subs.length) return;
    const ok = () => { const y = s.getBoundingClientRect().top; let last = y + 26; for (const x of subs) { const b = x.getBoundingClientRect(); if (b.top < last - 1) return false; last = b.bottom; } return last <= y + H - 4; };
    if (ok()) return; const base = Math.max(...subs.map((x) => parseFloat(getComputedStyle(x).fontSize))), min = 16 / base; for (const k of [.9, .8, .7, .62, .55, .48, .42, .36, .3]) { if (k < min) break; s.style.setProperty('--k', k); if (ok()) return; }
    s.style.setProperty('--k', min); if (ok()) return; s.classList.add('long'); film.tabIndex = 0; film.setAttribute('role', 'region'); film.setAttribute('aria-label', '預覽文字，可以上下捲動'); const c = $('#lb [data-su="' + S.sel + '"] .pr'); film.scrollTop = c ? Math.max(0, c.getBoundingClientRect().top - film.getBoundingClientRect().top - 60) : 0;
  }
  /* 分割線的停靠點：某個改動的左緣（用詞優先），右半一定看得到換掉的字。改動不只一處時停在中間那處，左半也留得住原文的寫法 */
  function wipeHome() { const s = $('#stage').getBoundingClientRect(), q = `#la [data-su="${S.sel}"] .pr`, w = $$(q + '.w'), xs = (w.length ? w : $$(q)).map((e) => e.getBoundingClientRect().left).sort((a, b) => a - b); if (phonetic() || !xs.length || !s.width) return phonetic() ? 50 : S.wipe; return clamp((xs[Math.floor(xs.length / 2)] - 3 - s.left) / s.width * 100, 3, 97); }
  function slide(to, ms, from = S.wipe) { cancelAnimationFrame(S.wr); if (calm.matches || Math.abs(to - from) < .5) return setWipe(to); const t0 = performance.now(), f = (t) => { const k = clamp((t - t0) / ms, 0, 1); setWipe(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) S.wr = requestAnimationFrame(f); }; f(t0); }
  new ResizeObserver(() => { cancelAnimationFrame(S.rs); S.rs = requestAnimationFrame(() => { fit(); if (!S.wiped && state.result) setWipe(wipeHome()); }); }).observe($('#stage'));
  $('#strip').addEventListener('click', (e) => { const b = e.target.closest('[data-seg]'); if (b) { const id = +b.dataset.seg, s = FH.toggleSeg(id); if (s) toast(s.reverted ? `已還原成「${s.old}」` : `已改回「${s.new}」`); $(`#strip [data-seg="${id}"]`)?.focus(); } if (e.target.closest('[data-redo]')) convert(state.result.converter); });
  $('#stage').addEventListener('click', (e) => { const b = e.target.closest('[data-go2]'); if (b) go(+b.dataset.go2, 'btn'); });
  function setWipe(v) { S.wipe = clamp(v, 0, 100); const s = $('#stage'), w = $('#wipe'); s.style.setProperty('--w', (B.dataset.state === 'result' ? S.wipe : 100) + '%'); w.setAttribute('aria-valuenow', Math.round(S.wipe)); w.setAttribute('aria-valuetext', `左邊 ${Math.round(S.wipe)}% 是轉換前，右邊是轉換後`); w.classList.toggle('lo', S.wipe < 12); $('.wl', w).style.visibility = S.wipe < 14 ? 'hidden' : ''; $('.wr', w).style.visibility = S.wipe > 86 ? 'hidden' : ''; }
  const drag = (el, move, up) => el.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); el.classList.add('act'); cancelAnimationFrame(S.wr); const mv = (x) => move(x), end = () => { el.classList.remove('act'); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); up?.(); }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); move(e, true); });
  drag($('#wipe'), (e, first) => { if (first) return; S.wiped = true; const r = $('#stage').getBoundingClientRect(); setWipe((e.clientX - r.left) / r.width * 100); });
  $('#wipe').addEventListener('keydown', (e) => { const v = { ArrowLeft: S.wipe - 4, ArrowRight: S.wipe + 4, Home: 0, End: 100 }[e.key]; if (v != null) { e.preventDefault(); S.wiped = true; setWipe(v); } });
  $('#wipe').addEventListener('dblclick', () => { S.wiped = false; slide(wipeHome(), 180); });
  /* 出結果時：選第一句換掉用詞的字幕，分割線從最右邊拉到停靠點，差異比較也捲到那一行 */
  const firstChange = () => { const f = (k) => S.m.units.find((u) => changesOf(u).some((s) => live(s) && (!k || s.kind === k))); return (phonetic() ? null : f('word')) ?? f(); };
  const toDiff = () => { const tr = $('tr.cur', diffBox) ?? $('tr.new:not(.promo),tr.rep:not(.promo),.fd-text .old', diffBox); if (tr) diffBox.scrollTop += tr.getBoundingClientRect().top - diffBox.getBoundingClientRect().top - 34; };
  function present(anim, keep) {
    const u = keep && S.m.units[S.sel] && changesOf(S.m.units[S.sel]).some(live) ? S.m.units[S.sel] : firstChange(); S.wiped = false; if (u) go(u.i, 'auto'); else { settle(); moved('auto'); }
    const to = wipeHome(); slide(to, 620, anim ? 100 : to);
    toDiff();
  }

  /* ---------- 空狀態：範例 ---------- */
  const miniStrip = (m) => { const w = 1000, a = axis(m, w, { gw: 34 }), tot = m.tracks.reduce((x, t) => x + t.rows, 0), h = 60 / tot, y = m.tracks.map((_, i) => m.tracks.slice(0, i).reduce((x, t) => x + t.rows, 0) * h); return `<svg viewBox="0 0 ${w} 60" preserveAspectRatio="none" aria-hidden="true">${a.seg.filter((g) => g.gap).map((g) => `<rect class="g" x="${g.x0.toFixed(1)}" y="0" width="${(g.x1 - g.x0).toFixed(1)}" height="60"/>`).join('')}${m.units.map((u) => { const x = a.X(u.start); return `<rect x="${(x + 1).toFixed(1)}" y="${(y[u.track] + u.row * h + 2.5).toFixed(1)}" width="${Math.max(3, a.X(u.end) - x - 3).toFixed(1)}" height="${(h - 5).toFixed(1)}" style="${tint(u.track, m)};fill:var(--c)"/>`; }).join('')}</svg>`; };
  const saved = FH.savedResult(), order = ['anime', 'movie', 'article', 'short', 'ready'];
  const samples = [...FH.samples].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map((s) => ({ ...s, m: build(s.text) }));
  const samDesc = (s) => s.m.kind === 'time' ? `${s.m.units.length} 句${s.m.tracks.length > 1 ? `、${s.m.tracks.length} 個樣式` : ''}，到 ${FH.clock(s.m.end)}` : `${fmtName(s.format)}，${s.m.units.length} 行，${s.m.end} 字`;
  $('#bin').innerHTML = `<header class="ph"><h2>範例</h2><span class="phnote">手邊沒有字幕，先開一份</span></header><div class="in"><div class="clips">${samples.map((s) => `<button type="button" class="binclip" data-sample="${s.id}">${s.m.units.length < 3 ? `<q>${esc(s.m.L.find((l) => l.trim()))}</q>` : miniStrip(s.m)}<span>${esc(s.name)}</span><small>${esc(samDesc(s))}</small></button>`).join('')}</div>${saved ? `<div class="saved"><span>這台電腦上還留著上次改過的結果，共 ${len(saved.replace(/\s/g, '')).toLocaleString()} 字。</span><button type="button" class="btn" id="copysaved">${ic('copy')}複製</button></div>` : ''}</div>`;
  $('#sampledrop').innerHTML = samples.map((s) => `<button type="button" data-sample="${s.id}">${esc(s.name)}<small>${esc(fmtName(s.format))}</small></button>`).join('');
  $('#copysaved')?.addEventListener('click', async () => say(await FH.copy(saved)));

  /* ---------- 下方：差異、文字、用詞 ---------- */
  const out = $('#text-output'), diffBox = $('#diff-container');
  $('#tplquick').innerHTML = settings.field('config-diff-template').options.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''); $('#tplquick').onchange = (e) => settings.set('config-diff-template', e.target.value);
  function lower() {
    const r = state.result, top = diffBox.scrollTop; if (out.value !== (r?.text ?? '')) out.value = r?.text ?? ''; out.readOnly = !r; $('#tplquick').value = settings.get('config-diff-template');
    if (!r) { diffBox.innerHTML = state.busy ? '<p class="blank">正在轉換。</p>' : S.demo ? `<div class="blank"><p>${esc(S.demo)}</p><p>想看完整流程，先換成範例：</p><div class="row">${samples.map((s) => `<button type="button" class="btn" data-sample="${s.id}">${esc(s.name)}</button>`).join('')}</div>${req()}</div>` : '<p class="blank">轉換後，這裡會列出每一行改了什麼。</p>'; $('#words').innerHTML = `<p class="blank">${S.demo ? '這段文字沒有轉換結果。' : '轉換後，這裡會列出換掉的用詞。'}</p>`; return; }
    const d = FH.diffRows(r); let h = '';
    if (!d) h = '<p class="blank">未啟用此功能。到偏好設定打開「啟用差異比較」就會出現。</p>';
    else { if (r.twoStep) h += '<p class="dn">因啟用了「智慧型本地化差異比較」，此差異比較僅顯示本地化的部分。</p>'; if (d.hidden) h += '<p class="dn">某些差異比較已經因為使用者設定而被隱藏。</p>'; const t = FH.diffHTML(r); h += t || `<p class="blank">${r.unchanged ? '轉換前後文字沒有任何改變。' : d.hidden ? '其他行沒有差異。' : '這次只改了字形，沒有換掉用詞。'}</p>`; }
    diffBox.innerHTML = h; diffBox.classList.toggle('whole', phonetic()); $$('.edit[data-li]', diffBox).forEach((x) => { x.closest('tr').dataset.o = r.lines[x.dataset.li].oldNo ?? ''; }); $$('tr.old', diffBox).forEach((x) => { x.dataset.o = $('.no', x).textContent; }); $$('.fd-combined tr', diffBox).forEach((x) => { x.dataset.o = $('.no', x)?.textContent ?? ''; });
    /* ASS 的欄位前綴淡化，讓對白先被看到；只包一層標籤，文字內容不變 */
    if (S.m.fmt === 'Ass' && !phonetic()) $$('td.tx', diffBox).forEach((td) => { const n = document.createTreeWalker(td, NodeFilter.SHOW_TEXT).nextNode(), k = prefix(n?.data); if (!k) return; const p = document.createElement('span'); p.className = 'pf'; n.splitText(k); n.replaceWith(p); p.append(n); });
    diffBox.scrollTop = top; if (S.wtab === 'word') words(); mark();
  }
  out.addEventListener('input', () => FH.setOutput(out.value));
  FH.bindDiffEditing(diffBox, say);
  const pick = (e) => { const tr = e.target.closest('tr[data-o]'), no = +tr?.dataset.o, u = no && S.m.units.find((x) => x.lines.includes(no - 1)); if (u && u.i !== S.sel) go(u.i, 'diff'); };
  diffBox.addEventListener('click', pick); diffBox.addEventListener('focusin', pick);
  let cmp = { k: null };
  function words() {
    const r = state.result, box = $('#words'); if (!r) return lower0(); const p = FH.pairs(r).filter((x) => x.old !== x.new), w = p.filter((x) => x.kind === 'word'), c = p.filter((x) => x.kind !== 'word');
    if (phonetic()) { box.innerHTML = `<p class="blank">${esc(r.info.name)}會整行改寫，沒有逐詞的對照。</p>`; return; }
    const btn = (x) => `<button type="button" data-line="${x.lines[0]}" title="跳到第一次出現的地方"><s>${esc(x.old) || '（無）'}</s><b>${esc(x.new) || '（刪除）'}</b><small>${x.count} 次</small></button>`;
    let h = w.length ? `<section><h3>換掉的用詞<small>${w.length} 種，按一下跳到那一${unitName()}</small></h3><div class="pairs">${w.map(btn).join('')}</div></section>` : ''; if (c.length) h += `<section><h3>換掉的字形<small>${c.length} 種</small></h3><div class="glyphs">${c.map((x) => `<button type="button" data-line="${x.lines[0]}"><i>${esc(x.old) || '（無）'}</i><b>${esc(x.new) || '（刪除）'}</b>${x.count > 1 ? `<small>${x.count} 次</small>` : ''}</button>`).join('')}</div></section>`;
    if (!p.length) h += '<p class="blank">轉換前後文字沒有任何改變。</p>';
    if (cmp.k !== r.before) cmp = { k: r.before, v: FH.compare() }; const v = cmp.v;
    if (v?.rows.length) h += `<section><h3>同一個詞，各模式怎麼寫<small>底色標出和原文不同的用字</small></h3><div class="mtx" tabindex="0" role="region" aria-label="各模式用詞對照"><table><thead><tr><th scope="col">原文</th>${v.cols.map((x) => `<th scope="col"${x.id === r.converter ? ' class="on"' : ''}>${esc(x.name)}</th>`).join('')}</tr></thead><tbody>${v.rows.map((x) => `<tr><th scope="row">${esc(x.old)}</th>${x.forms.map((f) => `<td${f !== x.old ? ' class="d"' : ''}>${esc(f ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
    box.innerHTML = h;
  }
  const lower0 = () => {};
  $('#words').addEventListener('click', (e) => { const b = e.target.closest('[data-line]'); if (!b) return; const no = state.result.lines[b.dataset.line].oldNo, u = S.m.units.find((x) => x.lines.includes(no - 1)); if (u) go(u.i, 'btn'); else toast(`在第 ${no} 行，不是字幕內容`); });
  const req = () => `<details class="reqbox" style="padding:0"><summary>正式版會送出的 API 請求</summary><pre>${esc(FH.curl())}</pre></details>`;

  /* ---------- 右：檢視器 ---------- */
  $('#modebox').innerHTML = FH.converterGroups.map((g) => `<div class="mg" role="group" aria-label="${esc(g.name)}"><span>${esc(g.name)}</span><div>${g.items.map((c) => `<button type="button" class="mode" data-converter="${c.id}" aria-pressed="false" aria-describedby="modedesc" title="${esc(c.desc)}">${esc(c.name)}</button>`).join('')}</div></div>`).join('');
  $('#modeall').innerHTML = FH.converters.map((c) => `<dt>${esc(c.name)}</dt><dd>${esc(c.desc)}</dd>`).join('');
  const desc = (id) => { const c = FH.info.converters[id ?? state.converter]; $('#modedesc').textContent = c ? c.desc : '按一下模式就會直接轉換。'; };
  for (const ev of ['pointerover', 'focusin']) $('#modebox').addEventListener(ev, (e) => { const b = e.target.closest('[data-converter]'); if (b) desc(b.dataset.converter); }); for (const ev of ['pointerleave', 'focusout']) $('#modebox').addEventListener(ev, () => desc());
  const settle = () => { const g = S.m.units[S.sel]; if (g && guarded(g.style)) S.sel = (active().find((u) => !guarded(u.style)) ?? g).i; };
  async function convert(id) { stop(); S.demo = ''; const first = !state.result, keep = !first && S.picked; const r = await FH.convert(id); if (r.ok) { S.ltab = 'list'; tabs(); present(true, keep); tl.classList.remove('rise'); void tl.offsetWidth; tl.classList.add('rise'); if (small.matches && first) $('#stagepane').scrollIntoView({ block: 'nearest' }); return; } if (r.code === 'superseded') return; if (r.code === 'demo-only') { S.demo = r.message; S.wtab = 'diff'; S.ltab = 'text'; all(); } toast(r.message, true); if (r.code === 'empty') { ltab('text'); inp.focus(); } }
  function inspector() {
    const r = state.result; $$('[data-converter]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.converter === (r?.converter ?? (state.busy ? state.converter : null)))); desc();
    const s = $('#convert-summary'); s.hidden = !r;
    if (r) { const t = tally(r), v = r.revisions, one = t.lines === 1; s.innerHTML = `<div class="sumh"><h2 id="sum-h">轉換摘要</h2><button type="button" class="ib" data-action="close-summary" aria-label="關閉摘要，並清掉這次的結果" title="關閉摘要，並清掉這次的結果">${ic('x')}</button></div><p class="big">${r.unchanged ? '沒有任何改動。' : phonetic() ? `<b>${t.changedLines}</b> 行整行改寫。` : `${one ? '' : `<span>改了 <b>${t.changedLines}</b> 行（共 ${t.lines} 行），</span>`}<span>用詞 <b>${t.words}</b> 處，</span><span>字形 <b>${t.chars}</b> 處。</span>`}${t.undone ? `<span>已還原 ${t.undone} 處。</span>` : ''}${r.lines.some((l) => l.edited && !l.segs.some((s) => s.reverted)) ? '<span>（含你修改的地方）</span>' : ''}</p><dl><dt>轉換模式</dt><dd>${esc(r.info.name)}</dd><dt>文字格式</dt><dd>${esc(r.textFormatName)}</dd><dt>執行耗時</dt><dd>${r.execTime} 秒</dd><dt>一般日文</dt><dd>${esc(strat(r.jpText))}</dd><dt>日文樣式</dt><dd>${r.jpTextStyles.length ? esc(r.jpTextStyles.join('、')) : '沒有日文樣式'}<small>處理策略：${esc(strat(r.jpStyle))}</small></dd><dt>使用模組</dt><dd>${r.usedModules.length ? r.usedModules.map((k) => esc(FH.info.modules[k]?.name ?? k)).join('、') : '未使用任何模組'}</dd><dt>後端版本</dt><dd>${esc(v.build)}<small>${esc(v.msg)}</small><small>${FH.ago(v.time)}更新</small></dd></dl><div class="reqbox"><details><summary>這次的 API 請求</summary><pre>${esc(FH.curl(r.converter))}</pre></details></div>`; }
    styles();
  }
  const JS = 'config-jp-text-styles', IG = 'config-ignore-text-styles', NA = 'config-no-auto-jp-text-styles'; let lastFmt = null;
  function styles() {
    const ass = S.m.fmt === 'Ass', d = $('#styles'); if (lastFmt !== S.m.fmt) { d.open = ass; lastFmt = S.m.fmt; }
    const n = settings.get(JS).length + settings.get(IG).length; $('#stylenote').textContent = n ? `已指定 ${n} 個` : ass ? '' : 'ASS/SSA 才會用到';
    const act = document.activeElement?.id, names = ass ? FH.analyzeStyles(S.text).list : [];
    const box = (id) => { const f = settings.field(id), v = settings.get(id), rest = names.filter((x) => !v.includes(x)); return `<div><label class="lab" for="${id}">${f.label}</label><p class="help" id="${id}-h">${f.help}</p><div class="tagbox" data-tags="${id}">${v.map((x, i) => `<span>${esc(x)}<button type="button" data-rm="${i}" aria-label="移除 ${esc(x)}">${ic('x')}</button></span>`).join('')}<input type="text" id="${id}" aria-describedby="${id}-h" placeholder="輸入名稱後按 Enter" autocomplete="off"></div>${rest.length ? `<div class="pick" data-pick="${id}">${rest.map((x) => `<button type="button" data-add="${esc(x)}" aria-label="把 ${esc(x)} 加入${f.label}">＋ ${esc(x)}</button>`).join('')}</div>` : ''}</div>`; };
    $('#stylebody').innerHTML = `<button type="button" class="btn" data-action="load-styles">載入樣式表</button>${box(JS)}<label class="ck"><input type="checkbox" id="${NA}"${settings.get(NA) ? ' checked' : ''}>${settings.field(NA).label}</label>${box(IG)}`; if (act === JS || act === IG) $('#' + act).focus();
  }
  const tagAdd = (id, raw) => { const v = settings.get(id), a = raw.split(',').map((x) => x.trim()).filter((x) => x && !v.includes(x)); if (a.length) settings.set(id, [...v, ...a]); };
  $('#stylebody').addEventListener('click', (e) => { const rm = e.target.closest('[data-rm]'), ad = e.target.closest('[data-add]'); if (rm) { const id = rm.closest('[data-tags]').dataset.tags; settings.set(id, settings.get(id).filter((_, i) => i !== +rm.dataset.rm)); $('#' + id).focus(); } if (ad) { const id = ad.closest('[data-pick]').dataset.pick; tagAdd(id, ad.dataset.add); $('#' + id).focus(); } });
  $('#stylebody').addEventListener('keydown', (e) => { const id = e.target.id; if (id !== JS && id !== IG || e.isComposing) return; if ((e.key === 'Enter' || e.key === ',') && e.target.value.trim()) { e.preventDefault(); const v = e.target.value; e.target.value = ''; tagAdd(id, v); } if (e.key === 'Backspace' && !e.target.value) settings.set(id, settings.get(id).slice(0, -1)); });
  $('#stylebody').addEventListener('change', (e) => { if (e.target.id === NA) { settings.set(NA, e.target.checked); $('#' + NA).focus(); } else if (e.target.matches('input[type=text]') && e.target.value.trim()) tagAdd(e.target.id, e.target.value); });

  /* ---------- 時間軸 ---------- */
  const tl = $('#tl'), HW = () => small.matches ? 104 : 148, room = () => Math.max(120, tl.clientWidth - HW() - 2);
  const mkAxis = () => { const time = S.m.kind === 'time'; return axis(S.m, room(), { zoom: S.zoom, pack: S.pack, lo: small.matches ? (time ? 16 : 5) : 0, max: time ? 160 : 34 }); };
  const mmss = (v) => { v = Math.round(v); const m = Math.floor(v / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}` : `${m}:${String(v % 60).padStart(2, '0')}`; }, spoken = (v) => { v = Math.round(v); const h = Math.floor(v / 3600), m = Math.floor(v % 3600 / 60); return `${h ? h + ' 小時 ' : ''}${m ? m + ' 分 ' : ''}${v % 60} 秒`; };
  function timeline() {
    const m = S.m, r = state.result; $('#tnote').textContent = { none: '', one: '只有一句話，不分時間軸。', char: '這份文字沒有時間碼，片段長度代表字數。', time: '' }[m.kind];
    $('.tin', tl)?.remove(); $('.lanempty', tl)?.remove(); $('#zr').value = S.zoom;
    if (m.kind === 'none') { tl.insertAdjacentHTML('beforeend', '<div class="lanempty"><span>放進 SRT 或 ASS 字幕，每一句會照時間碼排在這裡；純文字則照段落排。</span></div>'); $('#tnote').textContent = '時間軸'; S.ax = null; size(); return; }
    size(); const ax = S.ax = m.kind === 'one' ? { pps: 24, seg: [{ t0: 0, t1: m.end, x0: 0, x1: m.end * 24 }], end: m.end * 24, X: (v) => v * 24, at: (v) => v / 24 } : mkAxis(), W = Math.ceil(Math.max(room(), ax.end)); $('#packwrap').hidden = !m.gaps.length;
    const clips = m.tracks.map(() => ''); for (const u of m.units) { const x = ax.X(u.start), cw = Math.max(3, ax.X(u.end) - x - (m.kind === 'time' ? 1 : 2)), rows = m.tracks[u.track].rows, ps = view(u), t = ps.map((s) => r ? s.new : s.old).join('').replace(/\n/g, ' '); clips[u.track] += `<button type="button" class="clip${cw < Math.min(50, len(t) * 15 + 10) ? ' tiny' : ''}${guarded(u.style) ? ' jp' : ''}" data-u="${u.i}" tabindex="-1" style="left:${x.toFixed(2)}px;width:${cw.toFixed(2)}px${rows > 1 ? `;--r:${u.row}` : ''}" title="${esc(t.slice(0, 80))}" aria-label="第 ${u.n} ${unitName()}，${span(u)}${r ? '，' + countText(u) : ''}：${esc(t.slice(0, 80))}"><span aria-hidden="true">${m.kind === 'one' ? ps.map((s) => `<i class="${s.eq || s.reverted ? 'z' : s.kind === 'word' ? 'w' : 'c'}">${esc(r ? s.new : s.old)}</i>`).join('') : esc(t.slice(0, 90))}</span>${r && m.kind !== 'one' ? wave(ps) : ''}</button>`; }
    tl.insertAdjacentHTML('beforeend', `<div class="tin" style="width:${W + HW()}px"><div class="ruler"><div class="corner">${m.kind === 'time' ? '分:秒' : '字數'}</div><div class="ticks" id="ticks" role="slider" tabindex="0" aria-label="播放頭" aria-valuemin="0" aria-valuemax="${Math.round(m.end)}" style="width:${W}px">${ticks(m, W)}</div></div>${m.tracks.map((t, i) => { const us = m.units.filter((u) => u.track === i), tag = jpTag(t.style), ch = r ? us.filter((u) => changesOf(u).some(live)).length : 0; return `<div class="track${t.rows > 1 ? ' multi' : ''}${t.rows > 2 ? ' dense' : ''}" style="${tint(i)};--rows:${t.rows};--h:${trackH(t)}px"><div class="thead"><b>${esc(t.name)}</b><span>${tag ? `${guarded(t.style) ? ic('lock') : ''}${tag}` : m.kind === 'one' ? `${m.end} 字` : r ? `${us.length} ${unitName()}，改 ${ch}` : `${us.length} ${unitName()}`}</span></div><div class="lane" style="width:${W}px">${clips[i]}</div></div>`; }).join('')}${ax.seg.filter((g) => g.gap).map((g) => `<div class="gap" style="left:${(HW() + g.x0).toFixed(1)}px;width:${(g.x1 - g.x0).toFixed(1)}px"></div>`).join('')}<div class="head" id="head"></div></div>`);
    const pl = $('#play'); pl.innerHTML = `${ic(S.playing ? 'pause' : 'play')}${S.playing ? '暫停' : '播放'}`; $('#prev').lastChild.textContent = '上一' + unitName(); $('#next').lastChild.textContent = '下一' + unitName();
    bindTicks(); headPos(); clockText(); mark();
  }
  function ticks(m, W) {
    const P = S.ax.pps, steps = m.kind === 'time' ? [.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600] : [5, 10, 20, 50, 100, 200, 500, 1000, 5000], s = steps.find((x) => x * P >= 62) ?? steps.at(-1) * Math.ceil(62 / (steps.at(-1) * P)), lab = (v) => m.kind === 'time' ? (s < 1 ? FH.clock(v) : `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`) : v, need = m.kind === 'time' ? (s < 1 ? 52 : 40) : 30; let h = '', n = 0;
    for (const [k, g] of S.ax.seg.entries()) { if (g.gap) { const d = g.t1 - g.t0, w = g.x1 - g.x0; h += `<span class="g" style="left:${g.x0.toFixed(1)}px;width:${w.toFixed(1)}px" title="略過 ${spoken(d)}">${w > 76 ? `略過 ${mmss(d)}` : ''}</span>`; continue; }
      const last = k === S.ax.seg.length - 1, t1 = last ? Math.max(g.t1, g.t0 + (W - g.x0) / P) : g.t1, x1 = last ? W : g.x1; for (let i = Math.ceil(g.t0 * 5 / s - 1e-6); i * s / 5 < t1 && n < 6000; i++, n++) { const x = g.x0 + (i * s / 5 - g.t0) * P; h += i % 5 || x + need > x1 ? `<span class="m" style="left:${x.toFixed(1)}px"></span>` : `<span style="left:${x.toFixed(1)}px">${lab(i / 5 * s)}</span>`; } }
    return h;
  }
  const headPos = () => { const h = $('#head'); if (h) h.style.transform = `translateX(${S.ax?.X(S.t) ?? 0}px)`; const k = $('#ticks'); if (k) { k.setAttribute('aria-valuenow', Math.round(S.t)); k.setAttribute('aria-valuetext', S.m.kind === 'time' ? FH.clock(S.t) : `第 ${Math.round(S.t)} 字`); } };
  const clockText = () => { $('#tc').innerHTML = S.m.kind === 'time' ? `${FH.clock(S.t)}<small>共 ${FH.clock(S.m.end)}</small>` : S.m.kind === 'char' ? `${S.sel + 1}<small>共 ${S.m.units.length} 行</small>` : ''; };
  const reveal = () => { if (!S.ax) return; const x = S.ax.X(S.t), a = tl.scrollLeft, w = room(), u = S.m.units[S.sel], e = u && S.t <= u.end && S.t >= u.start ? S.ax.X(u.end) : x; if (x < a + 4) tl.scrollLeft = Math.max(0, x - 24); else if (Math.min(e, x + w * .5) > a + w - 8) tl.scrollLeft = S.playing ? x - 40 : Math.max(0, Math.min(x - 24, e - w + 24)); scrollInY(); };
  const scrollInY = () => { const c = $('.clip.cur', tl), k = c?.closest('.track'); if (!c) return; const top = k.offsetTop + c.offsetTop - 30, bot = k.offsetTop + c.offsetTop + c.offsetHeight + 6; if (top < tl.scrollTop) tl.scrollTop = top; else if (bot > tl.scrollTop + tl.clientHeight) tl.scrollTop = bot - tl.clientHeight; };
  function bindTicks() { const k = $('#ticks'); drag(k, (e) => { stop(); seek(S.ax.at(Math.max(0, e.clientX - k.getBoundingClientRect().left))); const b = tl.getBoundingClientRect(); if (e.clientX > b.right - 20) tl.scrollLeft += 16; else if (e.clientX < b.left + HW() + 10) tl.scrollLeft -= 16; });
    k.addEventListener('keydown', (e) => { const d = S.m.kind === 'time' ? (e.shiftKey ? 5 : .5) : (e.shiftKey ? 50 : 5), v = { ArrowRight: S.t + d, ArrowUp: S.t + d, ArrowLeft: S.t - d, ArrowDown: S.t - d, Home: 0, End: S.m.end }[e.key]; if (v != null) { e.preventDefault(); stop(); seek(v); reveal(); } }); }
  tl.addEventListener('click', (e) => { const c = e.target.closest('.clip'); if (c) { stop(); go(+c.dataset.u, 'tl'); } else if (e.target.classList.contains('lane') && S.m.kind !== 'one') { stop(); seek(S.ax.at(e.clientX - e.target.getBoundingClientRect().left)); } });
  tl.addEventListener('keydown', (e) => { if (!e.target.classList.contains('clip')) return; const d = { ArrowRight: 1, ArrowLeft: -1, Home: -1e9, End: 1e9 }[e.key]; if (d) { e.preventDefault(); stop(); step(d); $('.clip.cur', tl)?.focus({ preventScroll: true }); } });
  tl.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(S.zoom - Math.sign(e.deltaY) * 6, e.clientX - tl.getBoundingClientRect().left - HW()); }, { passive: false });
  function zoom(z, at) { if (!S.ax) return; const a = at ?? clamp(S.ax.X(S.t) - tl.scrollLeft, 0, room()), t = S.ax.at(tl.scrollLeft + a); S.zoom = clamp(z, 0, 100); timeline(); tl.scrollLeft = S.ax.X(t) - a; }
  $('#pack').checked = S.pack; $('#pack').onchange = (e) => { S.pack = e.target.checked; store.set('pack', S.pack); timeline(); reveal(); };
  $('#zr').oninput = (e) => zoom(+e.target.value); $('#zin').onclick = () => zoom(S.zoom + 12); $('#zout').onclick = () => zoom(S.zoom - 12); $('#zfit').onclick = () => { zoom(0); tl.scrollLeft = 0; };
  $('#prev').onclick = () => { stop(); step(-1); }; $('#next').onclick = () => { stop(); step(1); };
  function stop() { if (!S.playing) return; S.playing = false; cancelAnimationFrame(S.raf); $('#play').innerHTML = `${ic('play')}播放`; }
  function play() { if (S.m.kind !== 'time') return; if (S.playing) return stop(); if (S.t >= S.m.end - .05) seek(0); S.playing = true; $('#play').innerHTML = `${ic('pause')}暫停`; let p = performance.now(); const f = (now) => { if (!S.playing) return; let t = S.t + Math.min(.25, (now - p) / 1000); p = now; if ($('#skipgap').checked && !S.m.units.some((u) => t >= u.start && t < u.end)) { const n = S.m.units.find((u) => u.start >= t); if (n) t = n.start; } seek(t, 'play'); if (t >= S.m.end) { stop(); return; } S.raf = requestAnimationFrame(f); }; S.raf = requestAnimationFrame(f); }
  $('#play').onclick = play;
  document.addEventListener('keydown', (e) => { if (e.key !== ' ' || e.defaultPrevented || FH.route() !== 'tab-convert-main' || !(e.target === B || e.target.id === 'ticks' || e.target.id === 'tl')) return; e.preventDefault(); play(); });

  /* ---------- 面板大小與收合 ---------- */
  const R = document.documentElement, bench = $('#bench'), work = $('.work'), W0 = store.get('layout') ?? {};
  const trackH = (t) => t.rows === 1 ? (S.m.tracks.length > 1 ? 44 : 84) : t.rows === 2 ? 80 : t.rows * 27 + 10;
  /* 輸入階段要留高度給輸入框和預覽 */
  const timeMax = () => Math.max(120, $('.work').clientHeight - (S.layout === 'write' ? 460 : 340));
  function size() { if (S.m.kind === 'none' || S.m.kind === 'one') { R.style.setProperty('--time', S.m.kind === 'one' ? '104px' : '118px'); return; } const auto = 42 + 25 + S.m.tracks.reduce((a, t) => a + trackH(t), 0) + 13; R.style.setProperty('--time', W0.time && !small.matches ? clamp(W0.time, 100, Math.max(100, Math.min(innerHeight * .6, timeMax()))) + 'px' : Math.min(auto, innerHeight * (S.layout === 'write' ? .32 : .42)) + 'px'); }
  const SP = {
    left: { v: () => $('#left').offsetWidth, lim: () => [260, Math.max(270, bench.clientWidth - $('#insp').offsetWidth - 380)], set: (x) => R.style.setProperty('--left', x + 'px'), at: (e) => e.clientX - bench.getBoundingClientRect().left, k: 1, reset: () => R.style.removeProperty('--left') },
    right: { v: () => $('#insp').offsetWidth, lim: () => [264, Math.max(274, Math.min(560, bench.clientWidth - (S.layout === 'write' ? $('#bin') : $('#left')).offsetWidth - 380))], set: (x) => R.style.setProperty('--right', x + 'px'), at: (e) => bench.getBoundingClientRect().right - e.clientX, k: -1, reset: () => R.style.removeProperty('--right') },
    stage: { v: () => $('#stagepane').offsetHeight, lim: () => [180, Math.max(190, $('#center').clientHeight - 120)], set: (x) => R.style.setProperty('--stage', x + 'px'), at: (e) => e.clientY - $('#center').getBoundingClientRect().top, k: 1, reset: () => R.style.removeProperty('--stage') },
    time: { v: () => $('#time').offsetHeight, lim: () => [100, timeMax()], set: (x) => R.style.setProperty('--time', x + 'px'), at: (e) => work.getBoundingClientRect().bottom - 4 - e.clientY, k: -1, reset: () => { W0.time = null; size(); } } };
  const aria = () => $$('[data-split]').forEach((s) => { const d = SP[s.dataset.split], [a, b] = d.lim(); s.setAttribute('aria-valuemin', Math.round(a)); s.setAttribute('aria-valuemax', Math.round(b)); s.setAttribute('aria-valuenow', Math.round(clamp(d.v(), a, b))); s.setAttribute('aria-valuetext', `${Math.round(d.v())} 像素`); });
  $$('[data-split]').forEach((s) => { const k = s.dataset.split, d = SP[k], put = (x) => { const [a, b] = d.lim(); x = clamp(Math.round(x), a, b); W0[k] = x; d.set(x); }, done = () => { store.set('layout', W0); aria(); timeline(); };
    drag(s, (e, first) => { if (!first) put(d.at(e)); }, done); s.addEventListener('dblclick', () => { delete W0[k]; d.reset(); done(); });
    s.addEventListener('keydown', (e) => { const h = k === 'left' || k === 'right', dir = { [h ? 'ArrowRight' : 'ArrowDown']: 1, [h ? 'ArrowLeft' : 'ArrowUp']: -1 }[e.key]; if (dir) { e.preventDefault(); put(d.v() + dir * d.k * (e.shiftKey ? 60 : 16)); done(); } if (e.key === 'Home' || e.key === 'Enter') { e.preventDefault(); delete W0[k]; d.reset(); done(); } }); });
  for (const k of ['left', 'right', 'stage']) if (W0[k]) SP[k].set(W0[k]);
  function fold(k, on, focus) { if (k === 'time') { B.classList.toggle('notime', on); const b = $('#tcol'); b.setAttribute('aria-expanded', !on); b.setAttribute('aria-label', on ? '展開時間軸' : '收合時間軸'); b.title = on ? '展開時間軸' : '收合時間軸'; b.innerHTML = ic(on ? 'up' : 'dn'); if (on) R.style.setProperty('--time', '40px'); else size(); timeline(); if (on) R.style.setProperty('--time', '40px'); aria(); return; } B.classList.toggle('no' + k, on); const b = $(`[data-expand="${k}"]`); b.hidden = !on; if (focus) (on ? b : $(`[data-collapse="${k}"]`)).focus(); aria(); }
  document.addEventListener('click', (e) => { const c = e.target.closest('[data-collapse]'), x = e.target.closest('[data-expand]'); if (c) fold(c.dataset.collapse, c.dataset.collapse === 'time' ? !B.classList.contains('notime') : true, true); if (x) fold(x.dataset.expand, false, true); });
  new ResizeObserver(() => { cancelAnimationFrame(S.ro); S.ro = requestAnimationFrame(() => { if (tl.clientWidth && tl.clientWidth !== S.cw) { S.cw = tl.clientWidth; const x = tl.scrollLeft; timeline(); tl.scrollLeft = x; aria(); } }); }).observe(tl);

  /* ---------- 全螢幕、確認 ---------- */
  const full = $('#full'); let back;
  function openFull(node, title, by) { const mk = document.createComment(''); node.replaceWith(mk); $('#fullbody').append(node); $('#full-h').textContent = title; full.showModal(); (node.querySelector('textarea') ?? node).focus(); back = () => { mk.replaceWith(node); back = null; scrollIn(diffBox, $('tr.cur', diffBox), 34); if (by?.isConnected) by.focus(); }; }
  full.addEventListener('close', () => back?.()); $('#fullclose').onclick = () => full.close(); $('#cfno').onclick = () => $('#confirm').close();
  const act = {
    clear: () => { S.demo = ''; S.layout = 'write'; if (state.result) FH.closeSummary(); FH.setInput('', 'clear'); S.ltab = 'text'; all(); inp.focus(); }, copy: async () => say(await FH.copy()), download: () => say(FH.download()), screenshot: () => { const c = getComputedStyle(R), v = (n) => c.getPropertyValue(n).trim(); say(FH.screenshot({ bg: v('--field'), ink: v('--ink'), dim: v('--dim'), del: v('--gone'), ins: v('--mark'), font: '16px "Studio Num","Studio UI","Studio Fill",sans-serif' })); },
    'fullscreen-input': (b) => openFull($('#inwrap'), '轉換前文字', b), 'fullscreen-output': (b) => openFull($('#outwrap'), '轉換後文字', b), 'fullscreen-diff': (b) => openFull(diffBox, '差異比較', b),
    'load-styles': () => { const a = FH.analyzeStyles(); if (a.list.length && !settings.get(NA)) settings.set(JS, a.jp); $('#styles').open = true; toast(a.message, !a.list.length); }, 'close-summary': () => { S.layout = 'write'; S.ltab = 'text'; FH.closeSummary(); inp.focus({ preventScroll: true }); toast('已清掉這次的轉換結果'); },
    'save-settings': () => say(settings.save()), 'clear-settings': () => $('#confirm').showModal(), 'confirm-clear': () => { $('#confirm').close(); say(settings.clear()); },
  };
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-action]'), c = e.target.closest('[data-converter]'), s = e.target.closest('[data-sample]'); if (a) act[a.dataset.action]?.(a); if (c) convert(c.dataset.converter); if (s) { S.demo = ''; FH.loadSample(s.dataset.sample); const m = $('#samplemenu'); if (m.open) { m.open = false; $('summary', m).focus(); } } });

  /* ---------- 設定頁 ---------- */
  const isMono = (id) => !settings.isDefault(id);
  const field = (f) => { const v = settings.get(f.id), h = f.help ? `<p class="help" id="${f.id}-h">${esc(f.help)}${/jp-(text|style)-conv/.test(f.id) ? `。${ext(L.jpStrategy, '四種策略的差別')}` : ''}</p>` : '', ab = f.help ? ` aria-describedby="${f.id}-h"` : '';
    const c = f.type === 'bool' ? `<input type="checkbox" id="${f.id}"${v ? ' checked' : ''}${ab}>` : f.type === 'select' ? `<select id="${f.id}"${ab}>${f.options.map(([o, n]) => `<option value="${o}"${o === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${f.options[0][2] ? '<p class="optd"></p>' : ''}` : f.type === 'int' ? `<input type="number" id="${f.id}" min="${f.min}" max="${f.max}" value="${v}"${ab}>` : f.type === 'lines' ? `<textarea id="${f.id}" spellcheck="false" placeholder="${esc(f.placeholder ?? '')}"${ab}>${esc(v)}</textarea>` : `<input type="${f.secret ? 'password' : 'text'}" id="${f.id}" value="${esc(v)}" autocomplete="off" spellcheck="false"${ab}>`;
    return `<div class="fld" data-f="${f.id}"><label for="${f.id}">${esc(f.label)}</label>${f.type === 'bool' || f.type === 'int' ? c + h : h + c}<button type="button" class="def" data-def="${f.id}" hidden>改回預設值</button></div>`; };
  $('#pg-pref').innerHTML = `<div class="wrap"><div class="phead"><div><h1>偏好設定</h1><p class="lead">改了會馬上用在這個分頁；按上面的「儲存設定」，下次打開才會記得。</p></div></div><div class="sheets">${['general', 'cleanup', 'diff'].map((g) => `<section class="sheet"><h2>${settings.groups[g]}</h2>${settings.fields.filter((f) => f.group === g).map(field).join('')}</section>`).join('')}</div></div>`;
  const REP = { 'config-user-protect-replace': 3, 'config-user-pre-replace': 0, 'config-user-post-replace': 2 }, repIds = Object.keys(REP);
  $('#pg-rep').innerHTML = `<div class="wrap"><div class="phead"><div><h1>自訂取代</h1><p class="lead">文字從左邊進、右邊出，依序經過每一站。維基簡體化與維基繁體化不會套用「轉換前取代」和「轉換後取代」。</p></div></div><div class="nodes" tabindex="0" role="region" aria-label="處理流程">${FH.flow.map((n) => `<div class="node${n.name === '輸入' || n.name === '輸出' ? ' io' : ''}${n.name === '輸出' ? ' end' : ''}${REP[n.setting] != null ? ' set' : ''}"${REP[n.setting] != null ? ` style="--c:var(--t${REP[n.setting]})"` : ''}><h3>${n.name}</h3>${n.desc ? `<p>${esc(n.desc)}</p>` : ''}${n.setting ? `<p data-cnt="${n.setting}"></p>` : ''}${n.compare ? '<i class="probe" aria-hidden="true"></i>' : ''}</div>`).join('')}<div class="pline"><span>差異比較比的是輸入和輸出這兩點</span></div></div><div class="reps">${repIds.map((id) => { const f = settings.field(id); return `<section class="repcard" style="--c:var(--t${REP[id]})"><header><label for="${id}">${f.label}</label><button type="button" class="btn" data-wipe="${id}">清空</button></header><p class="help" id="${id}-h">${f.help}</p><div class="ed"><div class="gut" aria-hidden="true"></div><textarea id="${id}" spellcheck="false" placeholder="${esc(f.placeholder)}" aria-describedby="${id}-h ${id}-s"></textarea></div><p class="st" id="${id}-s"></p></section>`; }).join('')}</div></div>`;
  const rulesOf = (id) => { const t = settings.get(id); return id.includes('protect') ? t.split('\n').map((l, i) => ({ n: i + 1, raw: l, ok: true, from: l })).filter((r) => r.raw.trim()) : FH.parseRules(t); };
  function replaces() { for (const id of repIds) { const ta = $('#' + id), v = settings.get(id); if (ta.value !== v) ta.value = v; const rs = rulesOf(id), by = new Map(rs.map((r) => [r.n, r])), ok = rs.filter((r) => r.ok), bad = rs.filter((r) => !r.ok), pro = id.includes('protect'), post = id.includes('post'), hay = post ? state.result?.text : state.input;
    const gut = ta.previousElementSibling; gut.innerHTML = v.split('\n').map((_, i) => { const r = by.get(i + 1); return `<div class="${r ? r.ok ? 'ok' : 'bad' : ''}">${i + 1}</div>`; }).join(''); gut.scrollTop = ta.scrollTop;
    const unit = pro ? '個字詞' : '組取代'; $(`[data-cnt="${id}"]`).textContent = ok.length ? `${ok.length} ${unit}` : '沒有設定'; $(`[data-wipe="${id}"]`).disabled = !v;
    const hit = hay ? ok.filter((r) => hay.includes(r.from)).length : null;
    $(`[id="${id}-s"]`).textContent = !rs.length ? '還沒有設定。' : `${ok.length} ${unit}${hit == null ? '' : `，其中 ${hit} ${pro ? '個' : '組'}在${post ? '目前的結果' : '輸入文字'}裡找得到`}。${bad.length ? `第 ${bad.map((r) => r.n).join('、')} 行沒有「=」或左邊是空的，不會生效。` : ''}`; }
    const n = FH.modules.filter((m) => !settings.moduleIsDefault(m.id)).length; $('[data-cnt="modules"]').textContent = n ? `${n} 個模組改過` : '模組都是預設'; }
  repIds.forEach((id) => { const ta = $('#' + id); ta.addEventListener('scroll', () => { ta.previousElementSibling.scrollTop = ta.scrollTop; }); });
  document.addEventListener('click', (e) => { const w = e.target.closest('[data-wipe]'), d = e.target.closest('[data-def]'); if (w) { settings.set(w.dataset.wipe, ''); $('#' + w.dataset.wipe).focus(); } if (d) { settings.reset(d.dataset.def); $('#' + d.dataset.def).focus(); } });
  const onField = (e) => { const f = settings.field(e.target.id); if (!f || f.group === 'styles') return; const v = f.type === 'bool' ? e.target.checked : e.target.value; if (!settings.set(f.id, v) && e.type === 'change') { toast(`請填 ${f.min} 到 ${f.max} 的整數`, true); e.target.value = settings.get(f.id); } };
  for (const p of ['#pg-pref', '#pg-rep']) for (const ev of ['input', 'change']) $(p).addEventListener(ev, onField);
  function syncFields() { for (const f of settings.fields) { const el = document.getElementById(f.id); if (!el || f.group === 'styles') continue; const v = settings.get(f.id); if (f.type === 'bool') el.checked = v; else if (el.value !== String(v) && document.activeElement !== el) el.value = v; const o = el.nextElementSibling; if (o?.classList.contains('optd')) o.textContent = f.options.find((x) => x[0] === v)[2]; const d = $(`[data-def="${f.id}"]`); if (d) d.hidden = !isMono(f.id); } replaces(); }

  /* 詞語模組 */
  const MF = { cat: '', q: '', sort: 'cat' }, cats = Object.entries(FH.info.moduleCategories).filter(([k]) => FH.modules.some((m) => m.cat === k));
  $('#pg-mod').innerHTML = `<div class="wrap"><div class="phead"><div><h1>詞語模組</h1><p class="lead">每個模組是一組額外的取代規則。「自動」由繁化姬依文字內容決定要不要用。</p></div></div><div class="mtools"><input type="search" id="modq" aria-label="搜尋模組" placeholder="搜尋名稱、說明或 API 名稱"><div class="seg" role="group" aria-label="依分類篩選" id="modcat">${[['', '全部', FH.modules.length], ...cats.map(([k, n]) => [k, n, FH.modules.filter((m) => m.cat === k).length])].map(([k, n, c]) => `<button type="button" data-cat="${k}" aria-pressed="${!k}">${esc(n)}<small>${c}</small></button>`).join('')}</div><label class="ck">排序<select id="modsort"><option value="cat">依分類</option><option value="name">依名稱</option><option value="state">改過的在前</option></select></label><button type="button" class="btn" id="modreset">全部改回預設</button></div><div class="mods" id="mods"></div></div>`;
  function modules() { const used = state.result?.usedModules, q = MF.q.trim().toLowerCase(), ci = Object.keys(FH.info.moduleCategories); const l = FH.modules.filter((m) => (!MF.cat || m.cat === MF.cat) && (!q || (m.name + m.desc + m.id).toLowerCase().includes(q))).sort((a, b) => MF.sort === 'name' ? a.name.localeCompare(b.name, 'zh-Hant') : MF.sort === 'state' ? settings.moduleIsDefault(a.id) - settings.moduleIsDefault(b.id) : ci.indexOf(a.cat) - ci.indexOf(b.cat));
    const f = document.activeElement, keep = f?.closest?.('[data-module]')?.dataset.module, ks = f?.dataset?.state; $('#modreset').disabled = settings.isDefault('modules');
    $('#mods').innerHTML = l.map((m) => { const v = settings.module(m.id); return `<div class="mod${settings.moduleIsDefault(m.id) ? '' : ' ch'}" data-module="${m.id}"><div><h3>${esc(m.name)}</h3><span class="api">${m.id}</span><p>${esc(m.desc)}</p><div class="meta"><span>${esc(m.catName)}</span>${m.isManual ? '<span>必須手動啟用</span>' : ''}${used?.includes(m.id) ? '<b>這次轉換有用到</b>' : ''}</div></div><div class="seg" role="group" aria-label="${esc(m.name)}">${FH.moduleOptions(m.id).map(([s, n]) => `<button type="button" data-state="${s}" aria-pressed="${s === v}">${n}</button>`).join('')}</div></div>`; }).join('') || '<p class="none">沒有符合的模組。換個關鍵字，或把分類改回「全部」。</p>'; if (keep) $(`[data-module="${keep}"] [data-state="${ks}"]`)?.focus({ preventScroll: true }); }
  $('#mods').addEventListener('click', (e) => { const b = e.target.closest('[data-state]'); if (b) settings.setModule(b.closest('[data-module]').dataset.module, b.dataset.state); });
  $('#modq').oninput = (e) => { MF.q = e.target.value; modules(); }; $('#modsort').onchange = (e) => { MF.sort = e.target.value; modules(); }; $('#modreset').onclick = () => { settings.resetModules(); toast('模組都改回預設了'); };
  $('#modcat').onclick = (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; MF.cat = b.dataset.cat; $$('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', x === b)); modules(); };

  /* ---------- 路由 ---------- */
  function route(first) { const r = FH.route(); stop(); B.dataset.route = r; $$('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== r; }); $$('#tabs a').forEach((a) => a.hash === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); document.title = `${FH.routes.find((x) => x[0] === r)[1]}｜繁化姬 第三方網頁版`; if (!first) scrollTo(0, 0); if (r === 'tab-convert-main') { timeline(); mark(); } else { syncFields(); modules(); } }
  addEventListener('hashchange', () => route());

  /* ---------- 事件 ---------- */
  FH.on('input', ({ how }) => { if (how !== 'type') S.layout = 'write'; if (how !== 'type' && state.result) { S.demo = ''; FH.closeSummary(); } if (how === 'sample' || how === 'file' || how === 'drop') S.demo = ''; all(); if (how === 'sample' || how === 'file' || how === 'drop') { S.ltab = 'text'; tabs(); inp.scrollTop = 0; } });
  FH.on('busy', all); FH.on('result', all);
  FH.on('settings', ({ id }) => { syncFields(); notice(); if (id === 'modules' || id === '*') modules(); if (/styles|jp-|\*/.test(id)) { inspector(); list(); timeline(); } if (/^config-(diff|user-tedious)|\*/.test(id)) lower(); });
  FH.on('boot', () => { if (state.result) S.ltab = 'list'; all(); if (state.result) present(); else if (S.m.units.length) { settle(); moved('auto'); } aria(); });
  document.fonts?.ready.then(() => { aria(); if (state.result) { fit(); if (!S.wiped) setWipe(wipeHome()); if (!S.picked) toDiff(); } });
  tabs(); all(); route(true); syncFields(); modules(); FH.boot();
})();
