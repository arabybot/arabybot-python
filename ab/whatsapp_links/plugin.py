from qgis import processing
from qgis.core import QgsApplication, QgsVectorLayer, QgsVectorLayerUtils, QgsWkbTypes
from qgis.gui import QgsMapToolIdentify
from qgis.PyQt.QtCore import Qt
from qgis.PyQt.QtWidgets import QAction

from . import expressions, places
from .icon import icon
from .provider import Provider
from .windows import AddAction, Share
from .words import say


class ShareTool(QgsMapToolIdentify):
    """Click a feature or a point: the window with the message opens"""

    def __init__(self, canvas, window):
        super().__init__(canvas)
        self.window = window
        self.setCursor(Qt.CursorShape.CrossCursor)

    def canvasReleaseEvent(self, event):  # noqa: N802
        at, name = event.mapPoint(), ""
        spot = places.degrees(at, places.transform(self.canvas().mapSettings().destinationCrs()))
        for hit in self.identify(event.pos().x(), event.pos().y(), self.IdentifyMode.TopDownStopAtFirst, self.Type.VectorLayer):
            layer, feature = hit.mLayer, hit.mFeature
            name = QgsVectorLayerUtils.getFeatureDisplayString(layer, feature)
            if layer.geometryType() == QgsWkbTypes.PointGeometry:  # the place itself, not where the mouse was
                spot = places.of_geometry(feature.geometry(), places.transform(layer.crs())) or spot
            break
        self.window.show_place(spot, name)


class WhatsAppLinks:
    def __init__(self, iface):
        self.iface = iface
        self.provider = None
        self.functions = []
        self.actions = []
        self.window = None
        self.tool = None

    def initProcessing(self):  # noqa: N802 (called by qgis_process too, without a window)
        self.provider = Provider()
        QgsApplication.processingRegistry().addProvider(self.provider)

    def initGui(self):  # noqa: N802
        self.initProcessing()
        self.functions = expressions.make()
        expressions.register(self.functions)
        self.window = Share(self.iface.mainWindow())
        self.tool = ShareTool(self.iface.mapCanvas(), self.window)
        for name, work in (("share", self.share), ("add", self.add), ("action", self.action)):
            action = QAction(icon(), say(name) + ("" if name == "share" else "…"), self.iface.mainWindow())
            action.setObjectName("whatsapp_links_" + name)
            action.triggered.connect(work)
            self.iface.addPluginToWebMenu(say("plugin"), action)
            self.actions.append(action)
        self.actions[0].setCheckable(True)
        self.tool.setAction(self.actions[0])
        self.iface.addWebToolBarIcon(self.actions[0])

    def share(self, *_):
        self.iface.mapCanvas().setMapTool(self.tool)
        self.iface.messageBar().pushInfo(say("plugin"), say("point_here"))

    def add(self, *_):
        layer = self.iface.activeLayer()
        processing.execAlgorithmDialog("whatsapplinks:addlinks", {"INPUT": layer.id()} if isinstance(layer, QgsVectorLayer) else {})

    def action(self, *_):
        layer = self.iface.activeLayer()
        button = self.iface.mainWindow().findChild(QAction, "mActionFeatureAction")  # QGIS's own, for its name in the user's language
        tool = button.text().replace("&", "") if button else "Run Feature Action"
        window = AddAction(layer if isinstance(layer, QgsVectorLayer) else None, tool, self.iface.mainWindow())
        if window.layer.currentLayer() is None:
            self.iface.messageBar().pushInfo(say("plugin"), say("no_layer"))
            return
        if window.exec():
            layer = window.write()
            if layer is not None:
                self.iface.messageBar().pushSuccess(say("plugin"), say("added", layer=layer.name(), tool=tool))

    def unload(self):
        if self.tool is not None:
            self.iface.mapCanvas().unsetMapTool(self.tool)
            self.tool = None
        for action in self.actions:
            self.iface.removePluginWebMenu(say("plugin"), action)
            self.iface.removeWebToolBarIcon(action)
            action.deleteLater()
        self.actions = []
        if self.window is not None:
            self.window.close()
            self.window.deleteLater()
            self.window = None
        expressions.unregister(self.functions)
        self.functions = []
        if self.provider is not None:
            QgsApplication.processingRegistry().removeProvider(self.provider)
            self.provider = None
