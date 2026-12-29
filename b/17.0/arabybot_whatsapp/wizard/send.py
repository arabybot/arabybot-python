from odoo import Command, _, api, fields, models
from odoo.exceptions import UserError
from odoo.tools import format_datetime

from ..models.template import bubble


class ArabyBotSend(models.TransientModel):
    _name = 'arabybot.whatsapp.send'
    _description = 'Send a Document on WhatsApp'

    res_model = fields.Char(required=True, readonly=True)
    res_id = fields.Integer(required=True, readonly=True)
    company_id = fields.Many2one('res.company', compute='_compute_company_id')
    template_id = fields.Many2one(
        'arabybot.whatsapp.template', string='Template', compute='_compute_template_id', store=True, readonly=False,
        domain="[('company_id', '=', company_id)]")
    phone = fields.Char(compute='_compute_phone', store=True, readonly=False)
    lang = fields.Selection(selection='_select_lang', string='Language', compute='_compute_lang', store=True, readonly=False)
    line_ids = fields.One2many('arabybot.whatsapp.send.line', 'send_id', string='Values', compute='_compute_line_ids', store=True, readonly=False)
    file = fields.Char(string='Document', compute='_compute_preview')
    preview = fields.Html(compute='_compute_preview', sanitize=False)
    before = fields.Char(compute='_compute_before')
    warning = fields.Char(compute='_compute_preview')

    @api.model
    def _select_lang(self):
        found = {code for texts in self.env['arabybot.whatsapp.template'].sudo().search([]).mapped('texts') for code in texts or {}}
        names = {code[:2]: name for code, name in self.env['res.lang'].get_installed()}
        return [(code, '%s (%s)' % (names[code[:2]], code) if code[:2] in names else code) for code in sorted(found | {'en'})]

    def _record(self):
        """The document, only for a user who may read it."""
        self.ensure_one()
        # Stored values are computed with all rights: the check is on the user's own.
        record = self.sudo(False).env[self.res_model].browse(self.res_id)
        if not isinstance(record, self.pool['arabybot.whatsapp.mixin']):
            raise UserError(_('This document cannot be sent on WhatsApp.'))
        record.check_access_rights('read')
        record.check_access_rule('read')
        return record.sudo()

    def _rule(self, record):
        """The message this template is used for, so its values are filled in the same way."""
        rules = self.env['arabybot.whatsapp.rule'].sudo().search(
            [('company_id', '=', (record.company_id or self.env.company).id), ('event', 'in', record._arabybot_events()), ('template_id', '=', self.template_id.id)])
        first = record._arabybot_event()
        return rules.filtered(lambda rule: rule.event == first)[:1] or rules[:1]

    @api.depends('res_model', 'res_id')
    def _compute_company_id(self):
        for send in self:
            send.company_id = send._record().company_id or self.env.company

    @api.depends('res_model', 'res_id')
    def _compute_template_id(self):
        for send in self:
            record = send._record()
            rules = self.env['arabybot.whatsapp.rule'].sudo().search(
                [('company_id', '=', send.company_id.id), ('event', 'in', record._arabybot_events()), ('template_id.active', '=', True)])
            send.template_id = (rules.filtered(lambda rule: rule.event == record._arabybot_event())[:1] or rules[:1]).template_id

    @api.depends('res_model', 'res_id')
    def _compute_phone(self):
        for send in self:
            number = send._record()._arabybot_phone()
            send.phone = '+' + number if number else False

    @api.depends('template_id')
    def _compute_lang(self):
        for send in self:
            partner = send._record()._arabybot_partner()
            send.lang = send.template_id.sudo()._pick(partner.lang or send.company_id.partner_id.lang) if send.template_id else False

    @api.depends('template_id', 'lang')
    def _compute_line_ids(self):
        for send in self:
            lines = []
            text = (send.template_id.sudo().texts or {}).get(send.lang)
            if text:
                record = send._record()
                rule = send._rule(record)
                filled = rule._fill(record, self.env['arabybot.whatsapp.message']._odoo_lang(send.lang, record._arabybot_partner())) if rule else {}
                lines = [{'place': index + 1, 'text': filled.get(index + 1, '')} for index in range(text['count'])]
            send.line_ids = [Command.clear()] + [Command.create(line) for line in lines]

    @api.depends('res_model', 'res_id')
    def _compute_before(self):
        for send in self:
            last = self.env['arabybot.whatsapp.message'].sudo().search(
                [('res_model', '=', send.res_model), ('res_id', '=', send.res_id), ('state', 'in', ('sent', 'waiting'))], limit=1) if send._record() else None
            if last:
                last = _('Already sent on WhatsApp on %s.', format_datetime(self.env, last.sent_at, dt_format='short')) if last.state == 'sent' else _('A WhatsApp message about it is waiting to leave.')
            send.before = last or False

    @api.depends('template_id', 'lang', 'line_ids.text')
    def _compute_preview(self):
        for send in self:
            text = (send.template_id.sudo().texts or {}).get(send.lang)
            send.preview = bubble(self.env['arabybot.whatsapp.message']._preview(text, [line.text or '' for line in send.line_ids.sorted('place')])) if text else False
            send.file = send._record()._arabybot_file() if text and text['file'] else False
            send.warning = False
            if not send.template_id and not self.env['arabybot.whatsapp.template'].sudo().search_count([('company_id', '=', send.company_id.id)], limit=1):
                send.warning = _('There is no template yet. An administrator connects ArabyBot in the settings of WhatsApp, and makes the templates there.')
            elif send.template_id and not text:
                send.warning = _('This template has no text in the language you chose.')
            elif text and text['status'] != 'APPROVED':
                send.warning = _('Meta has not approved this template yet: the message waits until it does.')
            elif text and text['file'] and not send._record().get_base_url().startswith('https://'):
                send.warning = _('WhatsApp reads the PDF from the internet, so Odoo needs an https address.')

    def action_send(self):
        self.ensure_one()
        record = self._record()
        company = self.company_id
        text = (self.template_id.sudo().texts or {}).get(self.lang)
        if not text or self.template_id.sudo().company_id != company:
            raise UserError(_('This template has no text in the language you chose.'))
        partner = record._arabybot_partner()
        phone = self.env['arabybot.whatsapp.message']._number(self.phone, partner.country_id or company.country_id)
        if not phone:
            raise UserError(_('This is not a valid phone number. Write it with the country code, for example +20 100 123 4567.'))
        places = [' '.join((line.text or '').split()) for line in self.line_ids.sorted('place')]
        if len(places) != text['count'] or not all(places):
            raise UserError(_('Fill in every value: WhatsApp does not accept an empty one.'))
        rule = self._rule(record)
        message = self.env['arabybot.whatsapp.message'].sudo().create({
            'company_id': company.id, 'res_model': record._name, 'res_id': record.id, 'document': record.display_name, 'partner_id': partner.id,
            'event': rule.event, 'rule_id': rule.id, 'template_id': self.template_id.id, 'phone': phone, 'lang': self.lang, 'places': places, 'by_hand': True,
            'occurrence': 'hand:%s:%s:%s' % (record._name, record.id, self.id),
        })
        message._wake()
        return {
            'type': 'ir.actions.client', 'tag': 'display_notification',
            'params': {'type': 'success', 'message': _('The message is on its way. The answer appears in the notes of the document.'), 'next': {'type': 'ir.actions.act_window_close'}},
        }


class ArabyBotSendLine(models.TransientModel):
    _name = 'arabybot.whatsapp.send.line'
    _description = 'Value of a WhatsApp Message'
    _order = 'place, id'

    send_id = fields.Many2one('arabybot.whatsapp.send', required=True, ondelete='cascade')
    place = fields.Integer(string='Number', readonly=True)
    label = fields.Char(string='Place', compute='_compute_label')
    text = fields.Char(string='Value')

    @api.depends('place')
    def _compute_label(self):
        for line in self:
            line.label = '{{%s}}' % line.place
