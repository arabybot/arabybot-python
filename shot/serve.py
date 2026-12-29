import json, os, sys
from datetime import timedelta
from decimal import Decimal
import django
django.setup()
from django.core.management import call_command
from django.utils.timezone import now
from django_scopes import scopes_disabled
from arabybot import ArabyBot
from pretix.base.models import *
from pretix_arabybot import messages
sys.path.insert(0, '/tmp/w-new')
sent = []
def T(name, lang, body): return {"name": name, "language": lang, "category": "UTILITY", "status": "APPROVED", "body": body, "example": {}}
def http(method, url, headers, body, timeout):
    if method == 'GET':
        return 200, {}, json.dumps({"success": True, "templates": [T("ticket_ready", "en", "{{1}} {{2}} {{3}}"), T("see_you_soon", "en", "{{1}} {{2}} {{3}} {{4}}")]}).encode()
    sent.append(json.loads(body)); print('SENT', sent[-1], flush=True)
    return 200, {}, b'{"success": true, "id": 77}'
messages.client = lambda key: ArabyBot(send_key=key, http=http)
with scopes_disabled():
    if not User.objects.filter(email='shots@example.org').exists():
        u = User.objects.create_superuser('shots@example.org', 'shots-only-here')
        o = Organizer.objects.create(name='Example Hall', slug='hall')
        e = Event.objects.create(organizer=o, name='Winter concert', slug='winter', live=True, currency='EUR', date_from=now() + timedelta(days=12), plugins='pretix_arabybot,pretix.plugins.banktransfer', is_public=True)
        e.settings.timezone = 'Europe/Berlin'; e.settings.locales = ['en', 'ar', 'de']
        t = Team.objects.create(organizer=o, name='A', all_events=True, can_create_events=True) if hasattr(Team, 'can_create_events') else Team.objects.create(organizer=o, name='A', all_events=True)
        for f in Team._meta.get_fields():
            if f.name.startswith('can_') or f.name in ('all_event_permissions', 'all_organizer_permissions'): setattr(t, f.name, True)
        t.save(); t.members.add(u)
        i = Item.objects.create(event=e, name='Ticket', default_price=Decimal('0.00'), active=True)
        q = Quota.objects.create(event=e, name='Tickets', size=100); q.items.add(i)
        e.settings.order_phone_asked = True
        e.settings.pretix_arabybot_key = 'abk_example'
        e.settings.pretix_arabybot_confirmation_template = 'ticket_ready'
        e.settings.pretix_arabybot_reminder_template = 'see_you_soon'
call_command('runserver', '127.0.0.1:8345', '--noreload', '--insecure')
