import re

from arabybot import ArabyBotError
from django import forms
from django.utils.translation import gettext_lazy as _
from i18nfield.forms import I18nFormField, I18nTextInput
from pretix.base.forms import SECRET_REDACTED, SecretKeySettingsField, SettingsForm
from pretix.base.forms.validators import PlaceholderValidator

from . import messages
from .reminders import MOST_HOURS


class ArabyBotSettingsForm(SettingsForm):
    pretix_arabybot_key = SecretKeySettingsField(
        label=_("Send key"),
        help_text=_("In the ArabyBot dashboard, under Developer tools. It starts with abk_."),
        required=False,
    )
    pretix_arabybot_sender = forms.CharField(
        label=_("Send from"),
        help_text=_("Your WhatsApp number with the country code. Only needed if the key can use more than one."),
        required=False,
        max_length=25,
    )
    pretix_arabybot_consent_text = I18nFormField(
        label=_("Text next to the checkbox"),
        help_text=_("Buyers get WhatsApp messages only if they tick this box in the checkout."),
        required=False,
        widget=I18nTextInput,
    )
    pretix_arabybot_reminder_hours = forms.IntegerField(
        label=_("Hours before the start"), min_value=1, max_value=MOST_HOURS
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.not_checked = False
        known = messages.placeholders(self.obj)
        self.placeholders = ["{%s}" % name for name in sorted(known)]
        for kind in messages.KINDS:
            self.fields[messages.setting(kind, "template")] = forms.CharField(
                label=_("Template"),
                help_text=_("The name of an approved WhatsApp template. Leave empty to send nothing."),
                required=False,
                max_length=512,
            )
            self.fields[messages.setting(kind, "language")] = forms.CharField(
                label=_("Language of the template"),
                help_text=_("For example en or ar. Only needed if the template exists in more than one language."),
                required=False,
                max_length=10,
            )
            self.fields[messages.setting(kind, "variables")] = forms.CharField(
                label=_("Values"),
                help_text=_("What fills {{1}}, {{2}} and so on in the template, one value per line."),
                required=False,
                widget=forms.Textarea(attrs={"rows": 5}),
                validators=[PlaceholderValidator(self.placeholders)],
            )
            for name in ("template", "language", "variables"):
                field = messages.setting(kind, name)
                if field not in self.initial:
                    self.initial[field] = self.obj.settings.get(field)

    def section(self, *names):
        return [self[name] for name in names]

    @property
    def account(self):
        return self.section(messages.KEY, messages.SENDER, messages.CONSENT_TEXT)

    @property
    def confirmation(self):
        return self.section(
            *(messages.setting(messages.CONFIRMATION, n) for n in ("template", "language", "variables"))
        )

    @property
    def reminder(self):
        fields = [messages.setting(messages.REMINDER, n) for n in ("template", "language", "variables")]
        return self.section(fields[0], messages.REMINDER_HOURS, *fields[1:])

    def clean_pretix_arabybot_sender(self):
        return re.sub(r"[^\d]", "", self.cleaned_data["pretix_arabybot_sender"] or "")

    def clean(self):
        data = super().clean()
        key = data.get(messages.KEY)
        if key == SECRET_REDACTED:
            key = self.obj.settings.get(messages.KEY)
        used = [kind for kind in messages.KINDS if data.get(messages.setting(kind, "template"))]
        if used and not key and messages.KEY not in self.errors:
            self.add_error(messages.KEY, _("A template cannot be sent without a send key."))
        if key and not self.errors:
            self.check_account(key.strip(), used, data)
        return data

    def check_account(self, key, used, data):
        """Ask ArabyBot now, so that a typing mistake does not wait for the first buyer."""
        try:
            answer = messages.client(key).whatsapp.templates(from_=data.get(messages.SENDER) or None)
        except ArabyBotError as e:
            if e.status in (401, 402, 403):
                self.add_error(messages.KEY, e.message)
            elif e.code == "NO_NUMBER":
                self.add_error(messages.SENDER, e.message)
            else:
                self.not_checked = True
            return
        for kind in used:
            self.check_template(kind, answer.get("templates") or [], data)

    def check_template(self, kind, templates, data):
        name, language, values = (messages.setting(kind, n) for n in ("template", "language", "variables"))
        found = [t for t in templates if t.get("name") == data[name]]
        if not found:
            self.add_error(name, _("This number has no template with this name."))
            return
        if data.get(language):
            found = [t for t in found if t.get("language") == data[language]]
            if not found:
                self.add_error(language, _("The template does not exist in this language."))
                return
        elif len(found) > 1:
            languages = ", ".join(sorted(t.get("language") or "?" for t in found))
            self.add_error(language, _("The template exists in these languages, please choose one: %s") % languages)
            return
        template = found[0]
        if str(template.get("status")).upper() != "APPROVED":
            self.add_error(name, _("WhatsApp has not approved this template yet."))
            return
        if set(template.get("example") or {}) & {"header", "buttons"}:
            self.add_error(
                name,
                _(
                    "This template has a value in its header or in a button. Please choose one with values in the text only."
                ),
            )
            return
        needed = len(set(re.findall(r"\{\{\s*([^{}\s]+)\s*\}\}", template.get("body") or "")))
        given = len(messages.lines(data.get(values)))
        if needed != given:
            self.add_error(
                values,
                _("The template needs %(needed)d values, here are %(given)d.") % {"needed": needed, "given": given},
            )
