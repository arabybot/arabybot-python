"""The tool in the Processing Toolbox: a link for each feature of a layer."""
from qgis.core import (
    NULL, QgsExpression, QgsField, QgsFields, QgsProcessing, QgsProcessingException, QgsProcessingFeatureBasedAlgorithm, QgsProcessingParameterEnum,
    QgsProcessingParameterField, QgsProcessingParameterString)
from qgis.PyQt.QtCore import QVariant

from . import links, phones, places
from .icon import icon
from .words import countries, reason, say

LINK, NOTE = "whatsapp", "whatsapp_note"


def text_of(value):
    """The text of a phone field, which some layers keep as a number"""
    if isinstance(value, float) and value == int(value):
        value = int(value)
    return str(value)


class AddLinks(QgsProcessingFeatureBasedAlgorithm):
    def __init__(self):
        super().__init__()
        self.country = ""
        self.message = ""
        self.map = "none"
        self.at = -1
        self.expressions = None
        self.change = None
        self.note = NOTE
        self.written = self.left = 0

    def name(self):
        return "addlinks"

    def displayName(self):  # noqa: N802
        return say("add")

    def group(self):
        return ""

    def groupId(self):  # noqa: N802
        return ""

    def tags(self):
        return ["whatsapp", "phone", "contact", "chat", "message", "link", "url", "wa.me", "واتساب", "هاتف", "téléphone"]

    def icon(self):
        return icon()

    def shortHelpString(self):  # noqa: N802
        return say("help_add")

    def createInstance(self):  # noqa: N802
        return AddLinks()

    def outputName(self):  # noqa: N802
        return say("output")

    def inputLayerTypes(self):  # noqa: N802
        return [QgsProcessing.TypeVector]

    def initParameters(self, configuration=None):  # noqa: N802
        self.addParameter(QgsProcessingParameterField("PHONE", say("phone"), None, "INPUT", QgsProcessingParameterField.Any))
        country = QgsProcessingParameterString("COUNTRY", say("country"), None, False, True)
        country.setMetadata({"widget_wrapper": {"value_hints": [name for name, _ in countries()]}})
        self.addParameter(country)
        self.addParameter(QgsProcessingParameterString("MESSAGE", say("message"), None, True, True))
        self.addParameter(QgsProcessingParameterEnum("MAP", say("map"), [say("map_" + one) for one in links.MAPS], False, 0))

    def prepareAlgorithm(self, parameters, context, feedback):  # noqa: N802
        source = self.parameterAsSource(parameters, "INPUT", context)
        if source is None:
            raise QgsProcessingException(self.invalidSourceError(parameters, "INPUT"))
        self.at = source.fields().lookupField(self.parameterAsString(parameters, "PHONE", context))
        if self.at < 0:
            raise QgsProcessingException(say("phone"))
        self.country = self.parameterAsString(parameters, "COUNTRY", context).strip()
        if self.country:
            try:
                self.country = phones.region_of(self.country)
            except phones.Wrong as wrong:
                raise QgsProcessingException(reason(wrong, self.country))
        self.message = self.parameterAsString(parameters, "MESSAGE", context)
        self.map = links.MAPS[self.parameterAsEnum(parameters, "MAP", context)]
        self.expressions = self.createExpressionContext(parameters, context, source)
        self.change = places.transform(source.sourceCrs(), context.transformContext())
        return True

    def outputFields(self, fields):  # noqa: N802
        made = QgsFields(fields)
        taken = {name.casefold() for name in fields.names()}
        for wanted in (LINK, NOTE):
            name, number = wanted, 2
            while name in taken:
                name = "%s_%d" % (wanted, number)
                number += 1
            made.append(QgsField(name, QVariant.String))
        self.note = name
        return made

    def processFeature(self, feature, context, feedback):  # noqa: N802
        link = note = None
        value = feature.attribute(self.at)
        try:
            digits = links.number("" if value is None or value == NULL else text_of(value), self.country)
        except phones.Wrong as wrong:
            note = reason(wrong, self.country)
            self.left += 1
        else:
            text = self.message
            if "[%" in text:
                self.expressions.setFeature(feature)
                text = QgsExpression.replaceExpressionText(text, self.expressions)
            spot = places.of_geometry(feature.geometry(), self.change) if self.map != "none" and feature.hasGeometry() else None
            link = links.chat(digits, links.join(text, links.place(*spot, self.map) if spot else ""))
            self.written += 1
        feature.setAttributes(feature.attributes() + [link, note])
        return [feature]

    def postProcessAlgorithm(self, context, feedback):  # noqa: N802
        feedback.pushInfo(say("done", n=self.written))
        if self.left:
            feedback.pushWarning(say("left", n=self.left, field=self.note))
        return {}
