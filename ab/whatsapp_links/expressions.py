"""Three functions for the expression editor: for labels, map tips, forms, actions and the field calculator."""
from qgis.core import NULL, QgsExpression, QgsExpressionFunction, QgsGeometry

from . import links, phones, places
from .algorithm import text_of
from .words import reason, say

GROUP = "WhatsApp"


def given(values, at):
    """The value at a place, or None when it is left out or NULL"""
    value = values[at] if len(values) > at else None
    return None if value is None or (not isinstance(value, QgsGeometry) and value == NULL) else value


def number(values, parent):
    value, country = given(values, 0), given(values, 1)
    if value is None:
        return None
    try:
        return links.number(text_of(value), None if country is None else text_of(country))
    except phones.Wrong as wrong:
        if wrong.reason == "country_unknown":  # a mistake in the expression, not in the data
            parent.setEvalErrorString(reason(wrong, country))
        return None


def whatsapp_number(values, context, parent):
    return number(values, parent)


def whatsapp_link(values, context, parent):
    digits = number(values, parent)
    message = given(values, 2)
    return None if digits is None else links.chat(digits, "" if message is None else str(message))


def map_link(values, context, parent):
    geometry, service, crs = given(values, 0), given(values, 1), given(values, 2)
    if geometry is None:
        return None
    if not isinstance(geometry, QgsGeometry):
        parent.setEvalErrorString("map_link: the first value is not a geometry")
        return None
    spot = places.of_geometry(geometry, places.transform(crs or context.variable("layer_crs") or places.WGS84))
    return links.place(*spot, str(service or "google").lower()) if spot else None


class Function(QgsExpressionFunction):
    def __init__(self, work, signature, words, examples):
        rows = "".join("<li><code>%s</code> &rarr; <code>%s</code></li>" % pair for pair in examples)
        super().__init__(work.__name__, -1, GROUP, "<h3>%s(%s)</h3><p>%s</p><ul>%s</ul>" % (work.__name__, signature, say(words), rows))
        self.work = work

    def func(self, values, context, parent, node):
        return self.work(values, context, parent)


def make():
    return [
        Function(whatsapp_link, "phone, [country], [message]", "expr_link", [
            ("whatsapp_link('0100 123 4567', 'EG', 'Hello')", "'https://wa.me/201001234567?text=Hello'"),
            ("whatsapp_link(\"phone\", 'EG', 'Order ' || \"order_no\")", "…")]),
        Function(whatsapp_number, "phone, [country]", "expr_number", [
            ("whatsapp_number('٠١٠٠١٢٣٤٥٦٧', 'EG')", "'201001234567'"), ("whatsapp_number('+966 50 123 4567')", "'966501234567'")]),
        Function(map_link, "geometry, [service], [crs]", "expr_place", [
            ("map_link(make_point(31.2357, 30.0444), 'google', 'EPSG:4326')", "'https://maps.google.com/?q=30.044400,31.235700'"),
            ("map_link($geometry)", "…")]),
    ]


def register(functions):
    for function in functions:
        QgsExpression.registerFunction(function)


def unregister(functions):
    for function in functions:
        QgsExpression.unregisterFunction(function.name())
