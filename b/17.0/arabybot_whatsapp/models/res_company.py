from datetime import datetime, timedelta

import pytz

from odoo import _, api, fields, models
from odoo.addons.base.models.res_partner import _tz_get

from .. import api as arabybot


class ResCompany(models.Model):
    _inherit = 'res.company'

    arabybot_key = fields.Char(string='ArabyBot send key', groups='base.group_system', copy=False)
    arabybot_from = fields.Char(string='WhatsApp number to send from', groups='base.group_system', copy=False)
    arabybot_number = fields.Char(string='Connected WhatsApp number', groups='base.group_system', copy=False)
    arabybot_problem = fields.Char(string='What stops the WhatsApp messages', groups='base.group_system', copy=False)
    arabybot_hour_from = fields.Integer(string='WhatsApp messages from', default=9)
    arabybot_hour_to = fields.Integer(string='WhatsApp messages to', default=21)
    arabybot_tz = fields.Selection(_tz_get, string='Time zone of the WhatsApp messages', default=lambda self: self.env.user.tz or 'UTC')
    arabybot_consent = fields.Boolean(string='WhatsApp only for customers who agreed')

    @api.model_create_multi
    def create(self, vals_list):
        companies = super().create(vals_list)
        self.env['arabybot.whatsapp.rule']._make(companies)
        return companies

    def write(self, vals):
        account = [name for name in ('arabybot_key', 'arabybot_from') if name in vals]
        changed = self.filtered(lambda company: any((vals[name] or False) != company.sudo()[name] for name in account)) if account else self.browse()
        result = super().write(vals)
        if changed:
            # Another key or number: not connected until ArabyBot says yes to it.
            changed.sudo().write({'arabybot_number': False, 'arabybot_problem': False})
        return result

    def _arabybot_url(self):
        return self.env['ir.config_parameter'].sudo().get_param('arabybot_whatsapp.api_url') or arabybot.BASE

    def _arabybot_connect(self):
        """Ask ArabyBot whose key this is, and bring the templates."""
        self.ensure_one()
        me = arabybot.call(self._arabybot_url(), self.arabybot_key, 'GET', '/me')
        numbers = me.get('numbers') or []
        wanted = arabybot.digits(self.arabybot_from)
        number = next((one for one in numbers if arabybot.digits(one.get('number')) == wanted), None) if wanted else next((one for one in numbers if one.get('default')), (numbers or [None])[0])
        if not number:
            raise arabybot.ArabyBotError(arabybot.ACCOUNT, 'NO_NUMBER', _('This number is not in your ArabyBot account.') if wanted else _('Your ArabyBot account has no WhatsApp number yet.'))
        if self.arabybot_tz in (False, 'UTC') and self.env.user.tz:
            self.arabybot_tz = self.env.user.tz
        self.write({
            'arabybot_number': '+%s%s' % (arabybot.digits(number['number']), ' (%s)' % number['name'] if number.get('name') else ''),
            'arabybot_problem': False,
        })
        return self.env['arabybot.whatsapp.template']._sync(self)

    def _arabybot_opening(self):
        """The moment the messages may leave again, or nothing when they may leave now."""
        self.ensure_one()
        start, end = self.arabybot_hour_from, self.arabybot_hour_to
        now = datetime.now(pytz.timezone(self.arabybot_tz or 'UTC'))
        if start == end or (start <= now.hour < end if start < end else now.hour >= start or now.hour < end):
            return False
        opening = now.replace(hour=start % 24, minute=0, second=0, microsecond=0)
        if opening <= now:
            opening += timedelta(1)
        return opening.astimezone(pytz.utc).replace(tzinfo=None)
