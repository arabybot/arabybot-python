"""Two functions for the expression editor, for labels, filters and the field calculator."""
from qgis.core import QgsExpression, QgsExpressionFunction

from . import arabic
from .words import say

GROUP = "Arabic"


class Function(QgsExpressionFunction):
    def __init__(self, name, work, words, examples):
        rows = "".join("<li><code>%s</code> &rarr; <code>%s</code></li>" % pair for pair in examples)
        super().__init__(name, 1, GROUP, "<h3>%s(text)</h3><p>%s</p><ul>%s</ul>" % (name, say(words), rows))
        self.work = work

    def func(self, values, context, parent, node):
        return self.work(values[0]) if isinstance(values[0], str) else values[0]


def make():
    return [
        Function("repair_arabic", lambda text: arabic.fix(text).text, "expr_repair",
                 [("repair_arabic('Ø§Ù„Ù‚Ø§Ù‡Ø±Ø©')", "'القاهرة'"), ("repair_arabic(\"NAME_AR\")", "…")]),
        Function("is_damaged_arabic", lambda text: bool(arabic.fix(text).steps), "expr_damaged",
                 [("is_damaged_arabic('ÇáÞÇåÑÉ')", "true"), ("is_damaged_arabic('القاهرة')", "false")]),
    ]


def register(functions):
    for function in functions:
        QgsExpression.registerFunction(function)


def unregister(functions):
    for function in functions:
        QgsExpression.unregisterFunction(function.name())
