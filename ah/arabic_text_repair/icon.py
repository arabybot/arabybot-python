import os

from qgis.PyQt.QtGui import QIcon


def icon():
    return QIcon(os.path.join(os.path.dirname(__file__), "icon.svg"))
