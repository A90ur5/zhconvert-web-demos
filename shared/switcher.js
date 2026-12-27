/* 樣式切換條：獨立於各樣式（Shadow DOM），切換時保留目前分頁；輸入與轉換結果由 core.js 以 sessionStorage 保留。 */
(() => {
  const demos = [['1-cyberpunk', '賽博朋克'], ['2-esports', '電子競技'], ['3-terminal', '黑客終端'], ['4-manuscript', '稿紙'], ['5-studio', '字幕剪輯台'], ['6-specimen', '字樣'], ['7-flow', '流程台'], ['8-minimal', '留白']];
  const here = demos.findIndex(([d]) => location.pathname.includes('/' + d)), host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    .box{position:fixed;z-index:2147483000;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:flex;padding:4px;background:#1b1b1f;color:#fff;border-radius:10px;font:500 13px/1 system-ui,'PingFang TC','Microsoft JhengHei',sans-serif;box-shadow:0 0 0 1px #ffffff40;white-space:nowrap}
    nav{display:flex;align-items:center;gap:2px}
    a,button{color:#fff;background:none;border:0;font:inherit;text-decoration:none;min-width:32px;height:32px;box-sizing:border-box;padding:0 9px;display:grid;place-items:center;border-radius:7px;cursor:pointer}
    a:hover,button:hover{background:#ffffff22}a[aria-current]{background:#fff;color:#1b1b1f}a:focus-visible,button:focus-visible{outline:2px solid #fff;outline-offset:1px}
    button{display:none}
    @media(max-width:760px){a,button{min-width:40px;height:40px}button{display:grid}.box:not(.open) nav{display:none}}
    @media print{.box{display:none}}</style>
    <div class="box"><nav id="n" aria-label="切換設計樣式"><a href="../index.html">總覽</a>${demos.map(([d, n], i) => `<a data-d="${d}" title="${n}" aria-label="樣式 ${i + 1}：${n}" ${i === here ? 'aria-current="page"' : ''}>${i + 1}</a>`).join('')}</nav>
    <button type="button" aria-expanded="false" aria-controls="n" aria-label="切換設計樣式">樣式 ${here + 1}/${demos.length}</button></div>`;
  const box = root.querySelector('.box'), btn = root.querySelector('button');
  const open = (v) => { box.classList.toggle('open', v); btn.setAttribute('aria-expanded', String(v)); btn.textContent = v ? '收起' : `樣式 ${here + 1}/${demos.length}`; };
  btn.onclick = () => open(!box.classList.contains('open'));
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('open')) { open(false); btn.focus(); } });
  const sync = () => root.querySelectorAll('[data-d]').forEach((a) => { a.href = `../${a.dataset.d}/index.html${location.hash}`; });
  sync(); addEventListener('hashchange', sync); document.body.append(host);
  document.documentElement.style.scrollPaddingBottom = '72px';
})();
