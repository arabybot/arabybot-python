import json, sys, time
sys.path.insert(0, '/root/ah-growth-20261222/night17/a/qgis/ah/arabic_text_repair'); import arabic
rows = json.load(open(sys.argv[1], encoding='utf-8')); bad = 0; t = time.time()
for s, text, steps, guessed, lost in rows:
    if any(0xD800 <= ord(c) < 0xE000 for c in s): continue
    f = arabic.fix(s)
    if (f.text, [list(x) for x in f.steps]) != (text, steps) or (steps and (f.guessed, f.lost) != (guessed, lost)):
        bad += 1
        if bad < 8: print(json.dumps([s, text, steps, guessed, lost], ensure_ascii=False), '\n  ', json.dumps([f.text, f.steps, f.guessed, f.lost], ensure_ascii=False))
print(len(rows), 'texts,', bad, 'different', round(time.time() - t, 2), 's')
