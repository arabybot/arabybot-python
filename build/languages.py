"""Writes languages/barqiya.pot and the Arabic translation from ar.txt: python3 build/languages.py (needs msgfmt)
The contexts are the ones WordPress asks for when it reads a pattern's head, a colour set or theme.json."""
import glob, json, os, re, subprocess, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
found = {}


def add(text, context='', where='', note=''):
    if text: found.setdefault((context, text), [[], note])[0].append(where)


head = open(ROOT + 'style.css', encoding='utf-8').read().split('*/')[0]
for field in ('Description',):
    add(re.search(rf'^{field}: (.*)$', head, re.M)[1], '', 'style.css', f'{field} of the theme')
version = re.search(r'^Version: (.*)$', head, re.M)[1]
for path in [ROOT + 'functions.php'] + sorted(glob.glob(ROOT + 'patterns/*.php')):
    name, text = path[len(ROOT):], open(path, encoding='utf-8').read()
    un = lambda s: s.replace("\\'", "'").replace('\\\\', '\\')
    for m in re.finditer(r"(?:/\* translators: (.*?) \*/\s*(?:'\w+'\s*=> )?)?\b(?:esc_html__|esc_attr__|__)\( '((?:[^'\\]|\\.)*)', 'barqiya' \)", text): add(un(m[2]), '', name, m[1] or '')
    for m in re.finditer(r"(?:/\* translators: (.*?) \*/\s*(?:'\w+'\s*=> )?)?\b_x\( '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)', 'barqiya' \)", text): add(un(m[2]), un(m[3]), name, m[1] or '')
    if name.startswith('patterns/') and 'Inserter: no' not in text:
        add(re.search(r'^ \* Title: (.*)$', text, re.M)[1], 'Pattern title', name)
        about = re.search(r'^ \* Description: (.*)$', text, re.M)
        if about: add(about[1], 'Pattern description', name)
theme = json.load(open(ROOT + 'theme.json', encoding='utf-8'))
for path in ['theme.json'] + sorted(p[len(ROOT):] for p in glob.glob(ROOT + 'styles/*.json')):
    add(json.load(open(ROOT + path, encoding='utf-8'))['title'], 'Style variation name', path)
s = theme['settings']
for x in s['color']['palette']: add(x['name'], 'Color name', 'theme.json')
for x in s['typography']['fontSizes']: add(x['name'], 'Font size name', 'theme.json')
for x in s['spacing']['spacingSizes']: add(x['name'], 'Space size name', 'theme.json')
for x in theme['templateParts']: add(x['title'], 'Template part name', 'theme.json')
for x in theme['customTemplates']: add(x['title'], 'Custom template name', 'theme.json')

arabic = {}
for line in open(ROOT + 'build/ar.txt', encoding='utf-8'):
    if ' = ' in line and not line.startswith('#'):
        a, b = line.rstrip('\n').split(' = ', 1); arabic[a] = b
missing = [k[1] for k in found if k[1] not in arabic]
extra = [a for a in arabic if a not in {k[1] for k in found}]
if missing or extra: sys.exit('not in ar.txt: ' + repr(missing) + '\nnot used: ' + repr(extra))

q = lambda t: '"' + t.replace('\\', '\\\\').replace('"', '\\"') + '"'


def write(path, language):
    out = ['msgid ""', 'msgstr ""', q('Project-Id-Version: Barqiya ' + version) + '', '"MIME-Version: 1.0\\n"', '"Content-Type: text/plain; charset=UTF-8\\n"', '"Content-Transfer-Encoding: 8bit\\n"', '"X-Domain: barqiya\\n"']
    out[2] = '"Project-Id-Version: Barqiya ' + version + '\\n"'
    if language: out += ['"Language: ar\\n"', '"Plural-Forms: nplurals=6; plural=(n==0 ? 0 : n==1 ? 1 : n==2 ? 2 : n%100>=3 && n%100<=10 ? 3 : n%100>=11 ? 4 : 5);\\n"']
    for (context, text), (where, note) in found.items():
        out += ['']
        if note: out += ['#. translators: ' + note]
        out += ['#: ' + ' '.join(dict.fromkeys(where))]
        if context: out += ['msgctxt ' + q(context)]
        out += ['msgid ' + q(text), 'msgstr ' + (q(arabic[text]) if language else '""')]
    open(path, 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')


write(ROOT + 'languages/barqiya.pot', False); write(ROOT + 'languages/ar.po', True)
subprocess.run(['msgfmt', '--check', '-o', ROOT + 'languages/ar.mo', ROOT + 'languages/ar.po'], check=True)
print(len(found), 'strings')
