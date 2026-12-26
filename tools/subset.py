# /// script
# dependencies = ["fonttools", "brotli"]
# ///
"""用法: uv run tools/subset.py <字型來源目錄> <demo 目錄>...
讀取 demo/fonts.json：{"輸出名.woff2": "來源.ttf"}，或 {"輸出名.woff2": {"src": "來源.ttf", "text": "只要這些字", "axes": {"wght": [400, 700]}}}。
依 demo 與 shared/ 實際用到的字產生 woff2 子集；"fill": "其他輸出名.woff2" 表示只補該字型缺的字。"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
BASE = Path(__file__).resolve().parent.parent

def chars(demo):
    files = [p for p in demo.iterdir() if p.suffix in {'.html', '.css', '.js'}] + [BASE / 'shared/data.js', BASE / 'shared/core.js']
    text = ''.join(p.read_text('utf-8') for p in files)
    return ''.join(sorted({c for c in text if ord(c) >= 0x20} | {chr(c) for c in range(0x20, 0x7F)} | set('，。、；：？！（）「」『』“”…—–·×−％')))

def build(job):
    src, out, text, axes, fill = job
    if fill: text = ''.join(c for c in text if ord(c) not in TTFont(fill, lazy=True).getBestCmap())
    opts = subset.Options(flavor='woff2', layout_features=['*'], drop_tables=['DSIG'], notdef_outline=True)
    font = subset.load_font(src, opts); cmap = font.getBestCmap()
    s = subset.Subsetter(opts); s.populate(text=text); s.subset(font)
    if axes: font = instancer.instantiateVariableFont(font, {k: tuple(v) if isinstance(v, list) else v for k, v in axes.items()})
    for n in font['name'].names:  # JuliaMono 是保留字型名，子集不得沿用
        if 'JuliaMono' in str(n): font['name'].setName(str(n).replace('JuliaMono', 'FH Symbols' if n.nameID != 6 else 'FHSymbols'), n.nameID, n.platformID, n.platEncID, n.langID) if n.nameID in (1, 3, 4, 6, 16) else None
    font.flavor = 'woff2'; out.parent.mkdir(exist_ok=True); font.save(str(out))
    missing = ''.join(c for c in text if ord(c) > 0x7F and ord(c) not in cmap)
    return f'{out.relative_to(BASE)} {out.stat().st_size // 1024} KB; 來源缺字 {len(missing)}: {missing[:60] or "無"}'

if __name__ == '__main__':
    src_dir = Path(sys.argv[1]); jobs = []
    for d in sys.argv[2:]:
        demo = Path(d).resolve(); text = chars(demo)
        for out, v in json.loads((demo / 'fonts.json').read_text()).items():
            v = {'src': v} if isinstance(v, str) else v
            jobs.append((str(src_dir / v['src']), demo / 'fonts' / out, v.get('text') or text, v.get('axes'), str(src_dir / v['fill']) if v.get('fill') else None))
    with ProcessPoolExecutor(max_workers=2) as ex:
        for line in ex.map(build, jobs): print(line)
