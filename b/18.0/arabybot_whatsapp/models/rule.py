import re

from markupsafe import Markup

from odoo import Command, _, api, fields, models
from odoo.exceptions import UserError, ValidationError

from ..api import ArabyBotError

INVOICE = {
    'invoice_new': {
        'model': 'account.move', 'file': True, 'anytime': False, 'values': ['customer', 'number', 'total', 'due'],
        'ar': "أهلًا {{1}}،\nصدرت فاتورتك رقم {{2}} بقيمة {{3}}، وموعد سدادها {{4}}. تجدها مرفقة مع هذه الرسالة.\nشكرًا لك.",
        'fr': "Bonjour {{1}},\nVotre facture {{2}} d'un montant de {{3}} est jointe à ce message. Elle est à régler au plus tard le {{4}}.\nMerci.",
        'en': "Hello {{1}},\nYour invoice {{2}} for {{3}} is attached. It is due on {{4}}.\nThank you.",
    },
    'invoice_reminder': {
        'model': 'account.move', 'file': True, 'anytime': False, 'values': ['customer', 'number', 'rest', 'due'], 'days': '2',
        'ar': "أهلًا {{1}}،\nنذكّرك بالفاتورة رقم {{2}}. المتبقي منها {{3}}، وموعد السداد {{4}}.\nإن كنت قد دفعت فلا داعي لأي إجراء.",
        'fr': "Bonjour {{1}},\nPetit rappel : pour la facture {{2}}, il reste {{3}} à régler au plus tard le {{4}}.\nSi vous avez déjà payé, ne tenez pas compte de ce message.",
        'en': "Hello {{1}},\nA reminder about invoice {{2}}: {{3}} is due on {{4}}.\nIf you have already paid, there is nothing to do.",
    },
    'invoice_overdue': {
        'model': 'account.move', 'file': True, 'anytime': False, 'values': ['customer', 'number', 'rest', 'due'], 'days': '3,10',
        'ar': "أهلًا {{1}}،\nلم يصلنا بعد سداد الفاتورة رقم {{2}}. المتبقي منها {{3}}، وكان موعدها {{4}}.\nإن كنت قد دفعت فأرسل لنا صورة التحويل، وإن احتجت إلى موعد آخر فأخبرنا به.",
        'fr': "Bonjour {{1}},\nLa facture {{2}} n'est pas encore réglée : il reste {{3}}, à payer depuis le {{4}}.\nSi vous avez déjà payé, envoyez-nous le justificatif. S'il vous faut un délai, dites-le-nous.",
        'en': "Hello {{1}},\nInvoice {{2}} is still open: {{3}} was due on {{4}}.\nIf you have already paid, please send us the receipt. If you need another date, tell us.",
    },
    'invoice_paid': {
        'model': 'account.move', 'file': False, 'anytime': True, 'values': ['customer', 'number', 'total'],
        'ar': "شكرًا {{1}}،\nاكتمل سداد الفاتورة رقم {{2}} بقيمة {{3}}، ولا يلزمك أي إجراء آخر.",
        'fr': "Merci {{1}},\nLa facture {{2}} d'un montant de {{3}} est entièrement réglée. Vous n'avez rien d'autre à faire.",
        'en': "Thank you {{1}},\nInvoice {{2}} for {{3}} is fully paid. There is nothing else to do.",
    },
}


class ArabyBotRule(models.Model):
    _name = 'arabybot.whatsapp.rule'
    _description = 'WhatsApp Message to Customers'
    _order = 'sequence, id'

    company_id = fields.Many2one('res.company', required=True, readonly=True, index=True, default=lambda self: self.env.company)
    sequence = fields.Integer()
    event = fields.Selection(selection='_select_event', string='Message', required=True, readonly=True)
    enabled = fields.Boolean(string='On')
    template_id = fields.Many2one('arabybot.whatsapp.template', string='Template', domain="[('company_id', '=', company_id)]")
    languages = fields.Char(related='template_id.languages')
    shown = fields.Html(related='template_id.shown', string='Text', sanitize=False)
    dated = fields.Boolean(compute='_compute_ready')
    days = fields.Char(help='In days, with commas between them: 3,10')
    value_ids = fields.One2many('arabybot.whatsapp.rule.value', 'rule_id', string='What goes in each place')
    ready = fields.Html(string='Ready text', compute='_compute_ready', sanitize=False)

    def init(self):
        self.env.cr.execute('CREATE UNIQUE INDEX IF NOT EXISTS arabybot_whatsapp_rule_once ON arabybot_whatsapp_rule (company_id, event)')

    @api.model
    def _events(self):
        """What a customer can be told. Other modules add their own documents here."""
        return dict(INVOICE)

    @api.model
    def _select_event(self):
        return [
            ('invoice_new', _('New invoice')),
            ('invoice_reminder', _('Reminder before the due date')),
            ('invoice_overdue', _('Reminder after the due date')),
            ('invoice_paid', _('Invoice paid')),
        ]

    @api.depends('event')
    def _compute_ready(self):
        events = self._events()
        for rule in self:
            about = events.get(rule.event)
            rule.dated = bool(about and 'days' in about)
            if not about:
                rule.ready = False
                continue
            help_text = (_('In ArabyBot, make a template named %s, category Utility, with a document as its header: that is where the PDF goes.')
                         if about['file'] else _('In ArabyBot, make a template named %s, category Utility.'))
            texts = Markup().join(
                Markup('<blockquote dir="%s" style="border-inline-start:3px solid #25d366;padding:4px 12px;margin:10px 0;white-space:pre-line">%s</blockquote>')
                % ('rtl' if code == 'ar' else 'ltr', about[code]) for code in ('ar', 'fr', 'en'))
            rule.ready = Markup('<p>%s</p><p>%s</p>%s') % (
                Markup(help_text) % Markup('<code>odoo_%s</code>') % rule.event,
                _('Copy the text in the languages of your customers. Once Meta has approved it, refresh the templates: this one is chosen by itself.'), texts)

    @api.depends('event')
    def _compute_display_name(self):
        names = dict(self._select_event())
        for rule in self:
            rule.display_name = names.get(rule.event) or rule.event

    @api.constrains('enabled', 'template_id')
    def _check_template(self):
        for rule in self:
            if rule.enabled and not rule.template_id:
                raise ValidationError(_('Choose a template before you turn this message on.'))

    @api.constrains('days')
    def _check_days(self):
        for rule in self:
            if rule.days and not re.fullmatch(r'\s*\d{1,3}(\s*[,،]\s*\d{1,3})*\s*', rule.days):
                raise ValidationError(_('Write the days as numbers with commas between them, for example 3,10.'))

    def _day_list(self):
        return sorted({int(day) for day in re.findall(r'\d+', self.days or '')})

    @api.onchange('template_id')
    def _onchange_template_id(self):
        self.value_ids = [Command.clear()] + [Command.create(line) for line in self._lines()]

    def _lines(self):
        """The places of the chosen template, each with the value it most likely needs."""
        self.ensure_one()
        texts = (self.template_id.texts or {}).values()
        names = next((one['names'] for one in texts if one['names']), [])
        usual = self._events().get(self.event, {}).get('values', [])
        known = dict(self.env['arabybot.whatsapp.rule.value']._select_value())
        lines = []
        for index in range(self.template_id.count):
            name = names[index] if index < len(names) else ''
            value = name if name in known else usual[index] if index < len(usual) else 'number'
            lines.append({'place': index + 1, 'name': name, 'value': value})
        return lines

    @api.model
    def _make(self, companies):
        """One line for each message and company: they are made here and never by hand."""
        events = self._events()
        order = [event for event, _label in self._select_event()]
        old = self.sudo().search([('company_id', 'in', companies.ids)])
        there = {(rule.company_id.id, rule.event) for rule in old}
        return old | self.sudo().create([
            {'company_id': company.id, 'event': event, 'sequence': order.index(event), 'days': events[event].get('days')}
            for company in companies for event in order if (company.id, event) not in there])

    def _hand_templates(self):
        for rule in self.filtered(lambda one: not one.template_id):
            template = self.env['arabybot.whatsapp.template'].sudo().search(
                [('company_id', '=', rule.company_id.id), ('name', '=', 'odoo_' + rule.event)], limit=1)
            if template:
                rule.template_id = template
                rule.value_ids = [Command.clear()] + [Command.create(line) for line in rule._lines()]

    @api.model
    def _refresh(self, company):
        try:
            return self.env['arabybot.whatsapp.template']._sync(company)
        except ArabyBotError as error:
            raise UserError(str(error)) from error

    def action_refresh(self):
        self._refresh(self.env.company)
        return {'type': 'ir.actions.client', 'tag': 'soft_reload'}

    def _fill(self, record, lang):
        """The text of each place for this document, in the customer's language."""
        self.ensure_one()
        return {line.place: record._arabybot_text(line.value, line.path, lang) for line in self.value_ids}


class ArabyBotRuleValue(models.Model):
    _name = 'arabybot.whatsapp.rule.value'
    _description = 'Value in a WhatsApp Message'
    _order = 'place, id'

    rule_id = fields.Many2one('arabybot.whatsapp.rule', required=True, ondelete='cascade', index=True)
    place = fields.Integer(string='Number', readonly=True)
    name = fields.Char(readonly=True)
    label = fields.Char(string='Place', compute='_compute_label')
    value = fields.Selection(selection='_select_value', required=True, default='customer')
    path = fields.Char(string='Field', help='The technical name of a field of the document, for example ref or partner_id.vat')

    @api.model
    def _select_value(self):
        return [
            ('customer', _('Customer')),
            ('contact', _('Contact')),
            ('number', _('Document number')),
            ('total', _('Total')),
            ('rest', _('What is left to pay')),
            ('due', _('Due date, or last day of the quotation')),
            ('date', _('Date of the document')),
            ('ref', _("The customer's reference")),
            ('seller', _('Salesperson')),
            ('company', _('Our company')),
            ('link', _('Link to the document, with online payment')),
            ('field', _('Another field')),
        ]

    @api.depends('place', 'name')
    def _compute_label(self):
        for line in self:
            line.label = '{{%s}}' % (line.name or line.place)

    @api.constrains('value', 'path')
    def _check_path(self):
        for line in self.filtered(lambda one: one.value == 'field'):
            model = self.env[self.env['arabybot.whatsapp.rule']._events()[line.rule_id.event]['model']]
            for name in (line.path or '').strip().split('.'):
                field = model._fields.get(name) if model is not None else None
                if field is None or field.type in ('binary', 'json', 'properties'):
                    raise ValidationError(_('There is no field “%s” that can be written in a message.', line.path or ''))
                model = self.env[field.comodel_name] if field.relational else None
