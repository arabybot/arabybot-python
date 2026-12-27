"""Runs inside a real QGIS window (qgis --code): loads the plugin, drives it and writes what happened."""
import json, os, sys, time, traceback
import qgis.utils
from qgis.core import *
from qgis.gui import *
from qgis.PyQt.QtCore import QCoreApplication, QEvent, QPoint, QSettings, QTimer, Qt, QVariant
from qgis.PyQt.QtGui import QColor
from qgis.PyQt.QtWidgets import QAction, QApplication, QDialog, QLabel
from qgis.utils import iface

OUT, NAME, LANG = os.environ['OUT'], os.environ['PLUGIN'], os.environ['UI']
failed, passed = [], [0]


def check(what, got, want=True):
    if got == want:
        passed[0] += 1
    else:
        failed.append(what)
        print('  FAILED', what, '\n    got ', repr(got)[:700], '\n    want', repr(want)[:700], flush=True)


def wait(seconds):
    end = time.time() + seconds
    while time.time() < end:
        QCoreApplication.processEvents()
        time.sleep(0.02)


def shot(name, widget=None):
    wait(0.8)
    path = os.path.join(OUT, name + '-' + LANG + '.png')
    (widget or iface.mainWindow()).grab().save(path)
    if name.startswith('canvas-'):
        check('a map is in the picture ' + name, os.path.getsize(path) > 300000)


def tidy():
    """Nothing in the pictures that does not belong there"""
    iface.messageBar().clearWidgets()
    for one in QgsProject.instance().mapLayers().values():
        if isinstance(one, QgsVectorLayer):
            one.removeSelection()


def dialogs():
    return [w for w in QApplication.topLevelWidgets() if isinstance(w, QDialog) and w.isVisible()]


def in_window(action, do):
    """Opens a window that holds everything up until it is closed: `do` gets the windows from a timer, then they are closed"""
    seen = []

    def later():
        found = dialogs()
        try:
            do(found)
        except BaseException:
            failed.append('window')
            traceback.print_exc()
        for one in found:
            one.close()
        seen.append(1)

    QTimer.singleShot(3000, later)
    action.trigger()
    end = time.time() + 20
    while not seen and time.time() < end:
        wait(0.1)
    check('window came', len(seen), 1)


def said(name, given):
    """What an algorithm writes into its log when it refuses"""
    log = QgsProcessingFeedback(False)
    import processing
    try:
        processing.run(name, given, feedback=log)
        return 'it ran'
    except QgsProcessingException as error:
        return log.textLog() + str(error)


def field(name, kind=QVariant.String):
    return QgsField(name, kind)


def layer(name, fields, rows, crs='EPSG:4326'):
    made = QgsVectorLayer('Point?crs=' + crs, name, 'memory')
    made.dataProvider().addAttributes(fields)
    made.updateFields()
    for (lon, lat), values in rows:
        one = QgsFeature(made.fields())
        if lon is not None:
            one.setGeometry(QgsGeometry.fromPointXY(QgsPointXY(lon, lat)))
        one.setAttributes(values)
        assert made.dataProvider().addFeatures([one])[0]
    made.updateExtents()
    return made


def osm():
    base = QgsRasterLayer('type=xyz&url=https://tile.openstreetmap.org/%7Bz%7D/%7Bx%7D/%7By%7D.png&zmin=0&zmax=19', 'OpenStreetMap', 'wms')
    QgsProject.instance().addMapLayer(base)
    return base


def label(target, expression, color='#0f3d44', size=11):
    fmt = QgsTextFormat()
    fmt.setSize(size)
    fmt.setColor(QColor(color))
    halo = QgsTextBufferSettings()
    halo.setEnabled(True)
    halo.setSize(1.2)
    fmt.setBuffer(halo)
    settings = QgsPalLayerSettings()
    settings.setFormat(fmt)
    settings.fieldName, settings.isExpression = expression, True
    target.setLabeling(QgsVectorLayerSimpleLabeling(settings))
    target.setLabelsEnabled(True)
    target.renderer().setSymbol(QgsMarkerSymbol.createSimple({'name': 'circle', 'color': color, 'outline_color': 'white', 'size': '3.6'}))
    target.triggerRepaint()


def zoom(box):
    """QGIS takes the reference system of the first layer a moment after that layer came in, and moves the view with it: so both are set until they stay"""
    canvas = iface.mapCanvas()
    wanted = QgsCoordinateReferenceSystem('EPSG:3857')
    for turn in range(8):
        wait(1)
        QgsProject.instance().setCrs(wanted)
        canvas.setDestinationCrs(wanted)
        change = QgsCoordinateTransform(QgsCoordinateReferenceSystem('EPSG:4326'), wanted, QgsProject.instance())
        target = change.transformBoundingBox(QgsRectangle(*box))
        there = canvas.extent()
        stays = turn > 0 and canvas.mapSettings().destinationCrs() == wanted and there.contains(target.scaled(0.98)) and there.width() < 2 * target.width()
        if stays and turn > 1:
            break
        if not stays:
            canvas.setExtent(target)
            canvas.refresh()
        canvas.waitWhileRendering()
    canvas.refresh()
    canvas.waitWhileRendering()
    wait(4)
    canvas.waitWhileRendering()
    check('the view is where we want it', (QgsProject.instance().crs().authid(), canvas.extent().contains(target.scaled(0.98))), ('EPSG:3857', True))


def run(work):
    def go():
        try:
            window = iface.mainWindow()
            window.resize(1600, 1000)
            window.move(0, 0)
            assert qgis.utils.loadPlugin(NAME), 'loadPlugin'
            assert qgis.utils.startPlugin(NAME), 'startPlugin'
            work(qgis.utils.plugins[NAME])
            for _ in range(2):  # off and on again, as when a new version is installed
                assert qgis.utils.unloadPlugin(NAME), 'unloadPlugin'
                assert qgis.utils.loadPlugin(NAME) and qgis.utils.startPlugin(NAME), 'again'
            check('off', qgis.utils.unloadPlugin(NAME), True)
        except BaseException:
            failed.append('stopped')
            traceback.print_exc()
        print('RESULT', NAME, Qgis.QGIS_VERSION, LANG, 'passed', passed[0], 'failed', len(failed), failed[:6], flush=True)
        QgsProject.instance().setDirty(False)
        os._exit(1 if failed else 0)
    QTimer.singleShot(4000, go)
