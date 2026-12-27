from qgis.core import QgsProcessingProvider

from .algorithm import AddLinks
from .icon import icon
from .words import say


class Provider(QgsProcessingProvider):
    def id(self):
        return "whatsapplinks"

    def name(self):
        return say("plugin")

    def icon(self):
        return icon()

    def loadAlgorithms(self):  # noqa: N802
        self.addAlgorithm(AddLinks())
