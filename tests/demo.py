"""Makes tests/demo/*.json from the demo texts of the Ghost version: python3 tests/demo.py <folder of ghost-barqiya>"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
SWAP = {
    'ar': [('لأنها مقال مميّز. اختر Feature this post في إعدادات المقال فيظهر الختم.', 'لأن المقال مثبّت في أعلى المدونة. ثبّت أي مقال من إعداداته فيظهر الختم.')],
    'en': [('because it is a featured post. Choose Feature this post in the settings of a post and the stamp appears.', 'because it is a sticky post. Stick a post to the top of the blog from its settings and the stamp appears.')],
}
MENU = {'ar': ['المحل', 'عن هذه النشرة'], 'en': ['The shop', 'About']}
ABOUT = {'ar': '<p>نشرة عن الرسائل القصيرة: من كتبها على نموذج ودفع ثمن كل كلمة، ومن يكتبها اليوم على هاتف.</p><p>تصدر برقية كل أسبوع.</p>',
         'en': '<p>A letter about short messages: the people who wrote them on a form and paid for every word, and the people who write them on a telephone today.</p><p>One telegram goes out every week.</p>'}


def blocks(html):
    html = re.sub(r'<!--.*?-->', '', html, flags=re.S)
    html = re.sub(r'<div class="kg-card kg-callout-card[^>]*>.*?<div class="kg-callout-text">(.*?)</div></div>', r'<p>\1</p>', html, flags=re.S)
    out = []
    for m in re.finditer(r'<(p|h2|h3|blockquote|ol|ul|pre|table)\b[^>]*>(.*?)</\1>|<(hr)>', html, re.S):
        tag, inside = m[1] or m[3], m[2] or ''
        if tag == 'p': out.append(f'<!-- wp:paragraph -->\n<p>{inside}</p>\n<!-- /wp:paragraph -->')
        elif tag == 'h2': out.append(f'<!-- wp:heading -->\n<h2 class="wp-block-heading">{inside}</h2>\n<!-- /wp:heading -->')
        elif tag == 'hr': out.append('<!-- wp:separator -->\n<hr class="wp-block-separator has-alpha-channel-opacity"/>\n<!-- /wp:separator -->')
        elif tag == 'blockquote': out.append(f'<!-- wp:quote -->\n<blockquote class="wp-block-quote"><!-- wp:paragraph -->\n<p>{inside}</p>\n<!-- /wp:paragraph --></blockquote>\n<!-- /wp:quote -->')
        elif tag in ('ol', 'ul'):
            items = '\n\n'.join(f'<!-- wp:list-item -->\n<li>{x}</li>\n<!-- /wp:list-item -->' for x in re.findall(r'<li>(.*?)</li>', inside, re.S))
            out.append(f'<!-- wp:list{" {" + chr(34) + "ordered" + chr(34) + ":true}" if tag == "ol" else ""} -->\n<{tag} class="wp-block-list">{items}</{tag}>\n<!-- /wp:list -->')
        elif tag == 'pre': out.append(f'<!-- wp:code -->\n<pre class="wp-block-code">{inside}</pre>\n<!-- /wp:code -->')
        elif tag == 'table': out.append('<!-- wp:table {"hasFixedLayout":false} -->\n<figure class="wp-block-table"><table>' + re.sub(r' lang="ar"', '', inside) + '</table></figure>\n<!-- /wp:table -->')
    return '\n\n'.join(out)


for lang in ('ar', 'en'):
    raw = open(f'{sys.argv[1]}/demo/{lang}.html', encoding='utf-8').read()
    head = re.search(r'<!-- site\n(.*?)-->', raw, re.S)[1]
    site = dict(l.split(': ', 1) for l in head.strip().split('\n') if not l.startswith('tag '))
    tags = {l[4:].split(': ', 1)[0]: l.split(': ', 1)[1].split(' = ', 1)[0] for l in head.strip().split('\n') if l.startswith('tag ')}
    parts = re.split(r'<!-- (post|page) (.*?)-->\n', raw.split('-->\n', 1)[1], flags=re.S)[1:]
    posts = []
    for kind, meta, html in zip(parts[::3], parts[1::3], parts[2::3]):
        first, *rest = meta.strip().split('\n')
        slug, title, tag, day, image, mark = [x.strip() for x in first.split('|')]
        more = dict(l.split(': ', 1) for l in rest)
        if kind == 'page' or slug == 'cards': continue
        for a, b in SWAP[lang]: html = html.replace(a, b)
        assert 'Ghost' not in html and 'eature this' not in html, slug
        posts.append(dict(slug=slug, title=title, tag=tags[tag], date=day, image=image, sticky=mark == 'featured', excerpt=more.get('excerpt', ''), caption=more.get('caption', ''), content=blocks(html)))
    out = dict(title=site['title'], description=site['description'], author=site['author'], bio=site['bio'].split('،')[0].split(', and')[0].rstrip('.') + '.', shop=MENU[lang][0], about=MENU[lang][1], about_text=blocks(ABOUT[lang]), posts=posts)
    os.makedirs(HERE + 'demo', exist_ok=True)
    json.dump(out, open(f'{HERE}demo/{lang}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(lang, len(posts), site['title'], out['bio'])
