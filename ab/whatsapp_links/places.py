"""From a geometry in any reference system to latitude and longitude."""
from qgis.core import QgsCoordinateReferenceSystem, QgsCoordinateTransform, QgsCsException, QgsGeometry, QgsProject, QgsWkbTypes

WGS84 = "EPSG:4326"


def transform(crs, context=None):
    """What turns coordinates of `crs` into degrees, or None when the system is not known"""
    if not isinstance(crs, QgsCoordinateReferenceSystem):
        crs = QgsCoordinateReferenceSystem(crs)
    if not crs.isValid():
        return None
    return QgsCoordinateTransform(crs, QgsCoordinateReferenceSystem(WGS84), context or QgsProject.instance().transformContext())


def degrees(point, change):
    """(latitude, longitude) of a point, or None"""
    if change is None:
        return None
    try:
        there = change.transform(point)
    except QgsCsException:
        return None
    if not (abs(there.y()) <= 90 and abs(there.x()) <= 180):  # also false for infinite and missing numbers
        return None
    return there.y(), there.x()


def of_geometry(geometry, change):
    """(latitude, longitude) of a point that lies on the geometry, or None"""
    if geometry is None or geometry.isNull() or geometry.isEmpty():
        return None
    kind = geometry.type()
    if kind == QgsWkbTypes.PointGeometry and not geometry.isMultipart():
        spot = geometry
    elif kind == QgsWkbTypes.LineGeometry:
        spot = QgsGeometry(geometry).interpolate(geometry.length() / 2)
    else:
        spot = geometry.pointOnSurface()
    if spot is None or spot.isNull() or spot.isEmpty():
        return None
    return degrees(spot.asPoint(), change)
