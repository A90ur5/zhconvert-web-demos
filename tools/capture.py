#!/usr/bin/env python3
"""擷取繁化姬 API 的真實回應，寫成 shared/data.js。範例文字為自撰。用法: python3 tools/capture.py"""
import json, time, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta
from pathlib import Path
T = Path(__file__).resolve().parent
API = 'https://api.zhconvert.org'
def call(path, params=None):
    data = urllib.parse.urlencode(params).encode() if params else None
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, data, {'User-Agent': 'demo-fixture-capture'}), timeout=60) as r: d = json.load(r)
            assert d['code'] == 0, d['msg']; time.sleep(.25); return d
        except Exception as e:
            if n == 3: raise
            print('retry', e); time.sleep(3)
info = call('/service-info')
mods = {k: '0' if m['isManual'] else '-1' for k, m in info['data']['modules'].items()}
def conv(text, c, diff=1):
    d = call('/convert', dict(text=text, converter=c, modules=json.dumps(mods), diffEnable=diff, diffTemplate='JsonText', diffContextLines=1))
    x = d['data']
    return dict(text=x['text'], textFormat=x['textFormat'], usedModules=x['usedModules'], jpTextStyles=x['jpTextStyles'], execTime=d['execTime'])
META = [('article', '生活短文', 'article.txt'), ('movie', '電影字幕 SRT', 'movie.srt'), ('anime', '動畫字幕 ASS', 'anime.ass'), ('short', '一句話', 'short.txt'), ('ready', '已是台灣用語', 'ready.txt')]
SIMP = {'article', 'movie', 'anime', 'short'}
samples = []
for sid, name, f in META:
    text = (T / 'samples' / f).read_text('utf-8').rstrip('\n'); res = {}
    base = {}
    for c in info['data']['converters']:
        res[c] = conv(text, c); base[c] = res[c]['text']
    two = {}   # 官網的智慧型本地化差異比較：先用維基轉換，再本地化
    for c in ('Taiwan', 'Hongkong', 'Mars') if sid in SIMP else ('China',):
        w = 'WikiTraditional' if sid in SIMP else 'WikiSimplified'
        r = conv(base[w], c); r['base'] = w; two[c] = r
    samples.append(dict(id=sid, name=name, file=f, text=text, results=res, smart=two)); print(sid, 'ok', len(text))
now = datetime.now(timezone(timedelta(hours=8))).strftime('%Y-%m-%d %H:%M')
out = dict(capturedAt=now, serviceInfo=info['data'], revisions=info['revisions'], samples=samples)
(T.parent / 'shared/data.js').write_text('/* 由 tools/capture.py 產生：繁化姬 API 的真實回應快照，請勿手改 */\nwindow.FH_DATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n', 'utf-8')
