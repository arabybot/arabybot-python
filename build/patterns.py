"""Writes patterns/*.php: python3 build/patterns.py
Every word goes through gettext. {{text}} is a word on the page, [[text]] one inside a block's settings."""
import os, re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
os.makedirs(ROOT + 'patterns', exist_ok=True)
P = {}


def add(slug, title, body, head=''):
    P[slug] = (title, body.strip('\n') + '\n', head)


def group(cls, inside, extra='', tag='div'):
    c = f'"className":"{cls}",' if cls and '"className"' not in extra else ''
    t = f'"tagName":"{tag}",' if tag != 'div' else ''
    return f'<!-- wp:group {{{t}{c}{extra or chr(34) + "layout" + chr(34) + ":{" + chr(34) + "type" + chr(34) + ":" + chr(34) + "default" + chr(34) + "}"}}} -->\n<{tag} class="wp-block-group{" " + cls if cls else ""}">{inside.strip(chr(10))}</{tag}>\n<!-- /wp:group -->\n'


def words(text, attrs='', cls=''):
    a = attrs or (f'{{"className":"{cls}"}}' if cls else '')
    return f'<!-- wp:paragraph{" " + a if a else ""} -->\n<p{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}>{text}</p>\n<!-- /wp:paragraph -->\n\n'


def heading(text, tape=True, level=2, size=''):
    a = ([f'"level":{level}'] if level != 2 else []) + (['"className":"is-style-tape"'] if tape else []) + ([f'"fontSize":"{size}"'] if size else [])
    c = 'wp-block-heading' + (' is-style-tape' if tape else '') + (f' has-{size}-font-size' if size else '')
    return f'<!-- wp:heading {{{",".join(a)}}} -->\n<h{level} class="{c}">{text}</h{level}>\n<!-- /wp:heading -->\n\n' if a else f'<!-- wp:heading -->\n<h{level} class="{c}">{text}</h{level}>\n<!-- /wp:heading -->\n\n'


def button(text, link, outline=False):
    a = ' {"className":"is-style-outline"}' if outline else ''
    return f'<!-- wp:button{a} -->\n<div class="wp-block-button{" is-style-outline" if outline else ""}"><a class="wp-block-button__link wp-element-button" href="{link}">{text}</a></div>\n<!-- /wp:button -->\n'


def buttons(*b): return '<!-- wp:buttons -->\n<div class="wp-block-buttons">' + '\n'.join(x.strip('\n') for x in b) + '</div>\n<!-- /wp:buttons -->\n\n'


def table(rows):
    body = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows)
    return f'<!-- wp:table -->\n<figure class="wp-block-table"><table class="has-fixed-layout"><tbody>{body}</tbody></table></figure>\n<!-- /wp:table -->\n\n'


def details(q, a): return f'<!-- wp:details -->\n<details class="wp-block-details"><summary>{q}</summary>' + words(a).strip('\n') + '</details>\n<!-- /wp:details -->\n\n'


HOME = "<?php echo esc_url( home_url( '/' ) ); ?>"
HIDDEN = ' * Inserter: no\n'
FIELDS = '<!-- wp:pattern {"slug":"barqiya/hidden-fields"} /-->\n\n'
STAMP = '<!-- wp:pattern {"slug":"barqiya/hidden-stamp"} /-->\n'
FORM = '"className":"is-style-telegram-form","layout":{"type":"default"}'
form = lambda inside: group('is-style-telegram-form', inside, FORM)
QUERY = '"query":{"perPage":10,"pages":0,"offset":0,"postType":"post","order":"desc","orderBy":"date","author":"","search":"","exclude":[],"sticky":"","inherit":true}'

add('header', 'Header', group('barqiya-top',
    group('', '<!-- wp:site-logo {"width":44,"shouldSyncIcon":false} /-->\n\n<!-- wp:site-title {"level":0} /-->', '"style":{"spacing":{"blockGap":"0.75rem"}},"layout":{"type":"flex","flexWrap":"nowrap"}') +
    '\n<!-- wp:navigation {"layout":{"type":"flex","justifyContent":"left"}} /-->\n\n<!-- wp:search {"label":"[[Search]]","showLabel":false,"buttonText":"[[Search]]","buttonPosition":"button-only","buttonUseIcon":true} /-->',
    '"align":"wide","className":"barqiya-top","layout":{"type":"flex","flexWrap":"nowrap","justifyContent":"space-between"}').replace('wp-block-group barqiya-top', 'wp-block-group alignwide barqiya-top'),
    ' * Categories: header\n * Block Types: core/template-part/header\n')
P['header'] = (P['header'][0], '<!-- wp:group {"layout":{"type":"constrained"}} -->\n<div class="wp-block-group">' + P['header'][1].strip('\n') + '</div>\n<!-- /wp:group -->\n', P['header'][2])

add('footer', 'Footer', group('barqiya-foot',
    '<!-- wp:site-title {"level":0} /-->\n\n' + words('© <?php echo esc_html( wp_date( \'Y\' ) ); ?> · <a href="<?php echo esc_url( __( \'https://wordpress.org/\', \'barqiya\' ) ); ?>">{{Powered by WordPress}}</a> · <a href="<?php echo esc_url( get_feed_link() ); ?>">{{Feed}}</a>', '{"fontSize":"small","textColor":"soft"}', 'has-soft-color has-text-color has-small-font-size'),
    '"className":"barqiya-foot","layout":{"type":"flex","orientation":"vertical","justifyContent":"center"}'), ' * Categories: footer\n * Block Types: core/template-part/footer\n')

field = lambda name, value: group('', words(f'{{{{{name}}}}}') + value)
add('hidden-fields', 'Boxes at the head of a telegram', group('barqiya-fields',
    field('From', '<!-- wp:post-author-name {"isLink":true} /-->') + '\n' + field('To', words('{{All readers}}')) + '\n' + field('Sent', '<!-- wp:post-date {"format":"j F Y"} /-->') + '\n' +
    field('Length', '<!-- wp:post-time-to-read {"displayAsRange":false,"displayMode":"words"} /-->')), HIDDEN)
add('hidden-stamp', 'Date stamp', group('barqiya-stamp', '<!-- wp:post-date {"format":"F"} /-->\n\n<!-- wp:post-date {"format":"j"} /-->\n\n<!-- wp:post-date {"format":"Y"} /-->'), HIDDEN)

ABOUT = group('barqiya-about', '<!-- wp:post-terms {"term":"category"} /-->\n\n<!-- wp:post-time-to-read {"displayAsRange":false,"displayMode":"words"} /-->', '"className":"barqiya-about","layout":{"type":"flex","flexWrap":"wrap"}')
WHEN = '<!-- wp:post-date {"format":"j M Y","className":"barqiya-when"} /-->\n\n'
LEAVES = '<!-- wp:query-pagination {"className":"barqiya-leaves","layout":{"type":"flex","justifyContent":"center"}} -->\n<!-- wp:query-pagination-previous {"label":"[[Newer]]"} /-->\n\n<!-- wp:query-pagination-numbers /-->\n\n<!-- wp:query-pagination-next {"label":"[[Older]]"} /-->\n<!-- /wp:query-pagination -->\n\n'
NONE = '<!-- wp:query-no-results -->\n' + words('{{No telegrams here yet.}}').strip('\n') + '\n<!-- /wp:query-no-results -->\n'


def register(cls, n, inside):
    return f'<!-- wp:query {{"queryId":{n},{QUERY},"className":"{cls}"}} -->\n<div class="wp-block-query {cls}"><!-- wp:post-template -->\n' + group('barqiya-entry', inside) + '<!-- /wp:post-template -->\n\n' + LEAVES + NONE.strip('\n') + '</div>\n<!-- /wp:query -->\n'


message = lambda more: group('barqiya-message', '<!-- wp:post-title {"isLink":true} /-->\n\n<!-- wp:post-excerpt {"excerptLength":26} /-->\n\n' + ABOUT + more)
side = lambda stamp: group('barqiya-side', '<!-- wp:post-featured-image {"isLink":true,"aspectRatio":"' + ('5/4' if stamp else '1') + '"} /-->\n\n' + (STAMP if stamp else ''))
add('hidden-register', 'The list of telegrams', register('barqiya-register', 2, WHEN + message('') + '\n' + side(False)), HIDDEN)
add('hidden-register-open', 'The newest telegram open, then the list', register('barqiya-register is-open', 1, FIELDS + WHEN + message('\n<!-- wp:read-more {"content":"[[Open the telegram]]"} /-->') + '\n' + side(True)), HIDDEN)

add('hidden-end', 'End of a telegram',
    words('{{END}}', '', 'is-style-end-mark') +
    group('', words('{{Filed under:}}') + '<!-- wp:post-terms {"term":"category"} /-->\n\n<!-- wp:post-terms {"term":"post_tag"} /-->', '"textColor":"soft","fontSize":"small","layout":{"type":"flex","flexWrap":"wrap"}').replace('class="wp-block-group"', 'class="wp-block-group has-soft-color has-text-color has-small-font-size"') +
    '\n' + group('barqiya-writer', '<!-- wp:avatar {"size":64} /-->\n\n' + group('', '<!-- wp:post-author-name {"isLink":true,"style":{"typography":{"fontWeight":"600"}}} /-->\n\n<!-- wp:post-author-biography {"fontSize":"small"} /-->', '"style":{"spacing":{"blockGap":"0"}},"layout":{"type":"flex","orientation":"vertical"}'), '"className":"barqiya-writer","layout":{"type":"flex","flexWrap":"nowrap"}'), HIDDEN)
add('hidden-between', 'The telegrams before and after', '<!-- wp:group {"tagName":"nav","className":"barqiya-between","ariaLabel":"[[Other telegrams]]","layout":{"type":"default"}} -->\n<nav class="wp-block-group barqiya-between" aria-label="{{=Other telegrams}}">'
    '<!-- wp:post-navigation-link {"type":"previous","label":"[[The one before]]","showTitle":true,"linkLabel":true} /-->\n\n<!-- wp:post-navigation-link {"label":"[[The one after]]","showTitle":true,"linkLabel":true} /--></nav>\n<!-- /wp:group -->\n', HIDDEN)
add('hidden-comments', 'Replies', '''<!-- wp:comments {"className":"barqiya-sheet"} -->
<div class="wp-block-comments barqiya-sheet"><!-- wp:comments-title {"level":2,"fontSize":"large"} /-->

<!-- wp:comment-template -->
''' + group('', group('', '<!-- wp:avatar {"size":40} /-->\n\n<!-- wp:comment-author-name /-->\n\n<!-- wp:comment-date /-->\n\n<!-- wp:comment-edit-link {"fontSize":"small"} /-->', '"layout":{"type":"flex","flexWrap":"wrap"}') + '\n<!-- wp:comment-content /-->\n\n<!-- wp:comment-reply-link {"fontSize":"small"} /-->', '"style":{"spacing":{"blockGap":"0.5rem","margin":{"bottom":"var:preset|spacing|40"}}}').replace('<div class="wp-block-group"><!-- wp:group', '<div class="wp-block-group" style="margin-bottom:var(--wp--preset--spacing--40)"><!-- wp:group', 1) + '''<!-- /wp:comment-template -->

<!-- wp:comments-pagination {"layout":{"type":"flex","justifyContent":"center"}} -->
<!-- wp:comments-pagination-previous /-->

<!-- wp:comments-pagination-numbers /-->

<!-- wp:comments-pagination-next /-->
<!-- /wp:comments-pagination -->

<!-- wp:post-comments-form /--></div>
<!-- /wp:comments -->
''', HIDDEN)
SEARCH = '<!-- wp:search {"label":"[[Search]]","showLabel":false,"placeholder":"[[Two or three words]]","buttonText":"[[Search]]"} /-->\n'
add('hidden-search', 'Search', SEARCH, HIDDEN)
add('hidden-404', 'Address unknown', '<!-- wp:group {"className":"barqiya-form","layout":{"type":"default"}} -->\n<div class="wp-block-group barqiya-form">' + group('barqiya-message',
    words('404', '{"textColor":"stamp","fontSize":"x-large","fontFamily":"tape"}', 'has-stamp-color has-text-color has-tape-font-family has-x-large-font-size') + heading('{{Address unknown. Returned to sender.}}', True, 1, 'xx-large') +
    words('{{The page has moved, or its address was written wrong. Search for it, or start from the first page.}}') + SEARCH + '\n' + buttons(button('{{Back to the first page}}', HOME))) + '</div>\n<!-- /wp:group -->\n', HIDDEN)

MINE = ' * Categories: barqiya{}\n * Description: {}\n * Keywords: {}\n * Viewport Width: 900\n'
add('whatsapp', 'Contact on WhatsApp', form(heading('{{Write to us on WhatsApp}}') + words('{{Send your question in one message: what you need, how many, and which city. We answer from ten in the morning to eight in the evening.}}') +
    buttons(button('{{Write on WhatsApp}}', 'https://wa.me/00000000000'), button('{{Call us}}', 'tel:+00000000000', True))), MINE.format(', contact, call-to-action', 'A card with a WhatsApp button and a phone button. Put your own number, with the country code, in place of the zeros in both links.', 'whatsapp, phone, contact, chat'))
add('opening-hours', 'Opening hours and address', form(heading('{{Opening hours}}') + table([('{{Saturday to Wednesday}}', '{{10 am to 10 pm}}'), ('{{Thursday}}', '{{10 am to midnight}}'), ('{{Friday}}', '{{2 pm to 10 pm}}')]) +
    words('{{12 Example Street, second floor, beside the post office}}')), MINE.format(', contact', 'The days, the hours and the address of a shop or an office.', 'hours, address, shop, location'))
add('announcement', 'Announcement', form(words('{{To our customers}}', '{"textColor":"stamp","fontSize":"small"}', 'has-stamp-color has-text-color has-small-font-size') + heading('{{We have moved to a larger shop}}', True, 2, 'xx-large') +
    words('{{From the first of the month you will find us two doors down, with the same telephone number and the same people.}}') + buttons(button('{{See the new address}}', '#'))), MINE.format(', banner, call-to-action', 'News in the shape of a telegram: who it is for, a title on tape, and one button.', 'news, notice, banner'))
add('price-list', 'Price list', group('is-style-sheet', heading('{{Prices}}', False) + table([('{{Small box}}', '{{12 pieces}}', '180'), ('{{Medium box}}', '{{24 pieces}}', '340'), ('{{Large box}}', '{{48 pieces}}', '640')]) + words('{{Prices include tax. Delivery in the city is free for orders of two boxes or more.}}', '{"textColor":"soft","fontSize":"small"}', 'has-soft-color has-text-color has-small-font-size'),
    '"className":"is-style-sheet","layout":{"type":"default"}'), MINE.format(', services', 'A table of products or services with their prices.', 'price, table, menu, products'))
add('questions', 'Questions and answers', group('', heading('{{Questions people ask}}', False) + details('{{How long does delivery take?}}', '{{One or two days inside the city, and three to five days elsewhere.}}') + details('{{Can I pay on delivery?}}', '{{Yes, in cash or by card. The courier carries a card reader.}}') +
    details('{{What if I want to return something?}}', '{{Send us a photograph within fourteen days, and we collect it from you.}}'), '"className":"is-style-sheet","layout":{"type":"default"}').replace('class="wp-block-group"', 'class="wp-block-group is-style-sheet"'), MINE.format(', text', 'Questions that open to show their answers.', 'faq, questions, answers, accordion'))
order = ['announcement', 'price-list', 'opening-hours', 'questions', 'whatsapp']
add('page-shop', 'A page for a small shop', '\n'.join(f'<!-- wp:pattern {{"slug":"barqiya/{s}"}} /-->\n' for s in order), ' * Categories: barqiya, page\n * Block Types: core/post-content\n * Post Types: page\n * Description: An announcement, prices, opening hours, questions and a WhatsApp card, one under the other. Use it with the template "Wide page without a title".\n * Viewport Width: 1200\n')


def php(text):
    q = lambda s: s.replace('\\', '\\\\').replace("'", "\\'")
    text = re.sub(r'\{\{=(.*?)\}\}', lambda m: f"<?php echo esc_attr__( '{q(m[1])}', 'barqiya' ); ?>", text)
    text = re.sub(r'\{\{(.*?)\}\}', lambda m: f"<?php echo esc_html__( '{q(m[1])}', 'barqiya' ); ?>", text)
    return re.sub(r'\[\[(.*?)\]\]', lambda m: f"<?php echo esc_attr__( '{q(m[1])}', 'barqiya' ); ?>", text)


for slug, (title, body, head) in P.items():
    out = f'<?php\n/**\n * Title: {title}\n * Slug: barqiya/{slug}\n{head} *\n * @package Barqiya\n */\n\n?>\n' + php(body)
    with open(f'{ROOT}patterns/{slug}.php', 'w', encoding='utf-8', newline='\n') as f: f.write(out)
print(len(P), 'patterns')
