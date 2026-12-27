"""The two windows: a message about a place, and an action for a layer."""
from qgis.core import QgsAction, QgsApplication, QgsExpression, QgsMapLayerProxyModel, QgsSettings
from qgis.gui import QgsFieldComboBox, QgsMapLayerComboBox
from qgis.PyQt.QtCore import Qt, QTimer, QUrl
from qgis.PyQt.QtGui import QDesktopServices
from qgis.PyQt.QtWidgets import (
    QComboBox, QCompleter, QDialog, QDialogButtonBox, QFormLayout, QLabel, QLineEdit, QMenu, QPlainTextEdit, QToolButton, QVBoxLayout)

from . import links, phones
from .icon import icon
from .words import countries, reason, say

KEY = "whatsapp_links/"


class Countries(QComboBox):
    """Every country, to choose from or to type, with the last choice remembered"""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setEditable(True)
        self.setInsertPolicy(QComboBox.InsertPolicy.NoInsert)
        self.addItem(say("any_country"), "")
        for name, region in countries():
            self.addItem(name, region)
        self.completer().setCompletionMode(QCompleter.CompletionMode.PopupCompletion)
        self.completer().setFilterMode(Qt.MatchFlag.MatchContains)
        self.setCurrentIndex(max(0, self.findData(QgsSettings().value(KEY + "country", ""))))

    def region(self):
        at = self.findText(self.currentText(), Qt.MatchFlag.MatchFixedString)
        return self.itemData(at) if at >= 0 else ""

    def remember(self):
        QgsSettings().setValue(KEY + "country", self.region())


class Share(QDialog):
    """The place that was clicked, as a message"""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.spot = None
        self.setWindowTitle(say("share"))
        self.setWindowIcon(icon())
        self.setMinimumWidth(420)
        form = QFormLayout()
        self.name = QLineEdit()
        self.note = QLineEdit()
        self.note.setPlaceholderText(say("note_hint"))
        self.service = QComboBox()
        for one in links.MAPS[1:]:
            self.service.addItem(say("map_" + one), one)
        self.service.setCurrentIndex(max(0, self.service.findData(QgsSettings().value(KEY + "map", "google"))))
        self.to = QLineEdit()
        self.to.setPlaceholderText(say("to_hint"))
        self.country = Countries()
        self.text = QPlainTextEdit()
        self.text.setReadOnly(True)
        self.text.setFixedHeight(96)
        self.trouble = QLabel()
        self.trouble.setWordWrap(True)
        form.addRow(say("place_name"), self.name)
        form.addRow(say("note"), self.note)
        form.addRow(say("service"), self.service)
        form.addRow(say("to"), self.to)
        self.country_label = QLabel(say("country"))
        self.country_label.setWordWrap(True)
        form.addRow(self.country_label, self.country)
        form.addRow(say("message_is"), self.text)
        self.buttons = QDialogButtonBox()
        self.open_button = self.buttons.addButton(say("open"), QDialogButtonBox.ButtonRole.AcceptRole)
        self.copy_button = self.buttons.addButton(say("copy"), QDialogButtonBox.ButtonRole.ActionRole)
        self.buttons.addButton(say("close"), QDialogButtonBox.ButtonRole.RejectRole)
        self.open_button.clicked.connect(self.open_chat)
        self.copy_button.clicked.connect(self.copy)
        self.buttons.rejected.connect(self.reject)
        box = QVBoxLayout(self)
        box.addLayout(form)
        box.addWidget(self.trouble)
        box.addWidget(self.buttons)
        for line in (self.name, self.note, self.to):
            line.textChanged.connect(self.refresh)
        self.service.currentIndexChanged.connect(self.refresh)
        self.country.currentTextChanged.connect(self.refresh)

    def show_place(self, spot, name):
        self.spot = spot
        self.name.setText(name)
        self.refresh()
        self.show()
        self.raise_()

    def message(self):
        return links.join(self.name.text(), self.note.text(), links.place(*self.spot, self.service.currentData()) if self.spot else "")

    def address(self):
        """The link, or phones.Wrong when a number is written that cannot be used"""
        number = self.to.text().strip()
        return links.chat(links.number(number, self.country.region()) if number else "", self.message())

    def refresh(self, *_):
        self.text.setPlainText(self.message())
        needs_country = bool(self.to.text().strip()) and not self.to.text().strip().startswith("+")
        self.country.setEnabled(needs_country)
        self.country_label.setEnabled(needs_country)
        trouble = "" if self.spot else say("outside")
        if not trouble:
            try:
                self.address()
            except phones.Wrong as wrong:
                trouble = reason(wrong, self.country.region())
        self.trouble.setText(trouble)
        self.trouble.setVisible(bool(trouble))
        self.open_button.setEnabled(not trouble)
        self.copy_button.setEnabled(self.spot is not None)

    def open_chat(self):
        QgsSettings().setValue(KEY + "map", self.service.currentData())
        if self.to.text().strip():
            self.country.remember()
        QDesktopServices.openUrl(QUrl.fromEncoded(self.address().encode()))

    def copy(self):
        QgsApplication.clipboard().setText(self.message())
        self.copy_button.setText(say("copied"))
        QTimer.singleShot(1500, lambda: self.copy_button.setText(say("copy")))


class AddAction(QDialog):
    """Puts an action into a layer that opens the chat with the number of a feature"""

    def __init__(self, layer=None, tool="", parent=None):
        super().__init__(parent)
        self.setWindowTitle(say("action"))
        self.setWindowIcon(icon())
        self.setMinimumWidth(460)
        about = QLabel(say("action_help", name=say("action_name"), tool=tool))
        about.setWordWrap(True)
        self.layer = QgsMapLayerComboBox()
        self.layer.setFilters(QgsMapLayerProxyModel.Filter.VectorLayer)
        self.phone = QgsFieldComboBox()
        self.country = Countries()
        self.text = QPlainTextEdit()
        self.text.setFixedHeight(80)
        self.insert = QToolButton()
        self.insert.setText(say("insert"))
        self.insert.setPopupMode(QToolButton.ToolButtonPopupMode.InstantPopup)
        self.insert.setMenu(QMenu(self.insert))
        self.service = QComboBox()
        for one in links.MAPS:
            self.service.addItem(say("map_" + one), one)
        form = QFormLayout()
        form.setRowWrapPolicy(QFormLayout.RowWrapPolicy.WrapAllRows)
        form.addRow(say("layer"), self.layer)
        form.addRow(say("phone"), self.phone)
        form.addRow(say("country"), self.country)
        form.addRow(say("message"), self.text)
        form.addRow("", self.insert)
        form.addRow(say("map"), self.service)
        self.buttons = QDialogButtonBox()
        self.buttons.addButton(say("add_action"), QDialogButtonBox.ButtonRole.AcceptRole)
        self.buttons.addButton(say("close"), QDialogButtonBox.ButtonRole.RejectRole)
        self.buttons.accepted.connect(self.accept)
        self.buttons.rejected.connect(self.reject)
        box = QVBoxLayout(self)
        box.addWidget(about)
        box.addLayout(form)
        box.addWidget(self.buttons)
        self.layer.layerChanged.connect(self.show_fields)
        if layer is not None:
            self.layer.setLayer(layer)
        self.show_fields(self.layer.currentLayer())

    def show_fields(self, layer):
        self.phone.setLayer(layer)
        menu = self.insert.menu()
        menu.clear()
        for field in layer.fields() if layer else []:
            menu.addAction(field.name(), lambda name=field.name(): self.text.insertPlainText("[% " + QgsExpression.quotedColumnRef(name) + " %]"))
            if any(word in field.name().casefold() for word in ("phone", "mobile", "whatsapp", "tel", "هاتف", "جوال", "موبايل", "تليفون")):
                self.phone.setField(field.name())
        if layer and not self.phone.currentField() and layer.fields().count():
            self.phone.setField(layer.fields().at(0).name())

    def command(self):
        """[% whatsapp_link("phone", 'EG', 'Hello ' || coalesce("name", '')) %]"""
        parts = [links.as_expression(self.text.toPlainText().strip(), QgsExpression.quotedString)]
        if self.service.currentData() != "none":
            parts.append("coalesce(map_link($geometry, '%s'), '')" % self.service.currentData())
        message = " || '\\n' || ".join(part for part in parts if part)
        values = [QgsExpression.quotedColumnRef(self.phone.currentField()), QgsExpression.quotedString(self.country.region())]
        return "[% whatsapp_link(" + ", ".join(values + ([message] if message else [])) + ") %]"

    def write(self):
        """Adds the action, in place of one that was added before, and gives the layer"""
        layer = self.layer.currentLayer()
        if layer is None or not self.phone.currentField():
            return None
        self.country.remember()
        for old in layer.actions().actions():
            if old.command().startswith("[% whatsapp_link("):
                layer.actions().removeAction(old.id())
        layer.actions().addAction(QgsAction(QgsAction.OpenUrl, say("action_name"), self.command(), "", False, "WhatsApp", {"Canvas", "Feature", "Form"}))
        layer.setCustomProperty("whatsapp_links/action", True)
        return layer
