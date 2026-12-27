from qgis import processing
from qgis.core import QgsApplication, QgsVectorLayer
from qgis.PyQt.QtWidgets import QAction

from . import expressions
from .icon import icon
from .provider import Provider
from .words import say


class ArabicTextRepair:
    def __init__(self, iface):
        self.iface = iface
        self.provider = None
        self.functions = []
        self.actions = []

    def initProcessing(self):  # noqa: N802 (called by qgis_process too, without a window)
        self.provider = Provider()
        QgsApplication.processingRegistry().addProvider(self.provider)

    def initGui(self):  # noqa: N802
        self.initProcessing()
        self.functions = expressions.make()
        expressions.register(self.functions)
        for name in ("repair", "find"):
            action = QAction(icon(), say(name) + "…", self.iface.mainWindow())
            action.setObjectName("arabic_text_" + name)
            action.triggered.connect(lambda _=False, tool=name: self.open(tool))
            self.iface.addPluginToVectorMenu(say("plugin"), action)
            self.actions.append(action)
        self.iface.addVectorToolBarIcon(self.actions[0])

    def open(self, tool):
        layer = self.iface.activeLayer()
        if not isinstance(layer, QgsVectorLayer):
            self.iface.messageBar().pushInfo(say("plugin"), say("no_layer"))
            return
        processing.execAlgorithmDialog("arabictextrepair:" + tool, {"INPUT": layer.id()})

    def unload(self):
        for action in self.actions:
            self.iface.removePluginVectorMenu(say("plugin"), action)
            self.iface.removeVectorToolBarIcon(action)
            action.deleteLater()
        self.actions = []
        expressions.unregister(self.functions)
        self.functions = []
        if self.provider is not None:
            QgsApplication.processingRegistry().removeProvider(self.provider)
            self.provider = None
