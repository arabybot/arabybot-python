import json, sys
bad = []
def got(): return [json.loads(l) for l in open('/tmp/api.log')]
def is_(what, have, want):
    ok = have == want; print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else ': got %r wanted %r' % (have, want)))
    if not ok: bad.append(what)
def new(n): return [(d.get('to'), d.get('template'), [v.rsplit(', ', 1)[0] for v in d.get('variables', [])], d.get('key ok')) for d in got()[n:]]
def end(): print('ALL OK' if not bad else 'SOME FAILED: ' + '; '.join(bad)); sys.exit(bool(bad))
