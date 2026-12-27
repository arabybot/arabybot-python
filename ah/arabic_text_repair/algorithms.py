"""The two tools in the Processing Toolbox."""
from qgis.core import (
    QgsFeature, QgsFeatureSink, QgsField, QgsFields, QgsProcessing, QgsProcessingAlgorithm, QgsProcessingException,
    QgsProcessingFeatureBasedAlgorithm, QgsProcessingParameterBoolean, QgsProcessingParameterEnum, QgsProcessingParameterFeatureSink,
    QgsProcessingParameterFeatureSource, QgsProcessingParameterField, QgsVectorLayer, QgsWkbTypes)
from qgis.PyQt.QtCore import QVariant

from . import arabic
from .icon import icon
from .words import cause, say

DIGITS = ("keep", "latin", "arabic")


def text_fields(fields, chosen):
    """The places of the fields to look at: the chosen ones, or every text field"""
    if chosen:
        return [at for at in (fields.lookupField(name) for name in chosen) if at >= 0]
    return [at for at in range(fields.count()) if fields.at(at).type() == QVariant.String]


class Shared:
    """What both tools have in common"""

    def icon(self):
        return icon()

    def shortHelpString(self):  # noqa: N802
        return say("help_" + self.name())

    def displayName(self):  # noqa: N802
        return say(self.name())

    def tags(self):
        return ["arabic", "encoding", "mojibake", "utf-8", "windows-1256", "cp1256", "text", "attributes", "عربي", "ترميز", "encodage", "arabe"]

    def group(self):
        return ""

    def groupId(self):  # noqa: N802
        return ""


class Repair(Shared, QgsProcessingFeatureBasedAlgorithm):
    def __init__(self):
        super().__init__()
        self.at = None
        self.digits = "keep"
        self.names = False
        self.values = self.features = self.guessed = self.lost = 0

    def name(self):
        return "repair"

    def createInstance(self):  # noqa: N802
        return Repair()

    def outputName(self):  # noqa: N802
        return say("repaired_layer")

    def inputLayerTypes(self):  # noqa: N802
        return [QgsProcessing.TypeVector]

    def supportInPlaceEdit(self, layer):  # noqa: N802
        return isinstance(layer, QgsVectorLayer) and bool(text_fields(layer.fields(), []))

    def initParameters(self, configuration=None):  # noqa: N802
        in_place = bool((configuration or {}).get("IN_PLACE"))  # the layer is being edited: all its text fields, and their names stay
        if not in_place:
            self.addParameter(QgsProcessingParameterField("FIELDS", say("fields"), None, "INPUT", QgsProcessingParameterField.String, True, True))
        self.addParameter(QgsProcessingParameterEnum("DIGITS", say("digits"), [say("digits_" + kind) for kind in DIGITS], False, 0))
        if not in_place:
            self.addParameter(QgsProcessingParameterBoolean("NAMES", say("names"), False))

    def prepareAlgorithm(self, parameters, context, feedback):  # noqa: N802
        self.digits = DIGITS[self.parameterAsEnum(parameters, "DIGITS", context)]
        if self.parameterDefinition("FIELDS") is None:  # an edit in place, where the fields come with each feature
            return True
        source = self.parameterAsSource(parameters, "INPUT", context)
        if source is None:
            raise QgsProcessingException(self.invalidSourceError(parameters, "INPUT"))
        self.at = text_fields(source.fields(), self.parameterAsFields(parameters, "FIELDS", context))
        self.names = self.parameterAsBoolean(parameters, "NAMES", context)
        if not self.at and not self.names:
            raise QgsProcessingException(say("no_text"))
        if self.names:
            for old, new in zip(source.fields().names(), self.outputFields(source.fields()).names()):
                if old != new:
                    feedback.pushInfo(say("name_was", old=old, new=new))
        return True

    def outputFields(self, fields):  # noqa: N802
        if not self.names:
            return fields
        made, taken = QgsFields(), set()
        for field in fields:
            field = QgsField(field)
            name = base = arabic.fix(field.name()).text.strip() or field.name()
            number = 2
            while name.casefold() in taken:
                name = "%s_%d" % (base, number)
                number += 1
            taken.add(name.casefold())
            field.setName(name)
            made.append(field)
        return made

    def processFeature(self, feature, context, feedback):  # noqa: N802
        changed = False
        if self.at is None:
            self.at = text_fields(feature.fields(), [])
        for at in self.at:
            value = feature.attribute(at)
            if not isinstance(value, str) or not value:
                continue
            found = arabic.fix(value)
            text = arabic.digits(found.text, self.digits)
            self.guessed += found.guessed
            self.lost += bool(found.lost)
            if text != value:
                feature.setAttribute(at, text)
                self.values += 1
                changed = True
        self.features += changed
        return [feature]

    def postProcessAlgorithm(self, context, feedback):  # noqa: N802
        feedback.pushInfo(say("done", values=self.values, features=self.features) if self.values else say("clean"))
        if self.guessed:
            feedback.pushWarning(say("guessed", n=self.guessed))
        if self.lost:
            feedback.pushWarning(say("lost", n=self.lost))
        return {}


class Find(Shared, QgsProcessingAlgorithm):
    def name(self):
        return "find"

    def createInstance(self):  # noqa: N802
        return Find()

    def initAlgorithm(self, configuration=None):  # noqa: N802
        self.addParameter(QgsProcessingParameterFeatureSource("INPUT", say("layer"), [QgsProcessing.TypeVector]))
        self.addParameter(QgsProcessingParameterField("FIELDS", say("fields_find"), None, "INPUT", QgsProcessingParameterField.String, True, True))
        self.addParameter(QgsProcessingParameterFeatureSink("OUTPUT", say("found_table"), QgsProcessing.TypeVector))

    def processAlgorithm(self, parameters, context, feedback):  # noqa: N802
        source = self.parameterAsSource(parameters, "INPUT", context)
        if source is None:
            raise QgsProcessingException(self.invalidSourceError(parameters, "INPUT"))
        places = text_fields(source.fields(), self.parameterAsFields(parameters, "FIELDS", context))
        if not places:
            raise QgsProcessingException(say("no_text"))
        columns = QgsFields()
        columns.append(QgsField(say("col_feature"), QVariant.LongLong))
        for key in ("col_field", "col_now", "col_repaired", "col_cause"):
            columns.append(QgsField(say(key), QVariant.String))
        sink, target = self.parameterAsSink(parameters, "OUTPUT", context, columns, QgsWkbTypes.NoGeometry)
        if sink is None:
            raise QgsProcessingException(self.invalidSinkError(parameters, "OUTPUT"))
        total, values, features, lost = source.featureCount(), 0, 0, 0
        for number, feature in enumerate(source.getFeatures()):
            if feedback.isCanceled():
                break
            hit = False
            for at in places:
                value = feature.attribute(at)
                if not isinstance(value, str) or not value:
                    continue
                found = arabic.fix(value)
                lost += bool(found.lost)
                if found.steps:
                    row = QgsFeature(columns)
                    row.setAttributes([feature.id(), source.fields().at(at).name(), value, found.text, cause(found.steps)])
                    sink.addFeature(row, QgsFeatureSink.FastInsert)
                    values += 1
                    hit = True
            features += hit
            if total > 0:
                feedback.setProgress(100 * number / total)
        feedback.pushInfo(say("found", values=values, features=features) if values else say("clean"))
        if lost:
            feedback.pushWarning(say("lost", n=lost))
        return {"OUTPUT": target, "VALUES": values, "FEATURES": features}
