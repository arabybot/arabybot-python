"""Arabic Text Repair, a plugin for QGIS. Copyright (C) 2026 ArabyHost, GPL 3 or later."""


def classFactory(iface):  # noqa: N802 (the name is given by QGIS)
    from .plugin import ArabicTextRepair

    return ArabicTextRepair(iface)
