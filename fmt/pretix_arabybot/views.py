from django.contrib import messages as notes
from django.db import transaction
from django.shortcuts import redirect
from django.urls import reverse
from django.utils.translation import gettext_lazy as _
from pretix.base.models import Event
from pretix.control.views.event import EventSettingsFormView, EventSettingsViewMixin

from .forms import ArabyBotSettingsForm
from .messages import KEY


class SettingsView(EventSettingsViewMixin, EventSettingsFormView):
    model = Event
    form_class = ArabyBotSettingsForm
    template_name = "pretix_arabybot/settings.html"

    def get_success_url(self):
        return reverse(
            "plugins:pretix_arabybot:settings",
            kwargs={"organizer": self.request.event.organizer.slug, "event": self.request.event.slug},
        )

    def post(self, request, *args, **kwargs):
        """Like pretix's own version, but it never writes the send key into the event's history."""
        form = self.get_form()
        if not form.is_valid():
            notes.error(request, _("We could not save your changes. See below for details."))
            return self.render_to_response(self.get_context_data(form=form))
        with transaction.atomic():
            form.save()
            self._save_decoupled(form)
            if form.has_changed():
                data = {name: form.cleaned_data.get(name) for name in form.changed_data}
                if KEY in data:
                    data[KEY] = "********"
                request.event.log_action("pretix.event.settings", user=request.user, data=data)
        notes.success(request, _("Your changes have been saved."))
        if form.not_checked:
            notes.warning(request, _("ArabyBot could not be asked just now, so the templates were not checked."))
        return redirect(self.get_success_url())
