import os, sys
sys.path.insert(0, os.environ['TRIAL'])
from common import *
import processing

GOOD = [('ميدان التحرير', 31.2357, 30.0444), ('مدينة نصر', 31.3300, 30.0626), ('المعادي', 31.2569, 29.9602), ('مصر الجديدة', 31.3260, 30.0910), ('الزمالك', 31.2194, 30.0626),
        ('شبرا', 31.2450, 30.0980), ('الدقي', 31.2110, 30.0380), ('العباسية', 31.2790, 30.0720), ('المقطم', 31.3030, 30.0110), ('حدائق القبة', 31.2880, 30.0880)]


def work(plugin):
    from arabic_text_repair import arabic, words
    g = arabic.garble
    ways = [lambda t: g(t, 'win1252'), lambda t: g(t, 'win1256'), lambda t: g(t, 'win1252', 'win1256'), lambda t: g(g(t, 'win1252'), 'win1252'), lambda t: t]
    rows = [((lon, lat), [n + 1, ways[n % 5](name), 'District %d' % (n + 1), 'شارع ٢%d' % n if n % 2 else None, n * 1.5]) for n, (name, lon, lat) in enumerate(GOOD)]
    bad = layer('Cairo districts', [field('id', QVariant.Int), field('name_ar'), field('name_en'), field('street'), field('area', QVariant.Double)], rows)
    osm()
    QgsProject.instance().addMapLayer(bad)
    iface.setActiveLayer(bad)
    before = [f.attributes() for f in bad.getFeatures()]

    # the registry, the words, the functions
    ids = sorted(a.id() for a in QgsApplication.processingRegistry().providerById('arabictextrepair').algorithms())
    check('tools', ids, ['arabictextrepair:find', 'arabictextrepair:repair'])
    print('  names:', [a.displayName() for a in QgsApplication.processingRegistry().providerById('arabictextrepair').algorithms()], [a.text() for a in plugin.actions])
    check('function', QgsExpression("repair_arabic('Ø§Ù„Ù‚Ø§Ù‡Ø±Ø©')").evaluate(), 'القاهرة')
    check('function null', QgsExpression("repair_arabic(NULL)").evaluate() in (None, NULL), True)
    check('function damaged', [QgsExpression("is_damaged_arabic('%s')" % t).evaluate() for t in ('ÇáÞÇåÑÉ', 'القاهرة', 'Paris')], [True, False, False])

    # into a new layer
    made = processing.run('arabictextrepair:repair', {'INPUT': bad, 'FIELDS': [], 'DIGITS': 0, 'NAMES': False, 'OUTPUT': 'memory:'})['OUTPUT']
    good = [[n + 1, name, 'District %d' % (n + 1), 'شارع ٢%d' % n if n % 2 else NULL, n * 1.5] for n, (name, _, _) in enumerate(GOOD)]
    check('repaired', [f.attributes() for f in made.getFeatures()], good)
    check('input untouched', [f.attributes() for f in bad.getFeatures()], before)
    check('places kept', [f.geometry().asWkt() for f in made.getFeatures()], [f.geometry().asWkt() for f in bad.getFeatures()])
    one = processing.run('arabictextrepair:repair', {'INPUT': bad, 'FIELDS': ['street'], 'DIGITS': 1, 'NAMES': False, 'OUTPUT': 'memory:'})['OUTPUT']
    check('one field', [f['street'] for f in one.getFeatures()][:4], [NULL, 'شارع 21', NULL, 'شارع 23'])
    check('others stay', [f['name_ar'] for f in one.getFeatures()], [r[1] for r in before])

    # names of fields, two of which become the same, and a layer without text
    odd = layer('odd', [field(g('الاسم', 'win1252')), field('الاسم'), field('n', QVariant.Int)], [((31, 30), [g('محمد', 'win1252'), 'سارة', 5])])
    made2 = processing.run('arabictextrepair:repair', {'INPUT': odd, 'FIELDS': [], 'DIGITS': 0, 'NAMES': True, 'OUTPUT': 'memory:'})['OUTPUT']
    check('field names', (made2.fields().names(), next(made2.getFeatures()).attributes()), (['الاسم', 'الاسم_2', 'n'], ['محمد', 'سارة', 5]))
    numbers = layer('numbers', [field('n', QVariant.Int)], [((31, 30), [5])])
    log = said('arabictextrepair:repair', {'INPUT': numbers, 'FIELDS': [], 'DIGITS': 0, 'NAMES': False, 'OUTPUT': 'memory:'})
    check('no text', words.say('no_text') in log or log, True)

    # the list of what is damaged
    found = processing.run('arabictextrepair:find', {'INPUT': bad, 'FIELDS': [], 'OUTPUT': 'memory:'})
    table = [f.attributes() for f in found['OUTPUT'].getFeatures()]
    check('found', (found['VALUES'], found['FEATURES'], len(table), [r[3] for r in table]), (8, 8, 8, [name for n, (name, _, _) in enumerate(GOOD) if n % 5 != 4]))
    for r in table[:4]:
        print('   ', r)

    # a CSV without any place, through a file
    csv = os.path.join(OUT, 'names-%s.csv' % LANG)
    open(csv, 'w', encoding='utf-8').write('id,name\n1,%s\n2,Ali\n' % g('أحمد', 'win1256'))
    plain = QgsVectorLayer('file://%s?delimiter=,&geomType=none&encoding=UTF-8' % csv, 'csv', 'delimitedtext')
    check('csv', [f['name'] for f in processing.run('arabictextrepair:repair', {'INPUT': plain, 'FIELDS': [], 'DIGITS': 0, 'NAMES': False, 'OUTPUT': 'memory:'})['OUTPUT'].getFeatures()], ['أحمد', 'Ali'])

    # while the layer is edited
    from processing.gui.AlgorithmExecutor import execute_in_place
    tool = QgsApplication.processingRegistry().createAlgorithmById('arabictextrepair:repair', {'IN_PLACE': True})
    check('in place is offered', (tool.supportInPlaceEdit(bad), tool.supportInPlaceEdit(numbers)), (True, False))
    copy = bad.clone()
    QgsProject.instance().addMapLayer(copy)
    check('active', iface.setActiveLayer(copy), True)
    copy.startEditing()
    copy.selectAll()
    ok, _ = execute_in_place(tool, {'DIGITS': 0}, feedback=QgsProcessingFeedback())
    check('in place', (ok, [f.attributes() for f in copy.getFeatures()]), (True, good))
    check('the other layer is left alone', [f.attributes() for f in bad.getFeatures()], before)
    copy.undoStack().undo()
    check('undone in one step', [f.attributes() for f in copy.getFeatures()], before)
    copy.rollBack()
    QgsProject.instance().removeMapLayer(copy.id())
    iface.setActiveLayer(bad)

    # pictures: the map before and after, the window, the table
    label(bad, '"name_ar"', '#9f1239')
    zoom((31.17, 29.945, 31.375, 30.115))
    tidy()
    shot('before')
    shot('canvas-before', iface.mapCanvas())
    label(bad, 'repair_arabic("name_ar")')
    shot('labels')
    QgsProject.instance().addMapLayer(made)
    made.setName(words.say('repaired_layer'))
    label(made, '"name_ar"')
    QgsProject.instance().layerTreeRoot().findLayer(bad.id()).setItemVisibilityChecked(False)
    zoom((31.17, 29.945, 31.375, 30.115))
    tidy()
    shot('after')
    shot('canvas-after', iface.mapCanvas())
    iface.setActiveLayer(bad)
    for act, name in zip(plugin.actions, ('repair', 'find')):
        def look(windows, name=name):
            check('window ' + name, len(windows), 1)
            print('  title:', windows[0].windowTitle())
            windows[0].resize(1180, 640)
            shot('window-' + name, windows[0])
        in_window(act, look)
    result = found['OUTPUT']
    QgsProject.instance().addMapLayer(result)
    view = iface.showAttributeTable(result)
    if view:
        view.resize(1100, 420)
        wait(1)
        for w in view.findChildren(QgsAttributeTableView):
            w.resizeColumnsToContents()
        shot('table', view)
        view.close()
    print('  QGIS words:', [QCoreApplication.translate(c, 'Edit Features In-Place') for c in ('ProcessingToolbox', 'ProcessingPlugin', 'Processing')])


run(work)
