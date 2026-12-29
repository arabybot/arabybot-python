from django.utils.translation import gettext_lazy as _

from . import __version__

try:
    from pretix.base.plugins import PLUGIN_LEVEL_EVENT, PluginConfig
except ImportError:
    raise RuntimeError("Please use pretix 2025.7 or above to run this plugin!")


class PluginApp(PluginConfig):
    default = True
    name = "pretix_arabybot"
    verbose_name = "WhatsApp messages (ArabyBot)"
    default_auto_field = "django.db.models.BigAutoField"

    class PretixPluginMeta:
        name = _("WhatsApp messages (ArabyBot)")
        author = "ArabyBot"
        description = _(
            "Sends buyers who ask for it the link to their tickets and a reminder before the event by WhatsApp."
        )
        picture = "pretix_arabybot/icon.png"
        visible = True
        version = __version__
        category = "INTEGRATION"
        level = PLUGIN_LEVEL_EVENT
        compatibility = "pretix>=2025.7.0"
        settings_links = [
            ((_("Settings"), _("WhatsApp")), "plugins:pretix_arabybot:settings", {}),
        ]
        navigation_links = []

    def ready(self):
        from . import signals  # NOQA
