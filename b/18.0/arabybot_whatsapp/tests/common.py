import re
from unittest.mock import patch

from .. import api as arabybot
from ..models.message import ArabyBotMessage

FILE = {'link': 'https://example.com/file.pdf', 'filename': 'file.pdf'}


def answer_template(name, language, count, file=False, status='APPROVED', names=None, category='UTILITY'):
    example = {'to': '20XXXXXXXXXX', 'template': name, 'language': language, 'variables': (
        {key: 'VALUE' for key in names} if names else ['VALUE_%d' % (index + 1) for index in range(count)])}
    if file:
        example['header'] = FILE
    places = ' '.join('{{%s}}' % (names[index] if names else index + 1) for index in range(count))
    return {'name': name, 'language': language, 'status': status, 'category': category, 'body': '%s %s' % (language, places), 'example': example}


class ArabyBotCase:
    """ArabyBot's answers without the internet: `self.sent` holds what would have left."""

    TEMPLATES = [
        answer_template('odoo_invoice_new', 'en', 4, file=True), answer_template('odoo_invoice_new', 'ar', 4, file=True),
        answer_template('odoo_invoice_reminder', 'en', 4, file=True), answer_template('odoo_invoice_overdue', 'en', 4, file=True),
        answer_template('odoo_invoice_paid', 'en', 3),
        answer_template('odoo_proposal_new', 'en', 4, file=True), answer_template('odoo_order_new', 'en', 3, file=True),
        answer_template('odoo_delivery_done', 'en', 3),
        answer_template('named', 'en_US', 2, names=['number', 'who']), answer_template('code', 'en', 1, category='AUTHENTICATION'),
        {**answer_template('picture', 'en', 0), 'example': {'to': '', 'template': 'picture', 'language': 'en', 'header': {'link': 'https://example.com/a.png'}}},
    ]

    def _arabybot_start(self, company):
        self.sent = []
        self.answers = {}

        def http(method, url, key, body):
            if key != 'abk_right':
                return 401, {'success': False, 'error_code': 'INVALID_KEY', 'message_en': 'The send key is not right.'}
            path = url.split('/api/v1', 1)[1].split('?')[0]
            if (method, path) in self.answers:
                return self.answers[method, path]
            if path == '/me':
                return 200, {'success': True, 'key': 'Odoo', 'numbers': [
                    {'number': '201000000001', 'name': 'Second', 'default': False}, {'number': '201000000000', 'name': 'Nile Office', 'default': True}]}
            if path == '/templates':
                return 200, {'success': True, 'templates': self.TEMPLATES}
            self.sent.append(body)
            return 200, {'success': True, 'id': 500 + len(self.sent), 'message_id': 'wamid.x', 'status': 'accepted', 'to': body['to']}

        for target, name, new in ((arabybot, 'http', http), (ArabyBotMessage, '_commit', lambda self: None)):
            patcher = patch.object(target, name, new)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.env['ir.config_parameter'].sudo().set_param('web.base.url', 'https://erp.example.com')
        company.write({'arabybot_key': 'abk_right', 'arabybot_hour_from': 0, 'arabybot_hour_to': 0, 'arabybot_tz': 'Africa/Cairo'})
        company._arabybot_connect()
        self.messages = self.env['arabybot.whatsapp.message'].sudo()

    def _may(self, *groups):
        field = 'group_ids' if 'group_ids' in self.env.user._fields else 'groups_id'
        self.env.user.sudo().write({field: [(4, self.env.ref(group).id) for group in groups]})

    def _rule_on(self, event, company=None, **values):
        rule = self.env['arabybot.whatsapp.rule'].sudo().search([('company_id', '=', (company or self.env.company).id), ('event', '=', event)])
        rule.write({'enabled': True, **values})
        return rule

    def _of(self, document):
        return self.messages.search([('res_model', '=', document._name), ('res_id', '=', document.id)], order='id')

    def assertOneLine(self, text):
        self.assertTrue(text and not re.search(r'[\n\t]|  ', text), text)
