"""The matching rules of the R package 'arabicnames', in Python: learns the cost tables from the CSV, tests them on names
that were left out, and writes ../R/costs.R and ../tests/reference.csv.   python3 model.py arabic-name-spellings.csv"""
import csv, re, unicodedata, itertools, collections, random, math, bisect, sys
R = list(csv.DictReader(open(sys.argv[1], encoding='utf-8-sig')))
V = 'aeiouEO'
MARKS = '[\u064b-\u065f\u0670\u0640]'
ART = r'^(al|el|ul|as|es|ar|er|an|en|at|et|ad|ed|az|ez|ash|esh|ach|ech) (?=[a-z]{2})'
ALIAS = {'mhd': 'mohamad', 'mohd': 'mohamad', 'mhmd': 'mohamad', 'muhd': 'mohamad'}
DI = [('sch', 'S'), ('tch', 'C'), ('sh', 'S'), ('ch', 'c'), ('kh', 'x'), ('gh', 'G'), ('dj', 'j'), ('th', 'T'), ('dh', 'D'), ('ph', 'f'),
      ('ck', 'k'), ('cq', 'k'), ('ou', 'u'), ('oo', 'u'), ('ee', 'i'), ('ei', 'E'), ('ai', 'E'), ('ay', 'E'), ('ey', 'E'), ('au', 'O'), ('aw', 'O'), ('ow', 'O')]

def fold(s):
    s = s.lower().replace('\u0131', 'i').replace('\u00f8', 'o').replace('\u00df', 'ss')
    return ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))
def one(s): return re.sub(r'(.)\1+', r'\1', s)
def cons(s): return re.sub('[aeiouy]', '', s)
def sounds(t):
    if 'ch' not in t: t = re.sub('c(?=[eiy])', 's', t)
    t = re.sub('^ou(?=[aei])', 'w', t); t = re.sub('(?<=[^ou])ou(?=[aei])', 'w', t); t = re.sub('gu(?=[aei])', 'g', t)
    for a, b in DI: t = t.replace(a, b)
    t = one(t).replace('p', 'b')
    t = re.sub('i(?=[auo])', 'y', t); t = re.sub('(?<=[aeiouEO])y(?=[aeiou])', 'Y', t); t = re.sub('^y(?=[aeiou])', 'Y', t)
    t = t.replace('y', 'i').replace('Y', 'y')
    if len(t) > 3: t = re.sub('(?<=[^u])[he]$', '', t)
    return one(t)
def latin(s):
    s = re.sub('[^a-z ]', '', re.sub('[-_.]', ' ', fold(s))); s = re.sub(' +', ' ', s).strip()
    s = re.sub(ART, '', s); t = s.replace(' ', ''); t = ALIAS.get(t, t)
    if re.search('^abd[aeiou]*l+[ae]*h?$', t): return 'abdala'
    m = re.search(r'^abd[aeiou]*(l|([dnrstz])(?=\2))(?=[a-z]{3})', t)
    if m: return 'abd' + sounds(t[m.end():])
    if re.search('^[ae]l[a-z]{4}', t) and len(cons(t[2:])) >= 2: t = t[2:]
    elif re.search(r'^e([dnrstz])\1[a-z]{2}', t) and not re.search('^ezz[ae]*l?d', t): t = t[2:]
    m = re.search('^([a-z]{2,}?)[aeiou]*l?d+(i|ee|ei|y)ne?$', t)
    if m and len(cons(m[1])) >= 1: return sounds(m[1]) + 'din'
    return sounds(t)
def bare(a): return re.sub('^\u0627\u0644(?=..)', '', a)
def norm(a):
    a = re.sub(MARKS, '', a); a = a.translate(str.maketrans('\u0623\u0625\u0622\u0671\u0649\u0626\u0624', '\u0627\u0627\u0627\u0627\u064a\u064a\u0648'))
    return re.sub('[\u0621 -]', '', a)
AF = '\u0627\u0628\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0639\u063a\u0641\u0642\u0643\u0644\u0645\u0646\u0647\u0648\u064a\u0629\u06af\u067e\u0686\u06a4\u0698'
AT = 'abtTjhxdDrzsSsDtDAGfqklmnhwyhgbcvj'
def arabic(a):
    a = re.sub('\u0649$', '\u0627', re.sub(MARKS, '', a)); t = norm(a)
    if re.search('^\u0639\u0628\u062f\u0627\u0644\u0644[\u0627\u0647]*$', t): return 'abdala'
    if re.search('^\u0639\u0628\u062f\u0627\u0644.', t): t = '\u0639\u0628\u062f' + t[5:]
    else: t = bare(t)
    if len(t) > 5: t = re.sub('(\u0627?\u0644)?\u062f\u064a\u0646$', '\u062f\u064a\u0646', t)
    t = re.sub('\u0629$', '', t); o = ''.join(dict(zip(AF, AT)).get(c, '') for c in t)
    return 'abd' + o[3:] if o.startswith('Abd') and len(o) > 5 else o
def sid(a):  # which name a spelling stands for: the article does not count
    t = norm(a); return '\u0639\u0628\u062f' + t[5:] if re.search('^\u0639\u0628\u062f\u0627\u0644.', t) and not re.search('^\u0639\u0628\u062f\u0627\u0644\u0644[\u0627\u0647]*$', t) else bare(t)
def align(a, b, C, bt=False):
    n, m = len(a), len(b); D = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1): D[i][0] = D[i - 1][0] + C[a[i - 1] + '-']
    for j in range(1, m + 1): D[0][j] = D[0][j - 1] + C[b[j - 1] + '-']
    k = lambda x, y: 0 if x == y else C[min(x, y) + max(x, y)]
    for i in range(1, n + 1):
        for j in range(1, m + 1): D[i][j] = min(D[i - 1][j - 1] + k(a[i - 1], b[j - 1]), D[i - 1][j] + C[a[i - 1] + '-'], D[i][j - 1] + C[b[j - 1] + '-'])
    if not bt: return D[n][m]
    i, j, o = n, m, []
    while i or j:
        if i and j and abs(D[i][j] - D[i - 1][j - 1] - k(a[i - 1], b[j - 1])) < 1e-9:
            x, y = a[i - 1], b[j - 1]; o.append(min(x, y) + max(x, y)); i -= 1; j -= 1
        elif i and abs(D[i][j] - D[i - 1][j] - C[a[i - 1] + '-']) < 1e-9: o.append(a[i - 1] + '-'); i -= 1
        else: o.append(b[j - 1] + '-'); j -= 1
    return o
def init(sy, cross=False):
    C = {}
    for x in sy:
        C[x + '-'] = (0.4 if cross else 0.7) if x in V + 'A' else 2.0
        for y in sy:
            if x < y: C[x + y] = 0.8 if x in V and y in V else (2.2 if (x in V) == (y in V) else 3.0)
    return C
def train(P, N, C0, it=4, K=12):
    C = dict(C0)
    for _ in range(it):
        cp = collections.Counter(o for a, b in P for o in align(a, b, C, True)); cn = collections.Counter(o for a, b in N for o in align(a, b, C, True))
        tp, tn = sum(cp.values()), sum(cn.values())
        for k in C:
            rp = 2e-3; rn = rp * math.exp(C0[k] - .6)
            C[k] = round(min(4, max(0.05, math.log((cn[k] / tn * 1000 + K * rn) / (cp[k] / tp * 1000 + K * rp)) + 0.6)), 2)
    return C
def dist(a, b, C): return align(a, b, C) / (0.5 * (len(a) + len(b))) ** 0.5
def best(p, n):
    p, n = sorted(p), sorted(n); B = []
    for t in sorted(set(round(x, 2) for x in p)):
        r = bisect.bisect_right(p, t); q = bisect.bisect_right(n, t); B.append((t, r / len(p), r / (r + q)))
    return max(B, key=lambda x: 2 * x[1] * x[2] / (x[1] + x[2]))
def at(p, n, t): r = sum(x <= t for x in p); q = sum(x <= t for x in n); return r / len(p), r / (r + q)
def slope(p, n, t):  # logistic curve through 0.5 at t
    return min((sum(math.log(1 + math.exp(k * (x - t))) for x in p) / len(p) + sum(math.log(1 + math.exp(-k * (x - t))) for x in n) / len(n), k) for k in [i / 10 for i in range(5, 60)])[1]

RW = [r for r in R if int(r['people']) >= 2]; W = collections.defaultdict(set)
for r in RW: W[r['latin']].add(sid(r['arabic']))
S = {l: latin(l) for l in W}; S = {l: s for l, s in S.items() if s}; A = {r['arabic']: arabic(r['arabic']) for r in RW}
def same(X, rnd):
    by = collections.defaultdict(list); [by[a].append(l) for l in X for a in sorted(W[l])]
    P = {(min(a, b), max(a, b)) for v in by.values() for a, b in itertools.combinations(v, 2)}; B = collections.defaultdict(list); N = set()
    [B[''.join(c for c in S[l] if c not in V)[:2]].append(l) for l in X]
    for v in B.values():
        c = [(min(a, b), max(a, b)) for a, b in itertools.combinations(v, 2) if not W[a] & W[b]]; N |= set(rnd.sample(c, min(len(c), 4 * len(v))))
    return sorted(P), sorted(N)
def cross(X, rnd):
    P = [(r['arabic'], r['latin']) for r in X]; B = collections.defaultdict(list); N = set(); f = lambda l: ''.join(c for c in S[l] if c not in V)[:1]
    [B[f(l)].append(a) for a, l in P]
    for a, l in P:
        for _ in range(3):
            o = rnd.choice(B[f(l)])
            if sid(o) not in W[l]: N.add((o, l))
    return P, sorted(N)
def soundex(s):
    s = re.sub('[^a-z]', '', fold(s)); m = dict(zip('bfpvcgjkqsxzdtlmnr', '111122222222334556')); o = s[0]; p = m.get(s[0], '')
    for c in s[1:]:
        d = m.get(c, '')
        if d and d != p: o += d
        if c not in 'hw': p = d
    return (o + '000')[:4]
def lev(a, b):
    a, b = fold(a), fold(b); d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(len(a), len(b))
if __name__ == '__main__':
    names = sorted({a for v in W.values() for a in v}); sy = sorted({c for s in S.values() for c in s}); sy2 = sorted(set(sy) | {c for s in A.values() for c in s}); out = []
    for seed in (1, 2):
        rnd = random.Random(seed); rnd.shuffle(names); tr = set(names[:len(names) // 2]); side = lambda l: {a in tr for a in W[l]}
        P, N = same([l for l in S if side(l) == {True}], rnd); P2, N2 = same([l for l in S if side(l) == {False}], rnd)
        q = lambda X: [(S[a], S[b]) for a, b in X]; C = train(q(P), q(N), init(sy)); d = lambda X, C: [dist(a, b, C) for a, b in X]
        t = best(d(q(P), C), d(q(N), C))[0]; r = at(d(q(P2), C), d(q(N2), C), t); lp = [lev(a, b) for a, b in P2]; ln = [lev(a, b) for a, b in N2]; e = best(lp, ln)
        sp = sum(soundex(a) == soundex(b) for a, b in P2); sn = sum(soundex(a) == soundex(b) for a, b in N2)
        X = [r for r in RW if r['latin'] in S and A[r['arabic']]]; q2 = lambda X: [(A[a], S[b]) for a, b in X]
        CP, CN = cross([r for r in X if sid(r['arabic']) in tr], rnd); EP, EN = cross([r for r in X if sid(r['arabic']) not in tr], rnd)
        XC = train(q2(CP), q2(CN), init(sy2, True)); t2 = best(d(q2(CP), XC), d(q2(CN), XC))[0]; r2 = at(d(q2(EP), XC), d(q2(EN), XC), t2)
        print(f'split {seed}, names left out: {len(P2)} pairs same, {len(N2)} different | rules at {t}: recall {r[0]:.3f} precision {r[1]:.3f} | edit distance, its best cut: {e[1]:.3f} {e[2]:.3f} | Soundex {sp/len(P2):.3f} {sp/(sp+sn):.3f} | Arabic-Latin at {t2}: {r2[0]:.3f} {r2[1]:.3f} ({len(EP)}/{len(EN)})')
    rnd = random.Random(1); P, N = same(sorted(S), rnd); q = lambda X: [(S[a], S[b]) for a, b in X]; C = train(q(P), q(N), init(sy)); t = best(d(q(P), C), d(q(N), C))[0]; k = slope(d(q(P), C), d(q(N), C), t)
    X = [r for r in RW if r['latin'] in S and A[r['arabic']]]; CP, CN = cross(X, rnd); XC = train(q2(CP), q2(CN), init(sy2, True)); t2 = best(d(q2(CP), XC), d(q2(CN), XC))[0]; k2 = slope(d(q2(CP), XC), d(q2(CN), XC), t2)
    print('final cuts', t, k, t2, k2, 'symbols', ''.join(sy2))
    def table(C, sy, name):
        L = [f'{name} <- c(']
        for i, x in enumerate(sy): L.append('  ' + ', '.join(['%.2f' % C[x + '-']] + ['%.2f' % (0 if x == y else C.get(min(x, y) + max(x, y), 4)) for y in sy]) + (',' if i + 1 < len(sy) else ''))
        return L + [')']
    for c in (C, XC):
        for i, x in enumerate(sy2):
            c.setdefault(x + '-', 4.0)
            for y in sy2[i + 1:]: c.setdefault(min(x, y) + max(x, y), 4.0)
    open('../R/costs.R', 'w').write('\n'.join(['# Written by data-raw/model.py. One row per sound: the cost of leaving it out, then the cost of reading it as each other sound.',
        f'symbols <- "{"".join(sy2)}"', f'cut_latin <- c(at = {t}, slope = {k})', f'cut_cross <- c(at = {t2}, slope = {k2})'] + table(C, sy2, 'cost_latin') + table(XC, sy2, 'cost_cross')) + '\n')
    rnd = random.Random(9); f = csv.writer(open('../tests/reference.csv', 'w', encoding='utf-8', newline='')); f.writerow(['x', 'y', 'sounds_x', 'sounds_y', 'similarity'])
    sim = lambda a, b, C, t, k: 1 / (1 + math.exp(k * (dist(a, b, C) - t)))
    for a, b in rnd.sample(P, 150) + rnd.sample(N, 150): f.writerow([a, b, S[a], S[b], '%.4f' % sim(S[a], S[b], C, t, k)])
    for a, b in rnd.sample(CP, 100) + rnd.sample(CN, 100): f.writerow([a, b, A[a], S[b], '%.4f' % sim(A[a], S[b], XC, t2, k2)])
