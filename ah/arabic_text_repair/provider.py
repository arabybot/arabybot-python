from qgis.core import QgsProcessingProvider

from .algorithms import Find, Repair
from .icon import icon
from .words import say


class Provider(QgsProcessingProvider):
    def id(self):
        return "arabictextrepair"

    def name(self):
        return say("plugin")

    def icon(self):
        return icon()

    def loadAlgorithms(self):  # noqa: N802
        self.addAlgorithm(Repair())
        self.addAlgorithm(Find())
