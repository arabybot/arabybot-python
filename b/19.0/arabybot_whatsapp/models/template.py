from markupsafe import Markup

from odoo import api, fields, models

from .. import api as arabybot


def bubble(text):
    """A message as it is read: each one starts from the side of its own language, whatever the language of the screen."""
    return Markup('<div dir="auto" style="white-space:pre-line">%s</div>') % text


class ArabyBotTemplate(models.Model):
    _name = 'arabybot.whatsapp.template'
    _description = 'WhatsApp Template'
    _order = 'name'

    name = fields.Char(required=True, readonly=True)
    company_id = fields.Many2one('res.company', required=True, readonly=True, index=True)
    active = fields.Boolean(default=True)
    texts = fields.Json(readonly=True, help='What ArabyBot says about each language of the template')
    languages = fields.Char(compute='_compute_texts', store=True)
    shown = fields.Html(string='Text', compute='_compute_shown', sanitize=False)
    count = fields.Integer(string='Values', compute='_compute_texts', store=True)
    file = fields.Boolean(string='With a document', compute='_compute_texts', store=True)
    waiting = fields.Boolean(string='Waits for Meta', compute='_compute_texts', store=True, help='At least one language is not approved yet')

    @api.depends('texts')
    def _compute_texts(self):
        for template in self:
            texts = template.texts or {}
            template.languages = ', '.join(sorted(texts))
            template.count = max([one['count'] for one in texts.values()], default=0)
            template.file = any(one['file'] for one in texts.values())
            template.waiting = any(one['status'] != 'APPROVED' for one in texts.values())

    @api.depends('texts')
    def _compute_shown(self):
        for template in self:
            texts = template.texts or {}
            template.shown = Markup().join(Markup('<div class="text-muted small mt-3">%s</div>%s') % (code, bubble(texts[code]['body'])) for code in sorted(texts)) or False

    @api.model
    def _sync(self, company):
        """Bring the templates of the company's number, and hand each ready one to the message it was written for."""
        company = company.sudo()
        found = arabybot.templates(company._arabybot_url(), company.arabybot_key, company.arabybot_from)
        old = self.sudo().with_context(active_test=False).search([('company_id', '=', company.id)])
        by_name = {template.name: template for template in old}
        for name, texts in found.items():
            if name in by_name:
                by_name[name].write({'texts': texts, 'active': True})
            else:
                self.sudo().create({'name': name, 'company_id': company.id, 'texts': texts})
        old.filtered(lambda template: template.name not in found).write({'active': False})
        self.env['arabybot.whatsapp.rule'].sudo()._make(company)._hand_templates()
        return len(found)

    def _pick(self, lang):
        """The language to send: the customer's own, then English, then whatever there is. Approved ones first."""
        self.ensure_one()
        texts = self.texts or {}
        lang = lang or 'en_US'
        ready = {code for code in texts if texts[code]['status'] == 'APPROVED'} or set(texts)
        for wanted in (lang, lang[:2]):
            if wanted in ready:
                return wanted
        for start in (lang[:2], 'en'):
            near = sorted(code for code in ready if code[:2] == start)
            if near:
                return near[0]
        return sorted(ready)[0] if ready else ''

    def action_refresh(self):
        self.env['arabybot.whatsapp.rule']._refresh(self.env.company)
        return {'type': 'ir.actions.client', 'tag': 'soft_reload'}
