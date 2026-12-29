import logging
import re
import time
from datetime import datetime, timedelta

import pytz
from markupsafe import Markup

from odoo import _, api, fields, models

from odoo.addons.phone_validation.tools import phone_validation

from .. import api as arabybot
from .mixin import ARABIC_DIGITS
from .template import bubble

_logger = logging.getLogger(__name__)

RETRY = (2, 10, 60, 360)  # Minutes to wait after each try that got no answer
LATE = 3                  # A reminder still goes when the server was off on its day, up to so many days after
RUN = 50                  # Seconds one run of the queue may take


class NotSent(Exception):
    """This message does not go out, and here is why."""

    def __init__(self, state, why):
        super().__init__(why)
        self.state = state


class ArabyBotMessage(models.Model):
    _name = 'arabybot.whatsapp.message'
    _description = 'WhatsApp Message'
    _order = 'id desc'
    _rec_name = 'document'

    company_id = fields.Many2one('res.company', required=True, readonly=True, index=True)
    res_model = fields.Char(string='Document model', required=True, readonly=True)
    res_id = fields.Many2oneReference(string='Document ID', model_field='res_model', required=True, readonly=True)
    document = fields.Char(readonly=True)
    partner_id = fields.Many2one('res.partner', string='Customer', readonly=True, index='btree_not_null')
    phone = fields.Char(readonly=True)
    event = fields.Selection(selection=lambda self: self.env['arabybot.whatsapp.rule']._select_event(), string='Message', readonly=True)
    rule_id = fields.Many2one('arabybot.whatsapp.rule', readonly=True, ondelete='set null')
    template_id = fields.Many2one('arabybot.whatsapp.template', readonly=True, ondelete='set null')
    lang = fields.Char(string='Language', readonly=True)
    places = fields.Json(readonly=True)
    body = fields.Text(readonly=True)
    shown = fields.Html(string='Text', compute='_compute_shown', sanitize=False)
    by_hand = fields.Boolean(readonly=True)
    occurrence = fields.Char(required=True, readonly=True, help='One document gets each message once')
    state = fields.Selection([
        ('waiting', 'Waiting'), ('sent', 'Sent'), ('failed', 'Not sent'), ('unknown', 'May have arrived'), ('skipped', 'Not needed'),
    ], default='waiting', required=True, readonly=True, index=True)
    note = fields.Char(readonly=True)
    attempts = fields.Integer(readonly=True)
    send_after = fields.Datetime(readonly=True, default=fields.Datetime.now)
    sent_at = fields.Datetime(readonly=True)
    remote_id = fields.Char(string='ArabyBot ID', readonly=True)

    def init(self):
        self.env.cr.execute('CREATE UNIQUE INDEX IF NOT EXISTS arabybot_whatsapp_message_once ON arabybot_whatsapp_message (occurrence)')

    @api.depends('body')
    def _compute_shown(self):
        for message in self:
            message.shown = bubble(message.body) if message.body else False

    # ---- Numbers -------------------------------------------------------------------------------------------------

    @api.model
    def _number(self, number, country):
        """Digits with the country code, or nothing when it is not a phone number."""
        number = (number or '').translate(ARABIC_DIGITS).strip()
        if not number or re.search(r'[^\W\d_]', number):
            return ''
        try:
            full = phone_validation.phone_format(number, country.code or None, country.phone_code or None, force_format='E164', raise_exception=True)
        except Exception:  # Each version of Odoo has its own error for a wrong number
            return ''
        return arabybot.digits(full) if (full or '').startswith('+') else ''

    # ---- The queue -----------------------------------------------------------------------------------------------

    @api.model
    def _add(self, document, rule, occasion=''):
        occurrence = '%s:%s:%s:%s' % (rule.event, document._name, document.id, occasion)
        if self.sudo().search_count([('occurrence', '=', occurrence)], limit=1):
            return self.browse()
        message = self.sudo().create({
            'company_id': rule.company_id.id, 'res_model': document._name, 'res_id': document.id, 'document': document.display_name,
            'partner_id': document._arabybot_partner().id, 'event': rule.event, 'rule_id': rule.id, 'template_id': rule.template_id.id,
            'occurrence': occurrence,
        })
        message._wake()
        return message

    @api.model
    def _wake(self):
        self.env.ref('arabybot_whatsapp.cron').sudo()._trigger()

    @api.model
    def _cron(self):
        self._add_dated()
        self._commit()
        self._run()

    def _commit(self):
        """Each message is written down as soon as it has left: a fault in the next one must not send it again."""
        self.env.cr.commit()

    @api.model
    def _today(self, company):
        return datetime.now(pytz.timezone(company.arabybot_tz or 'UTC')).date()

    @api.model
    def _add_dated(self):
        """Reminders: an invoice gets the nearest one of its days, and none that is long past."""
        for rule in self.env['arabybot.whatsapp.rule'].sudo().search([('enabled', '=', True), ('event', 'in', ('invoice_reminder', 'invoice_overdue'))]):
            days = rule._day_list()
            if not days or not rule.company_id.arabybot_key:
                continue
            today = self._today(rule.company_id)
            before = rule.event == 'invoice_reminder'
            due = (('invoice_date_due', '>=', today), ('invoice_date_due', '<=', today + timedelta(days[-1]))) if before else (
                ('invoice_date_due', '>=', today - timedelta(days[-1] + LATE)), ('invoice_date_due', '<=', today - timedelta(max(days[0], 1))))
            invoices = self.env['account.move'].sudo().search([
                ('company_id', '=', rule.company_id.id), ('move_type', '=', 'out_invoice'), ('state', '=', 'posted'),
                ('payment_state', 'in', ('not_paid', 'partial')), *due])
            for invoice in invoices:
                left = abs((invoice.invoice_date_due - today).days)
                # Before: 5 and 2 days, 3 left: the one of 5 days, two days late. After: 3 and 10 days, 11 gone: the one of 10.
                day = min((one for one in days if one >= left), default=None) if before else max((one for one in days if one <= left), default=None)
                if day is None or abs(day - left) > LATE:
                    continue
                if self.sudo().search_count([
                    ('res_model', '=', 'account.move'), ('res_id', '=', invoice.id), ('by_hand', '=', False),
                    ('create_date', '>=', fields.Datetime.now() - timedelta(hours=20))], limit=1):
                    continue  # It heard from us today already
                self._add(invoice, rule, '%s:%s' % (invoice.invoice_date_due, day))

    @api.model
    def _run(self):
        started = time.monotonic()
        while time.monotonic() - started < RUN:
            message = self.sudo().search([('state', '=', 'waiting'), ('send_after', '<=', fields.Datetime.now())], order='id', limit=1)
            if not message:
                return
            message._send()
            message._commit()
        self._wake()

    def _send(self):
        self.ensure_one()
        company = self.company_id
        try:
            with self.env.cr.savepoint():
                to, template, lang, places, link = self._compose()
        except NotSent as why:
            return self._finish(why.state, str(why))
        except Exception as error:
            _logger.exception('WhatsApp message %s could not be written', self.id)
            return self._finish('failed', '%s: %s' % (type(error).__name__, error))
        if not self.by_hand and not self.env['arabybot.whatsapp.rule']._events()[self.event]['anytime']:
            later = company._arabybot_opening()
            if later:
                return self.write({'send_after': later})
        self._commit()  # The PDF is fetched while we wait for the answer: the key in its address must be saved by then.
        text = template.texts[lang]
        body = {
            'to': to, 'template': template.name, 'language': lang, 'reference': self._reference(),
            'variables': {text['names'][index]: place for index, place in enumerate(places)} if text['names'] else places,
        }
        if link:
            body['header'] = link
        if company.arabybot_from:
            body['from'] = arabybot.digits(company.arabybot_from)
        try:
            answer = arabybot.call(company._arabybot_url(), company.arabybot_key, 'POST', '/messages/template', body)
        except arabybot.ArabyBotError as error:
            return self._refused(error)
        self.write({'remote_id': str(answer.get('id') or ''), 'sent_at': fields.Datetime.now(), 'attempts': self.attempts + 1})
        if company.arabybot_problem:
            company.arabybot_problem = False
        self._finish('sent', '')

    def _reference(self):
        """The same for every try of one message, and never the same in two databases."""
        return 'odoo-%s-%s' % (self.env['ir.config_parameter'].sudo().get_param('database.uuid', '')[:8], self.id)

    def _record(self):
        self.ensure_one()
        return self.env[self.res_model].sudo().browse(self.res_id).exists() if self.res_model in self.env else None

    def _compose(self):
        """Everything the message needs, or NotSent."""
        record = self._record()
        if not record:
            raise NotSent('skipped', _('The document was deleted.'))
        record = record.with_company(self.company_id)
        partner = record._arabybot_partner()
        if not self.by_hand:
            stale = record._arabybot_stale(self.event)
            if stale:
                raise NotSent('skipped', stale)
            if self.company_id.arabybot_consent and not (partner.arabybot_consent or partner.commercial_partner_id.arabybot_consent):
                raise NotSent('skipped', _('The customer has not agreed to WhatsApp messages.'))
        to = self.by_hand and self.phone or record._arabybot_phone()
        if not to:
            raise NotSent('failed', _('The customer has no valid phone number.'))
        self.phone = to
        if not self.by_hand and self.env['phone.blacklist'].sudo().search_count([('number', '=', '+' + to), ('active', '=', True)], limit=1):
            raise NotSent('skipped', _("The number is in Odoo's list of phone numbers not to write to."))
        template = self.template_id
        lang = self.lang if self.by_hand else template._pick(partner.lang or self.company_id.partner_id.lang) if template else ''
        text = (template.texts or {}).get(lang) if template and template.active else None
        if not text:
            raise NotSent('failed', _('The template is no longer in ArabyBot. Choose another one.'))
        if self.by_hand:
            places = list(self.places or [])
        else:
            filled = self.rule_id._fill(record, self._odoo_lang(lang, partner))
            places = [filled.get(index + 1, '-') for index in range(text['count'])]
        link = None
        if text['file']:
            link = {'link': record._arabybot_link(), 'filename': record._arabybot_file()}
            if not link['link'].startswith('https://'):
                raise NotSent('failed', _('WhatsApp reads the PDF from the internet, so Odoo needs an https address. Its address now is %s', record.get_base_url()))
        self.write({'body': self._preview(text, places), 'lang': lang})
        return to, template, lang, places, link

    @api.model
    def _odoo_lang(self, lang, partner):
        """Amounts and dates in the language of the text, not of the customer when the template lacks it."""
        installed = [code for code, _name in self.env['res.lang'].get_installed()]
        if partner.lang and partner.lang[:2] == lang[:2]:
            return partner.lang
        return next((code for code in installed if code[:2] == lang[:2]), 'en_US')

    @api.model
    def _preview(self, text, places):
        body = text['body']
        for index, place in enumerate(places):
            name = text['names'][index] if index < len(text['names']) else index + 1
            body = re.sub(r'\{\{\s*%s\s*\}\}' % re.escape(str(name)), lambda _match, place=place: place, body)
        return body

    def _refused(self, error):
        if error.kind == arabybot.ACCOUNT:
            # The others would be refused too: they wait an hour, and the settings say why.
            self.company_id.arabybot_problem = str(error)
            return self.sudo().search([('company_id', '=', self.company_id.id), ('state', '=', 'waiting')]).write({
                'send_after': fields.Datetime.now() + timedelta(hours=1), 'note': str(error)})
        if error.kind == arabybot.LATER and self.attempts < len(RETRY):
            return self.write({
                'send_after': fields.Datetime.now() + timedelta(minutes=RETRY[self.attempts]), 'attempts': self.attempts + 1, 'note': str(error)})
        self.attempts += 1
        self._finish('unknown' if error.kind == arabybot.UNCERTAIN else 'failed', str(error))

    def _finish(self, state, note):
        self.write({'state': state, 'note': note})
        record = self._record()
        if not record or state == 'skipped':
            return
        what = dict(self._fields['event']._description_selection(self.env)).get(self.event) or self.template_id.name or ''
        lines = {
            'sent': _('Sent on WhatsApp to %(phone)s: %(what)s', phone='\u200e+%s\u200e' % self.phone, what=what),
            'failed': _('Not sent on WhatsApp: %(what)s. %(why)s', what=what, why=note),
            'unknown': _('This WhatsApp message may have arrived: %(what)s. %(why)s', what=what, why=note),
        }
        text = Markup('<p>%s</p>') % lines[state]
        if state == 'sent' and self.body:
            text += Markup('<blockquote>%s</blockquote>') % bubble(self.body)
        record.message_post(body=text, subtype_xmlid='mail.mt_note')

    # ---- Buttons -------------------------------------------------------------------------------------------------

    def action_again(self):
        for message in self.filtered(lambda one: one.state in ('failed', 'unknown', 'skipped')):
            # A message that may have arrived keeps its reference: when it did arrive, no second one leaves.
            message.write({'state': 'waiting', 'attempts': 0, 'note': False, 'send_after': fields.Datetime.now(), 'by_hand': message.by_hand})
        self._wake()

    def action_cancel(self):
        self.filtered(lambda one: one.state == 'waiting').write({'state': 'skipped', 'note': _('Stopped by %s', self.env.user.name)})

    def action_open(self):
        self.ensure_one()
        return {'type': 'ir.actions.act_window', 'res_model': self.res_model, 'res_id': self.res_id, 'view_mode': 'form', 'views': [(False, 'form')]}
