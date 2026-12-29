import re
from datetime import datetime

import babel
import babel.dates

from odoo import _, fields, models
from odoo.tools.misc import formatLang

ARABIC_DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789')


class ArabyBotMixin(models.AbstractModel):
    """What a document needs for its messages: the customer, their phone, the values, and a link to its PDF."""
    _name = 'arabybot.whatsapp.mixin'
    _description = 'Document That Can Be Sent on WhatsApp'

    def _arabybot_partner(self):
        return self.partner_id

    def _arabybot_event(self):
        """The message the button starts with."""
        return ''

    def _arabybot_events(self):
        """The messages that can be sent about this document."""
        return [event for event, about in self.env['arabybot.whatsapp.rule']._events().items() if about['model'] == self._name]

    def _arabybot_stale(self, event):
        """Why a waiting message is no longer true, or nothing."""
        return ''

    def _arabybot_phone(self):
        """The customer's number as digits with the country code, or nothing: the contact first, then the company."""
        partner = self._arabybot_partner()
        country = partner.country_id or partner.commercial_partner_id.country_id or self.company_id.country_id
        for who in partner | partner.commercial_partner_id:
            for field in ('mobile', 'phone'):
                number = field in who._fields and self.env['arabybot.whatsapp.message']._number(who[field], who.country_id or country)
                if number:
                    return number
        return ''

    def _arabybot_link(self):
        """The document's own PDF, at the address its customer portal gives it."""
        self.ensure_one()
        document = self.sudo()
        base = document.get_base_url().rstrip('/')
        return base + document.get_portal_url(report_type='pdf', download=True)

    def _arabybot_file(self):
        return re.sub(r'[^\w\-.]+', '-', self._arabybot_text('number', '', 'en_US')).strip('-') + '.pdf'

    def _arabybot_money(self, amount, currency, lang):
        return '%s %s' % (formatLang(self.with_context(lang=lang).env, amount, digits=currency.decimal_places), currency.name)

    def _arabybot_day(self, day, lang):
        if not day:
            return ''
        if isinstance(day, datetime):
            day = fields.Datetime.context_timestamp(self.with_context(tz=self.company_id.sudo().arabybot_tz), day).date()
        try:
            locale = babel.Locale.parse(lang)
        except (ValueError, babel.UnknownLocaleError):
            locale = babel.Locale('en')
        # Not Odoo's own format_date: it writes the month in another language when this one is not installed.
        return babel.dates.format_date(day, 'd MMMM yyyy', locale=locale)

    def _arabybot_value(self, value, lang):
        """The values every document has. Each document adds its own."""
        partner = self._arabybot_partner()
        return {
            'customer': lambda: partner.commercial_partner_id.name or partner.name,
            'contact': lambda: partner.name or partner.commercial_partner_id.name,
            'number': lambda: self.name,
            'company': lambda: self.company_id.name,
            'seller': lambda: self.user_id.name if 'user_id' in self._fields else '',
            'link': lambda: self.get_base_url().rstrip('/') + self.get_portal_url() if 'access_token' in self._fields else '',
        }.get(value, lambda: '')()

    def _arabybot_text(self, value, path, lang):
        """One value, on one line: WhatsApp refuses a value that is empty or has a line break in it."""
        self.ensure_one()
        document = self.sudo().with_context(lang=lang)
        if value == 'field':
            text = document._arabybot_field(path or '', lang)
        else:
            text = document._arabybot_value(value, lang)
        return re.sub(r'\s+', ' ', str(text or '')).strip()[:500] or '-'

    def _arabybot_field(self, path, lang):
        *way, last = path.strip().split('.')
        record = self
        for name in way:
            record = record[name][:1]
        field = record._fields[last]
        content = record[last]
        if field.relational:
            return ', '.join(content.mapped('display_name'))
        if field.type == 'monetary':
            return self._arabybot_money(content, record[field.get_currency_field(record)] or self.company_id.currency_id, lang)
        if field.type in ('date', 'datetime'):
            return self._arabybot_day(content, lang)
        if field.type == 'selection':
            return dict(field._description_selection(record.env)).get(content, '')
        if field.type == 'boolean':
            return _('Yes') if content else _('No')
        return re.sub(r'<[^>]+>', ' ', str(content or '')) if field.type == 'html' else content

    def _arabybot_queue(self, event, occasion=''):
        """Put a message in the queue, once for each document and occasion. It leaves when the work in hand is saved."""
        messages = self.env['arabybot.whatsapp.message']
        rules = {}
        for document in self:
            company = document.company_id or self.env.company
            if company not in rules:
                rules[company] = self.env['arabybot.whatsapp.rule'].sudo().search(
                    [('company_id', '=', company.id), ('event', '=', event), ('enabled', '=', True)], limit=1)
            if rules[company] and company.sudo().arabybot_key:
                messages |= messages._add(document, rules[company], occasion)
        return messages

    def action_arabybot_whatsapp(self):
        self.ensure_one()
        return {
            'type': 'ir.actions.act_window', 'name': _('Send on WhatsApp'), 'res_model': 'arabybot.whatsapp.send',
            'view_mode': 'form', 'target': 'new', 'context': {'default_res_model': self._name, 'default_res_id': self.id},
        }
