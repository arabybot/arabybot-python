import os, sys
sys.path.insert(0, os.environ['TRIAL'])
from common import *
import processing
from urllib.parse import quote

try:
    from qgis.PyQt.QtGui import QAction
except ImportError:
    from qgis.PyQt.QtWidgets import QAction

SHOPS = [('Al Noor Pharmacy', '0100 123 4567', 31.2357, 30.0444, 'A-101'), ('Nile Bookshop', '+20 100 123 4567', 31.2194, 30.0626, 'A-102'),
         ('Heliopolis Flowers', '٠١٠٠١٢٣٤٥٦٧', 31.3260, 30.0910, 'A-103'), ('Maadi Bakery', '0100123456', 31.2569, 29.9602, 'A-104'),
         ('Mokattam Repairs', None, 31.3030, 30.0110, 'A-105'), ('Riyadh Office', '00966 51 234 5678', 31.2880, 30.0720, 'A-106')]


def work(plugin):
    import whatsapp_links.windows as windows
    import whatsapp_links.words as words
    rows = [((lon, lat), [name, phone, order]) for name, phone, lon, lat, order in SHOPS]
    shops = layer('Shops', [field('name'), field('phone'), field('order_no')], rows)
    osm()
    QgsProject.instance().addMapLayer(shops)
    iface.setActiveLayer(shops)
    shops.setDisplayExpression('"name"')
    check('tools', [a.id() for a in QgsApplication.processingRegistry().providerById('whatsapplinks').algorithms()], ['whatsapplinks:addlinks'])
    print('  names:', [a.text() for a in plugin.actions], words.say('add'))

    def tool(**more):
        given = {'INPUT': shops, 'PHONE': 'phone', 'COUNTRY': 'EG', 'MESSAGE': '', 'MAP': 0, 'OUTPUT': 'memory:'}
        given.update(more)
        return [f.attributes() for f in processing.run('whatsapplinks:addlinks', given)['OUTPUT'].getFeatures()]

    # the tool
    plain = tool()
    check('links', [r[3] for r in plain], ['https://wa.me/201001234567'] * 3 + [NULL, NULL, 'https://wa.me/966512345678'])
    check('reasons', [r[4] for r in plain], [NULL, NULL, NULL, words.say('not_in_country', country=words.country_name('EG')), words.say('empty'), NULL])
    full = tool(COUNTRY='مصر', MESSAGE='Hello [% "name" %], order [% "order_no" %]', MAP=1)
    check('message', full[0][3], 'https://wa.me/201001234567?text=Hello%20Al%20Noor%20Pharmacy%2C%20order%20A-101%0Ahttps%3A%2F%2Fmaps.google.com%2F%3Fq%3D30.044400%2C31.235700')
    check('no country', [r[3] for r in tool(COUNTRY='')], [NULL, 'https://wa.me/201001234567', NULL, NULL, NULL, 'https://wa.me/966512345678'])
    log = said('whatsapplinks:addlinks', {'INPUT': shops, 'PHONE': 'phone', 'COUNTRY': 'Atlantis', 'MESSAGE': '', 'MAP': 0, 'OUTPUT': 'memory:'})
    check('wrong country', words.say('country_unknown', country='Atlantis') in log or log, True)
    metric = processing.run('native:reprojectlayer', {'INPUT': shops, 'TARGET_CRS': 'EPSG:32636', 'OUTPUT': 'memory:'})['OUTPUT']
    other = processing.run('whatsapplinks:addlinks', {'INPUT': metric, 'PHONE': 'phone', 'COUNTRY': 'EG', 'MESSAGE': '', 'MAP': 2, 'OUTPUT': 'memory:'})['OUTPUT']
    check('other system', next(other.getFeatures())['whatsapp'], 'https://wa.me/201001234567?text=https%3A%2F%2Fwww.openstreetmap.org%2F%3Fmlat%3D30.044400%26mlon%3D31.235700%23map%3D17%2F30.044400%2F31.235700')
    twice = processing.run('whatsapplinks:addlinks', {'INPUT': other, 'PHONE': 'phone', 'COUNTRY': 'EG', 'MESSAGE': '', 'MAP': 0, 'OUTPUT': 'memory:'})['OUTPUT']
    check('names are free', twice.fields().names()[-4:], ['whatsapp', 'whatsapp_note', 'whatsapp_2', 'whatsapp_note_2'])
    digits = layer('digits', [field('tel', QVariant.LongLong), field('real', QVariant.Double)], [((None, None), [201001234567, 1001234567.0])])
    check('numbers', [[f['whatsapp'] for f in processing.run('whatsapplinks:addlinks', {'INPUT': digits, 'PHONE': p, 'COUNTRY': 'EG', 'MESSAGE': '', 'MAP': 1, 'OUTPUT': 'memory:'})['OUTPUT'].getFeatures()] for p in ('tel', 'real')],
          [['https://wa.me/201001234567']] * 2)

    # the functions
    def value(text, on=None, feature=None):
        context = QgsExpressionContext(QgsExpressionContextUtils.globalProjectLayerScopes(on or shops))
        if feature is not None:
            context.setFeature(feature)
        expression = QgsExpression(text)
        got = expression.evaluate(context)
        return got if not expression.hasEvalError() else 'error: ' + expression.evalErrorString()

    check('function link', value("whatsapp_link('0100 123 4567', 'EG', 'Hi')"), 'https://wa.me/201001234567?text=Hi')
    check('function number', value("whatsapp_number('+966 51 234 5678')"), '966512345678')
    check('function null', [value("whatsapp_link('12', 'EG')") in (None, NULL), value('whatsapp_number(NULL)') in (None, NULL)], [True, True])
    check('function wrong country', value("whatsapp_link('0100 123 4567', 'Atlantis')"), 'error: ' + words.say('country_unknown', country='Atlantis'))
    check('function place', value('map_link($geometry)', metric, next(metric.getFeatures())), 'https://maps.google.com/?q=30.044400,31.235700')
    check('function osm', value("map_link(make_point(31.5, 30.5), 'osm', 'EPSG:4326')"), 'https://www.openstreetmap.org/?mlat=30.500000&mlon=31.500000#map=17/30.500000/31.500000')
    lines = QgsGeometry.fromWkt('LineString(31 30, 33 30)'), QgsGeometry.fromWkt('Polygon((31 30, 32 30, 32 31, 31 31, 31 30))')
    from whatsapp_links import places
    check('lines and areas', [tuple(round(n, 3) for n in places.of_geometry(g, places.transform('EPSG:4326'))) for g in lines], [(30.0, 32.0), (30.5, 31.5)])
    check('empty geometry', places.of_geometry(QgsGeometry(), places.transform('EPSG:4326')), None)

    # the action
    opened = []

    class Desktop:
        @staticmethod
        def openUrl(url):
            opened.append(bytes(url.toEncoded()).decode())
            return True

    windows.QDesktopServices = Desktop
    button = iface.mainWindow().findChild(QAction, 'mActionFeatureAction')
    print('  QGIS button:', button.text() if button else None)
    asked = windows.AddAction(shops, button.text(), iface.mainWindow())
    check('phone field is guessed', asked.phone.currentField(), 'phone')
    asked.country.setCurrentIndex(asked.country.findData('EG'))
    asked.text.setPlainText('')
    hello = {'ar': 'مرحبًا، بخصوص الطلب ', 'fr': "Bonjour, c'est pour la commande "}.get(LANG, "Hello, it's about order ")
    asked.text.insertPlainText(hello)
    asked.insert.menu().actions()[2].trigger()
    asked.service.setCurrentIndex(1)
    check('command', asked.command(), "[% whatsapp_link(\"phone\", 'EG', '" + hello.replace("'", "''") + "' || coalesce(\"order_no\", '') || '\\n' || coalesce(map_link($geometry, 'google'), '')) %]")
    asked.show()
    shot('window-action', asked)
    asked.write()
    asked.write()
    actions = shops.actions().actions()
    check('one action', [a.name() for a in actions], [words.say('action_name')])
    first = next(shops.getFeatures())
    context = QgsExpressionContext(QgsExpressionContextUtils.globalProjectLayerScopes(shops))
    context.setFeature(first)
    check('action address', QgsExpression.replaceExpressionText(actions[0].command(), context), 'https://wa.me/201001234567?text=' + quote(hello + 'A-101\nhttps://maps.google.com/?q=30.044400,31.235700', safe=''))
    asked.close()

    # the names that QGIS itself gives to what our guide mentions
    print('  QGIS names', json.dumps({name: thing.title() if hasattr(thing, 'title') else thing.text() for name, thing in {
        'web': iface.webMenu(), 'vector': iface.vectorMenu(), 'plugins': iface.pluginMenu(), 'edit': iface.actionToggleEditing(), 'feature action': iface.actionFeatureAction(),
        'layer properties': iface.actionLayerProperties(), 'manage': iface.actionManagePlugins(), 'table': iface.actionOpenTable(), 'undo': iface.mainWindow().findChild(QAction, 'mActionUndo') or iface.actionToggleEditing()}.items()}, ensure_ascii=False))
    print('  QGIS words', json.dumps([QApplication.translate(where, word) for where, word in (('ProcessingPlugin', 'Processing Toolbox'), ('ProcessingToolbox', 'Processing Toolbox'), ('QgsVectorLayerPropertiesBase', 'Actions'), ('QgsVectorLayerPropertiesBase', 'Source'), ('QgsVectorLayerPropertiesBase', 'Data source encoding'), ('QgsPluginManagerBase', 'Installed'), ('QgisApp', 'Layers'), ('QgisApp', 'Attribute Table'))], ensure_ascii=False))

    # a click on the map
    label(shops, '"name"', '#5b21b6')
    zoom((31.17, 29.945, 31.375, 30.115))
    canvas = iface.mapCanvas()
    tidy()
    # the map alone, for the page on our site, and where the six places stand on it
    tree = QgsProject.instance().layerTreeRoot().findLayer(shops.id())
    tree.setItemVisibilityChecked(False)
    zoom((31.17, 29.945, 31.375, 30.115))
    shot('canvas-bare', canvas)
    pins = [canvas.getCoordinateTransform().transform(QgsCoordinateTransform(QgsCoordinateReferenceSystem('EPSG:4326'), QgsProject.instance().crs(), QgsProject.instance()).transform(QgsPointXY(s[2], s[3]))) for s in SHOPS]
    print('  PINS', json.dumps([canvas.width(), canvas.height()] + [[round(p.x(), 1), round(p.y(), 1)] for p in pins]))
    tree.setItemVisibilityChecked(True)
    zoom((31.17, 29.945, 31.375, 30.115))
    plugin.actions[0].trigger()
    check('map tool', canvas.mapTool() is plugin.tool, True)
    change = QgsCoordinateTransform(QgsCoordinateReferenceSystem('EPSG:4326'), QgsProject.instance().crs(), QgsProject.instance())

    def click(lon, lat):
        at = canvas.getCoordinateTransform().transform(change.transform(QgsPointXY(lon, lat)))
        event = QgsMapMouseEvent(canvas, QEvent.Type.MouseButtonRelease, QPoint(int(round(at.x())), int(round(at.y()))), Qt.MouseButton.LeftButton)
        plugin.tool.canvasReleaseEvent(event)
        wait(1)

    click(31.2357, 30.0444)
    window = plugin.window
    check('window', (window.isVisible(), window.name.text(), window.message()), (True, 'Al Noor Pharmacy', 'Al Noor Pharmacy\nhttps://maps.google.com/?q=30.044400,31.235700'))
    window.note.setText({'ar': 'الدور الثالث', 'fr': 'Troisième étage'}.get(LANG, 'Third floor, blue door'))
    window.open_chat()
    check('open without a number', opened[-1].startswith('https://wa.me/?text=Al%20Noor%20Pharmacy%0A'), True)
    window.to.setText('0100 123 4567')
    window.country.setCurrentIndex(0)
    check('needs a country', (window.open_button.isEnabled(), window.trouble.text()), (False, words.say('country_missing')))
    window.country.setCurrentIndex(window.country.findData('EG'))
    check('number is fine', (window.open_button.isEnabled(), window.trouble.isVisible()), (True, False))
    window.open_chat()
    check('open with a number', opened[-1].startswith('https://wa.me/201001234567?text=Al%20Noor%20Pharmacy%0A'), True)
    window.copy()
    check('copied', QgsApplication.clipboard().text(), window.message())
    wait(2)
    shot('window-share', window)
    window.move(980, 240)
    # both windows in one picture: the screen itself
    screen = QApplication.primaryScreen()
    wait(1)
    screen.grabWindow(0).save(os.path.join(OUT, 'map-' + LANG + '.png'))
    click(31.20, 30.10)
    there = [float(n) for n in window.message().split('\n')[-1].split('?q=')[1].split(',')]
    check('an empty place', (abs(there[0] - 30.10) < 0.0005, abs(there[1] - 31.20) < 0.0005), (True, True))
    check('name is cleared', window.name.text(), '')
    window.close()

    # the window of the tool
    def look(windows):
        check('tool window', len(windows), 1)
        print('  title:', windows[0].windowTitle())
        windows[0].resize(1180, 640)
        shot('window-add', windows[0])
    in_window(plugin.actions[1], look)
    result = processing.run('whatsapplinks:addlinks', {'INPUT': shops, 'PHONE': 'phone', 'COUNTRY': 'EG', 'MESSAGE': 'Hello [% "name" %]', 'MAP': 0, 'OUTPUT': 'memory:'})['OUTPUT']
    result.setName(words.say('output'))
    QgsProject.instance().addMapLayer(result)
    view = iface.showAttributeTable(result)
    if view:
        view.resize(1250, 380)
        wait(1)
        for w in view.findChildren(QgsAttributeTableView):
            w.resizeColumnsToContents()
        shot('table', view)
        view.close()


run(work)
