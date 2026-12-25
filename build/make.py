"""Writes theme.json, the colour sets in styles/ and the templates, and checks the contrast of every colour set: python3 build/make.py
The patterns are written by hand in patterns/."""
import json, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
NAMES = [('base', 'Desk'), ('contrast', 'Ink'), ('sheet', 'Paper'), ('form', 'Form'), ('stamp', 'Stamp'), ('on-stamp', 'On the stamp'), ('tape', 'Tape'), ('on-tape', 'On the tape'), ('soft', 'Soft ink'), ('thin', 'Thin line')]
DAY = dict(base='#eef0f3', contrast='#16181d', sheet='#ffffff', form='#d5e6dc', stamp='#5b3cc4', tape='#ffffff', soft='#4d5662', thin='#c6ccd6')
DAY.update({'on-stamp': '#ffffff', 'on-tape': '#16181d'})
NIGHT = dict(base='#0f1116', contrast='#e9ebf0', sheet='#171a21', form='#1d2c26', stamp='#bcaaff', tape='#e8e3fa', soft='#a7afbb', thin='#303642')
NIGHT.update({'on-stamp': '#15121f', 'on-tape': '#15121f'})
SETS = {'': ('Green form, violet ink', DAY), 'rose': ('Rose form, red ink', {**DAY, 'form': '#f1dce1', 'stamp': '#a8213a'}), 'sky': ('Blue form, blue ink', {**DAY, 'form': '#d7e4f3', 'stamp': '#1d4ea6'}),
        'white': ('White form, violet ink', {**DAY, 'form': '#ffffff', 'tape': '#e9ebf0'}), 'night': ('Night shift', NIGHT)}


def light(c):
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    v = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]


def contrast(a, b):
    a, b = sorted((light(a), light(b)))
    return (b + .05) / (a + .05)


for name, (title, c) in SETS.items():
    pairs = [('contrast', x) for x in ('base', 'sheet', 'form')] + [('stamp', x) for x in ('base', 'sheet', 'form')] + [('soft', 'base'), ('soft', 'sheet'), ('on-stamp', 'stamp'), ('on-tape', 'tape'), ('base', 'contrast')]
    for a, b in pairs:
        assert contrast(c[a], c[b]) >= 4.5, (title, a, b, round(contrast(c[a], c[b]), 2))


def palette(c): return [{'slug': s, 'name': n, 'color': c[s]} for s, n in NAMES]
def colour(s): return f'var(--wp--preset--color--{s})'
def family(s): return f'var(--wp--preset--font-family--{s})'
def size(s): return f'var(--wp--preset--font-size--{s})'


ARABIC = 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+200C-200F, U+FB50-FDFF, U+FE70-FEFC'
LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-200B, U+2010-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215'
MORE = 'U+0100-0130, U+0132-0151, U+0154-02BA, U+1E00-1EFF, U+20A0-20AB, U+20AD-20C0, U+2113'


def face(fam, file, weight, marks):
    # WordPress gives every file the name of the first family in the list, so the weights of both scripts have to match
    return {'fontFamily': f'"{fam}"', 'fontStyle': 'normal', 'fontWeight': weight, 'fontDisplay': 'swap', 'unicodeRange': marks, 'src': [f'file:./assets/fonts/{file}.woff2']}


theme = {
    '$schema': 'https://schemas.wp.org/trunk/theme.json', 'version': 3, 'title': SETS[''][0],
    'settings': {
        'appearanceTools': True, 'useRootPaddingAwareAlignments': True,
        'color': {'defaultPalette': False, 'defaultGradients': False, 'defaultDuotone': False, 'palette': palette(DAY)},
        'layout': {'contentSize': '42rem', 'wideSize': '70rem'},
        'spacing': {'defaultSpacingSizes': False, 'units': ['%', 'px', 'em', 'rem', 'vh', 'vw'],
                    'spacingSizes': [{'slug': str(k), 'size': v, 'name': n} for k, v, n in ((20, '.5rem', 'Tiny'), (30, '1rem', 'Small'), (40, '1.5rem', 'Regular'), (50, 'clamp(1.6rem, 4vw, 2.6rem)', 'Large'), (60, 'clamp(2.2rem, 6vw, 4rem)', 'Huge'))]},
        'typography': {
            'fluid': True, 'defaultFontSizes': False,
            'fontSizes': [{'slug': s, 'name': n, 'size': v, 'fluid': f} for s, n, v, f in (('small', 'Small', '1rem', False), ('medium', 'Medium', '1.125rem', False), ('large', 'Large', '1.3125rem', {'min': '1.2rem', 'max': '1.3125rem'}),
                          ('x-large', 'Extra large', '1.65rem', {'min': '1.4rem', 'max': '1.65rem'}), ('xx-large', 'Headline', '2.4rem', {'min': '1.5rem', 'max': '2.4rem'}))],
            'fontFamilies': [
                {'slug': 'text', 'name': 'IBM Plex Sans, Arabic and Latin', 'fontFamily': '"IBM Plex Sans Arabic", system-ui, sans-serif', 'fontFace': [
                    face('IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-400', '400', ARABIC), face('IBM Plex Sans Arabic', 'ibm-plex-sans-arabic-600', '600 700', ARABIC),
                    face('IBM Plex Sans Arabic', 'ibm-plex-sans-latin', '400', LATIN), face('IBM Plex Sans Arabic', 'ibm-plex-sans-latin-ext', '400', MORE),
                    face('IBM Plex Sans Arabic', 'ibm-plex-sans-latin', '600 700', LATIN), face('IBM Plex Sans Arabic', 'ibm-plex-sans-latin-ext', '600 700', MORE)]},
                {'slug': 'tape', 'name': 'Kawkab Mono, IBM Plex Mono', 'fontFamily': '"Kawkab Mono", ui-monospace, "Courier New", monospace', 'fontFace': [
                    face('Kawkab Mono', 'kawkab-mono-arabic-400', '400', ARABIC), face('Kawkab Mono', 'kawkab-mono-arabic-700', '700', ARABIC),
                    face('Kawkab Mono', 'ibm-plex-mono-latin-400', '400', LATIN), face('Kawkab Mono', 'ibm-plex-mono-latin-600', '700', LATIN), face('Kawkab Mono', 'ibm-plex-mono-latin-ext-600', '700', MORE)]}]},
    },
    'styles': {
        'color': {'background': colour('base'), 'text': colour('contrast')},
        'typography': {'fontFamily': family('text'), 'fontSize': size('medium'), 'lineHeight': '1.75'},
        'spacing': {'blockGap': '1.4rem', 'padding': {'top': '0', 'right': '1.25rem', 'bottom': '0', 'left': '1.25rem'}},
        'elements': {
            'link': {'color': {'text': colour('stamp')}},
            'heading': {'typography': {'fontFamily': family('tape'), 'fontWeight': '700', 'lineHeight': '1.4'}},
            'h1': {'typography': {'fontSize': size('xx-large')}}, 'h2': {'typography': {'fontSize': size('x-large')}}, 'h3': {'typography': {'fontSize': size('large')}},
            'h4': {'typography': {'fontSize': size('medium')}}, 'h5': {'typography': {'fontSize': size('medium')}}, 'h6': {'typography': {'fontSize': size('small')}},
            'button': {'color': {'background': colour('stamp'), 'text': colour('on-stamp')}, 'border': {'radius': '0', 'width': '0'}, 'spacing': {'padding': {'top': '.65rem', 'right': '1.25rem', 'bottom': '.65rem', 'left': '1.25rem'}},
                       'typography': {'fontFamily': family('text'), 'fontSize': size('small'), 'fontWeight': '600', 'lineHeight': '1.5', 'textDecoration': 'none'},
                       ':hover': {'color': {'background': colour('contrast'), 'text': colour('base')}}, ':focus': {'color': {'background': colour('contrast'), 'text': colour('base')}}},
            'caption': {'color': {'text': colour('soft')}, 'typography': {'fontSize': size('small'), 'lineHeight': '1.7'}},
        },
        'blocks': {
            'core/site-title': {'typography': {'fontFamily': family('tape'), 'fontSize': '1.6rem', 'fontWeight': '700', 'lineHeight': '1.5'}},
            'core/site-tagline': {'color': {'text': colour('soft')}, 'typography': {'fontFamily': family('text'), 'fontSize': size('medium'), 'fontWeight': '400', 'lineHeight': '1.75', 'letterSpacing': '0'}},
            'core/navigation': {'typography': {'fontSize': size('small'), 'lineHeight': '1.7'}, 'elements': {'link': {'color': {'text': colour('contrast')}, 'typography': {'textDecoration': 'none'}, ':hover': {'color': {'text': colour('stamp')}}}}},
            'core/post-title': {'typography': {'fontSize': size('large')}},
            'core/read-more': {'color': {'background': colour('stamp'), 'text': colour('on-stamp')}, 'spacing': {'padding': {'top': '.65rem', 'right': '1.25rem', 'bottom': '.65rem', 'left': '1.25rem'}}, 'typography': {'fontSize': size('small'), 'fontWeight': '600', 'lineHeight': '1.5', 'textDecoration': 'none'}},
            'core/button': {'variations': {'outline': {'border': {'color': colour('stamp'), 'style': 'solid', 'width': '1.5px'}, 'color': {'text': colour('stamp')}, 'spacing': {'padding': {'top': '.55rem', 'right': '1.15rem', 'bottom': '.55rem', 'left': '1.15rem'}}}}},
            'core/quote': {'spacing': {'padding': {'left': '1.3rem', 'right': '1.3rem'}}},
            'core/pullquote': {'color': {'text': colour('stamp')}, 'typography': {'fontFamily': family('tape'), 'fontSize': size('large')}, 'spacing': {'padding': {'top': '1rem', 'bottom': '1rem'}}},
            'core/code': {'color': {'background': colour('base')}, 'spacing': {'padding': {'top': '1.1rem', 'right': '1.3rem', 'bottom': '1.1rem', 'left': '1.3rem'}}, 'typography': {'fontFamily': family('tape'), 'fontSize': size('small'), 'lineHeight': '1.6'}},
            'core/preformatted': {'color': {'background': colour('base')}, 'spacing': {'padding': {'top': '1.1rem', 'right': '1.3rem', 'bottom': '1.1rem', 'left': '1.3rem'}}, 'typography': {'fontSize': size('small')}},
            'core/table': {'typography': {'fontSize': '1.0625rem', 'lineHeight': '1.7'}},
            'core/post-terms': {'typography': {'fontSize': size('small')}},
            'core/comment-date': {'color': {'text': colour('soft')}, 'typography': {'fontSize': size('small')}},
            'core/comment-author-name': {'typography': {'fontWeight': '600'}},
        }},
    'templateParts': [{'area': 'header', 'name': 'header', 'title': 'Header'}, {'area': 'footer', 'name': 'footer', 'title': 'Footer'}],
    'customTemplates': [{'name': 'page-wide', 'title': 'Wide page without a title', 'postTypes': ['page']}],
}

os.makedirs(ROOT + 'styles', exist_ok=True); os.makedirs(ROOT + 'templates', exist_ok=True); os.makedirs(ROOT + 'parts', exist_ok=True)


def save(path, data):
    text = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False, indent='\t') + '\n'
    with open(ROOT + path, 'w', encoding='utf-8', newline='\n') as f: f.write(text)


save('theme.json', theme)
for name, (title, c) in SETS.items():
    if name: save(f'styles/{name}.json', {'$schema': theme['$schema'], 'version': 3, 'title': title, 'settings': {'color': {'palette': palette(c)}}})


def main(inside, width):
    a = {'tagName': 'main', 'layout': {'type': 'constrained', 'contentSize': width, 'wideSize': '70rem'}}
    return ('<!-- wp:template-part {"slug":"header","tagName":"header"} /-->\n\n<!-- wp:group ' + json.dumps(a, separators=(',', ':')) + ' -->\n<main class="wp-block-group">\n' + inside.strip('\n')
            + '\n</main>\n<!-- /wp:group -->\n\n<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->\n')


def pattern(slug): return '<!-- wp:pattern {"slug":"barqiya/' + slug + '"} /-->\n'


def head(inside, plain=True):
    c = 'barqiya-form barqiya-head' + (' is-plain' if plain else '')
    return (f'<!-- wp:group {{"className":"{c}","layout":{{"type":"default"}}}} -->\n<div class="wp-block-group {c}">' + ('' if plain else pattern('hidden-fields')) + '<!-- wp:group {"className":"barqiya-message","layout":{"type":"default"}} -->\n<div class="wp-block-group barqiya-message">'
            + inside.strip('\n') + '</div>\n<!-- /wp:group -->' + ('' if plain else '\n\n' + pattern('hidden-stamp').strip('\n')) + '</div>\n<!-- /wp:group -->\n\n')


def sheet(inside): return '<!-- wp:group {"className":"barqiya-sheet","layout":{"type":"constrained"}} -->\n<div class="wp-block-group barqiya-sheet">' + inside.strip('\n') + '</div>\n<!-- /wp:group -->\n\n'


TITLE = '<!-- wp:post-title {"level":1,"className":"is-style-tape","fontSize":"xx-large"} /-->\n\n'
LEAD = '<!-- wp:post-excerpt {"className":"barqiya-lead"} /-->\n'
IMAGE = '<!-- wp:post-featured-image {"scale":"contain"} /-->\n\n'
CONTENT = '<!-- wp:post-content {"layout":{"type":"constrained"}} /-->\n\n'
save('templates/index.html', main(pattern('hidden-register'), '70rem'))
save('templates/home.html', main('<!-- wp:site-tagline {"level":1,"className":"barqiya-motto"} /-->\n\n' + pattern('hidden-register-open'), '70rem'))
save('templates/single.html', main(head(TITLE + LEAD, False) + sheet(IMAGE + CONTENT + pattern('hidden-end')) + pattern('hidden-between') + '\n' + pattern('hidden-comments'), '54rem'))
save('templates/page.html', main(head(TITLE + LEAD) + sheet(IMAGE + CONTENT) + pattern('hidden-comments'), '54rem'))
save('templates/page-wide.html', main('<!-- wp:post-content {"layout":{"type":"constrained","contentSize":"70rem"}} /-->\n', '70rem'))
save('templates/archive.html', main(head('<!-- wp:query-title {"type":"archive","showPrefix":false,"className":"is-style-tape","fontSize":"xx-large"} /-->\n\n<!-- wp:term-description /-->\n') + pattern('hidden-register'), '70rem'))
save('templates/search.html', main(head('<!-- wp:query-title {"type":"search","fontSize":"x-large"} /-->\n\n' + pattern('hidden-search')) + pattern('hidden-register'), '70rem'))
save('templates/404.html', main(pattern('hidden-404'), '54rem'))
save('parts/header.html', pattern('header'))
save('parts/footer.html', pattern('footer'))
print('ok')
