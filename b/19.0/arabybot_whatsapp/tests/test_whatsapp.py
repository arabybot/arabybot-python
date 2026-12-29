from datetime import date, datetime, timedelta
from unittest.mock import patch

from odoo import fields
from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.tests import Form, tagged

from odoo.addons.account.tests.common import AccountTestInvoicingCommon

from .. import api as arabybot
from ..models import res_company
from ..models.message import ArabyBotMessage
from .common import ArabyBotCase


@tagged('post_install', '-at_install')
class TestWhatsApp(ArabyBotCase, AccountTestInvoicingCommon):

    def setUp(self):
        super().setUp()
        self.company = self.env.company
        self.company.country_id = self.env.ref('base.eg')
        self._arabybot_start(self.company)
        self.customer = self.env['res.partner'].create(
            {'name': 'Nour Trading', 'phone': '٠١٠٠ ١٢٣ ٤٥٦٧', 'country_id': self.env.ref('base.eg').id, 'email': 'nour@example.com'})

    def _invoice(self, move_type='out_invoice', due=None, day=None, post=True, partner=None):
        day = day or fields.Date.today()
        move = self.init_invoice(move_type, partner=partner or self.customer, invoice_date=day, amounts=[1500.0])
        move.write({'invoice_payment_term_id': False, 'invoice_date_due': due or day + timedelta(14)})
        if post:
            move.action_post()
        return move

    def _pay(self, move):
        self.env['account.payment.register'].with_context(active_model='account.move', active_ids=move.ids).create({'payment_date': fields.Date.today()})._create_payments()

    # ---- The account ----

    def test_connect(self):
        self.assertEqual(self.company.arabybot_number, '+201000000000 (Nile Office)', 'the number the account sends from by default')
        found = self.env['arabybot.whatsapp.template'].search([('company_id', '=', self.company.id)])
        self.assertIn('odoo_invoice_new', found.mapped('name'))
        self.assertNotIn('code', found.mapped('name'), 'login codes are not for documents')
        self.assertNotIn('picture', found.mapped('name'), 'this module cannot fill a picture')
        rule = self._rule_on('invoice_new')
        self.assertEqual(rule.template_id.name, 'odoo_invoice_new', 'the ready template is chosen by itself')
        self.assertEqual(rule.value_ids.mapped('value'), ['customer', 'number', 'total', 'due'])
        self.assertIn('odoo_invoice_new', rule.ready)
        self.company.arabybot_from = '+20 100 000 0001'
        self.company._arabybot_connect()
        self.assertEqual(self.company.arabybot_number, '+201000000001 (Second)')
        self.company.arabybot_from = '+20 111 111 1111'
        with self.assertRaises(arabybot.ArabyBotError):
            self.company._arabybot_connect()

    def test_settings(self):
        settings = self.env['res.config.settings'].create({'arabybot_key': 'abk_wrong'})
        with self.assertRaisesRegex(UserError, 'not right'):
            settings.execute()
        self.assertFalse(self.company.arabybot_number, 'a wrong key is not connected')
        self.env['res.config.settings'].create({'arabybot_key': 'abk_right'}).execute()
        self.assertEqual(self.company.arabybot_number, '+201000000000 (Nile Office)')
        self.env['res.config.settings'].create({'arabybot_key': False}).execute()
        self.assertFalse(self.company.arabybot_number)
        with self.assertRaises(UserError):
            self.env['res.config.settings'].create({'arabybot_hour_to': 25}).execute()

    def test_template_gone(self):
        rule = self._rule_on('invoice_paid')
        self.answers['GET', '/templates'] = (200, {'success': True, 'templates': []})
        rule.action_refresh()
        self.assertFalse(rule.template_id.active)
        move = self._invoice()
        self._pay(move)
        self.messages._cron()
        self.assertEqual(self._of(move).state, 'failed')
        self.assertFalse(self.sent)

    def test_new_company(self):
        company = self.env['res.company'].create({'name': 'Second company'})
        rules = self.env['arabybot.whatsapp.rule'].sudo().search([('company_id', '=', company.id)])
        self.assertTrue({'invoice_new', 'invoice_reminder', 'invoice_overdue', 'invoice_paid'} <= set(rules.mapped('event')))
        self.assertFalse(any(rules.mapped('enabled')), 'nothing leaves before somebody turns it on')

    # ---- Invoices ----

    def test_new_invoice(self):
        self._rule_on('invoice_new')
        move = self._invoice(due=date(2031, 3, 5))
        message = self._of(move)
        self.assertEqual(message.state, 'waiting')
        self.assertFalse(self.sent, 'nothing leaves while the invoice is being saved')
        self.messages._cron()
        self.assertEqual((message.state, message.remote_id, message.phone), ('sent', '501', '201001234567'))
        body = self.sent[0]
        self.assertEqual((body['to'], body['template'], body['language']), ('201001234567', 'odoo_invoice_new', 'en'))
        self.assertEqual(body['variables'][:2], ['Nour Trading', move.name])
        self.assertIn(move.currency_id.name, body['variables'][2])
        self.assertIn('5 March 2031', body['variables'][3])
        self.assertTrue(body['header']['link'].startswith('https://erp.example.com/my/invoices/%s?' % move.id), body['header'])
        self.assertIn('access_token=' + move.access_token, body['header']['link'])
        self.assertIn('report_type=pdf', body['header']['link'])
        self.assertTrue(body['header']['filename'].endswith('.pdf') and '/' not in body['header']['filename'])
        self.assertTrue(body['reference'].endswith('-%s' % message.id))
        self.assertIn('+201001234567', move.message_ids[0].body)
        self.messages._cron()
        move.button_draft()
        move.action_post()
        self.messages._cron()
        self.assertEqual(len(self.sent), 1, 'one invoice, one message')

    def test_not_for_every_document(self):
        self._rule_on('invoice_new')
        for move in (self._invoice('out_refund'), self._invoice('in_invoice'), self._invoice(day=fields.Date.today() - timedelta(40)), self._invoice(post=False)):
            self.assertFalse(self._of(move), move.move_type)

    def test_off(self):
        self.assertFalse(self._of(self._invoice()))
        self._rule_on('invoice_new')
        self.company.arabybot_key = False
        self.assertFalse(self._of(self._invoice()))

    def test_paid(self):
        self._rule_on('invoice_paid')
        move = self._invoice()
        self.assertFalse(self._of(move))
        self._pay(move)
        self.messages._cron()
        self.assertEqual([one['template'] for one in self.sent], ['odoo_invoice_paid'])
        self.assertNotIn('header', self.sent[0])

    def test_cancelled_before_it_left(self):
        self._rule_on('invoice_new')
        move = self._invoice()
        move.button_draft()
        self.messages._cron()
        self.assertEqual(self._of(move).state, 'skipped')
        self.assertFalse(self.sent)

    # ---- Reminders ----

    def test_reminders(self):
        today = self.messages._today(self.company)
        self._rule_on('invoice_reminder', days='5,2')
        self._rule_on('invoice_overdue', days='3,10')
        moves = {left: self._invoice(due=today + timedelta(left), day=today - timedelta(60)) for left in (9, 5, 4, 2, 0, -1, -3, -5, -10, -13, -14, -40)}
        paid = self._invoice(due=today + timedelta(2), day=today - timedelta(60))
        self._pay(paid)
        self.messages._add_dated()
        got = {left: self._of(move).mapped('occurrence') for left, move in moves.items()}
        day = {left: [int(one.rsplit(':', 1)[1]) for one in found] for left, found in got.items()}
        self.assertEqual(day, {9: [], 5: [5], 4: [5], 2: [2], 0: [2], -1: [], -3: [3], -5: [3], -10: [10], -13: [10], -14: [], -40: []})
        self.assertFalse(self._of(paid))
        self.messages._cron()
        self.assertEqual(len(self.sent), 8, 'nothing twice')

    def test_paid_before_the_reminder(self):
        today = self.messages._today(self.company)
        self._rule_on('invoice_overdue', days='3')
        move = self._invoice(due=today - timedelta(3), day=today - timedelta(60))
        self.messages._add_dated()
        self._pay(move)
        self.messages._cron()
        self.assertEqual(self._of(move).state, 'skipped')

    def test_days(self):
        rule = self._rule_on('invoice_overdue', days='10، 3')
        self.assertEqual(rule._day_list(), [3, 10])
        with self.assertRaises(ValidationError):
            rule.days = 'every week'

    # ---- When, to whom, in which language ----

    def test_hours(self):
        def at(hour):
            class Clock(datetime):
                @classmethod
                def now(cls, tz=None):
                    return tz.localize(datetime(2027, 1, 10, hour, 30))
            return patch.object(res_company, 'datetime', Clock)

        self.company.write({'arabybot_hour_from': 9, 'arabybot_hour_to': 21})
        with at(12):
            self.assertFalse(self.company._arabybot_opening())
        with at(22):
            self.assertEqual(self.company._arabybot_opening(), datetime(2027, 1, 11, 7, 0), '9 in Cairo is 7 in London in winter')
        with at(6):
            self.assertEqual(self.company._arabybot_opening(), datetime(2027, 1, 10, 7, 0))
            self._rule_on('invoice_new')
            self._rule_on('invoice_paid')
            move = self._invoice()
            self._pay(move)
            self.messages._cron()
        self.assertEqual([one['template'] for one in self.sent], ['odoo_invoice_paid'], 'a receipt leaves at once, an invoice waits')
        self.company.write({'arabybot_hour_from': 20, 'arabybot_hour_to': 2})
        with at(23):
            self.assertFalse(self.company._arabybot_opening())
        with at(3):
            self.assertTrue(self.company._arabybot_opening())

    def test_numbers(self):
        egypt, morocco, none = self.env.ref('base.eg'), self.env.ref('base.ma'), self.env['res.country']
        for number, country, right in (
            ('0100 123 4567', egypt, '201001234567'), ('+20 100 123 4567', morocco, '201001234567'), ('00201001234567', egypt, '201001234567'),
            ('0612-345678', morocco, '212612345678'), ('٠٥٠١٢٣٤٥٦٧', self.env.ref('base.sa'), '966501234567'), ('0100 123 4567', none, ''),
            ('123', egypt, ''), ('call the shop', egypt, ''), ('', egypt, ''), (False, egypt, ''),
        ):
            self.assertEqual(self.messages._number(number, country), right, number)

    def test_contact_and_company(self):
        contact = self.env['res.partner'].create({'name': 'Mona', 'parent_id': self.customer.id})
        contact.phone = False
        move = self._invoice(partner=contact)
        self.assertEqual(move._arabybot_phone(), '201001234567', "the contact has no number: the company's")
        self.assertEqual((move._arabybot_text('customer', '', 'en_US'), move._arabybot_text('contact', '', 'en_US')), ('Nour Trading', 'Mona'))
        contact.phone = '0111 222 3344'
        self.assertEqual(move._arabybot_phone(), '201112223344')
        contact.phone = self.customer.phone = False
        self.assertEqual(move._arabybot_phone(), '')
        self._rule_on('invoice_paid')
        self._pay(move)
        self.messages._cron()
        self.assertEqual(self._of(move).state, 'failed')

    def test_consent_and_blacklist(self):
        self._rule_on('invoice_new')
        self.company.arabybot_consent = True
        first = self._invoice()
        self.messages._cron()
        self.assertEqual(self._of(first).state, 'skipped')
        self.customer.arabybot_consent = True
        self.env['phone.blacklist'].sudo().create({'number': '+201001234567'})
        second = self._invoice()
        self.messages._cron()
        self.assertEqual(self._of(second).state, 'skipped')
        self.assertFalse(self.sent)

    def test_language(self):
        self.env['res.lang']._activate_lang('ar_001')
        self.env['res.lang']._activate_lang('fr_FR')
        self._rule_on('invoice_new')
        self._rule_on('invoice_paid')
        self.customer.lang = 'ar_001'
        move = self._invoice(due=date(2031, 3, 5))
        self.messages._cron()
        self.assertEqual(self.sent[0]['language'], 'ar')
        self.assertIn('مارس', self.sent[0]['variables'][3])
        self.customer.lang = 'fr_FR'
        other = self._invoice(due=date(2031, 3, 5))
        self.messages._cron()
        self.assertEqual(self.sent[1]['language'], 'en', 'no French text: English, with an English date')
        self.assertIn('March', self.sent[1]['variables'][3])
        self.assertEqual(self._of(move).lang + self._of(other).lang, 'aren')

    def test_date_in_a_language_that_is_not_installed(self):
        move = self._invoice(due=date(2031, 3, 5))
        self.assertEqual([move._arabybot_day(move.invoice_date_due, lang) for lang in ('fr_FR', 'ar', 'en_US', 'xx_XX')], ['5 mars 2031', '5 مارس 2031', '5 March 2031', '5 March 2031'])
        self.company.arabybot_tz = 'Africa/Cairo'
        self.assertEqual(move._arabybot_day(datetime(2031, 3, 4, 23, 30), 'en_US'), '5 March 2031', 'the day in Cairo, not in London')

    def test_values(self):
        rule = self._rule_on('invoice_new')
        move = self._invoice()
        move.ref = 'PO\n 77'
        for value in dict(rule.value_ids._select_value()):
            if value != 'field':
                self.assertOneLine(move._arabybot_text(value, '', 'en_US'))
        self.assertEqual(move._arabybot_text('ref', '', 'en_US'), 'PO 77')
        for path in ('partner_id.email', 'state', 'amount_untaxed', 'invoice_date', 'invoice_line_ids.name', 'partner_id.country_id'):
            self.assertOneLine(move._arabybot_text('field', path, 'en_US'))
        self.assertEqual(move._arabybot_text('field', 'partner_id.email', 'en_US'), 'nour@example.com')
        self.assertEqual(move._arabybot_text('field', 'partner_id.vat', 'en_US'), '-', 'WhatsApp refuses an empty value')
        rule.value_ids[0].write({'value': 'field', 'path': 'partner_id.email'})
        for wrong in ('nothing', 'partner_id.nothing', 'state.name', '', 'partner_id.image_1920'):
            with self.assertRaises(ValidationError):
                rule.value_ids[0].path = wrong

    def test_named_template(self):
        template = self.env['arabybot.whatsapp.template'].search([('name', '=', 'named'), ('company_id', '=', self.company.id)])
        rule = self._rule_on('invoice_paid')
        with Form(rule) as form:
            form.template_id = template
        self.assertEqual(rule.value_ids.mapped('name'), ['number', 'who'])
        self.assertEqual(rule.value_ids[0].value, 'number', 'a value with our own name is chosen by itself')
        rule.value_ids[1].value = 'customer'
        move = self._invoice()
        self._pay(move)
        self.messages._cron()
        self.assertEqual(self.sent[0]['variables'], {'number': move.name, 'who': 'Nour Trading'})
        self.assertEqual(self._of(move).body, 'en_US %s Nour Trading' % move.name)

    # ---- When ArabyBot says no ----

    def _one(self):
        self._rule_on('invoice_new')
        return self._of(self._invoice())

    def test_no_answer(self):
        message = self._one()
        self.answers['POST', '/messages/template'] = (0, None)
        for minutes in (2, 10, 60, 360):
            message.send_after = fields.Datetime.now()
            self.messages._cron()
            self.assertEqual(message.state, 'waiting')
            self.assertEqual(message.send_after, fields.Datetime.now() + timedelta(minutes=minutes))
        message.send_after = fields.Datetime.now()
        self.messages._cron()
        self.assertEqual(message.state, 'failed')

    def test_account_problem(self):
        first, second = self._one(), self._of(self._invoice())
        self.answers['POST', '/messages/template'] = (402, {'success': False, 'error_code': 'NO_BALANCE', 'message_en': 'The plan has ended.'})
        self.messages._cron()
        self.assertEqual((first + second).mapped('state'), ['waiting', 'waiting'])
        self.assertEqual(self.company.arabybot_problem, 'The plan has ended.')
        self.assertTrue(all(one.send_after > fields.Datetime.now() for one in first + second))
        self.answers.clear()
        (first + second).write({'send_after': fields.Datetime.now()})
        self.messages._cron()
        self.assertEqual((first + second).mapped('state'), ['sent', 'sent'])
        self.assertFalse(self.company.arabybot_problem)

    def test_uncertain(self):
        message = self._one()
        self.answers['POST', '/messages/template'] = (202, {'success': False, 'error_code': 'UNCERTAIN', 'message_en': 'WhatsApp stopped answering.'})
        self.messages._cron()
        self.assertEqual(message.state, 'unknown')
        reference = message._reference()
        self.answers.clear()
        message.action_again()
        self.messages._cron()
        self.assertEqual((message.state, self.sent[0]['reference']), ('sent', reference), 'the same reference never goes out twice')

    def test_refused(self):
        message = self._one()
        self.answers['POST', '/messages/template'] = (422, {'success': False, 'error_code': 'BAD_PHONE', 'message_en': 'The number is not right.'})
        self.messages._cron()
        self.assertEqual((message.state, message.note), ('failed', 'The number is not right.'))
        self.assertIn('The number is not right.', self.env['account.move'].browse(message.res_id).message_ids[0].body)

    def test_fault_in_one_message(self):
        first, second = self._one(), self._of(self._invoice())
        real = ArabyBotMessage._compose

        def broken(message):
            if message.id == first.id:
                raise ZeroDivisionError('a fault')
            return real(message)
        with patch.object(ArabyBotMessage, '_compose', broken), self.assertLogs('odoo.addons.arabybot_whatsapp.models.message', 'ERROR'):
            self.messages._cron()
        self.assertEqual((first.state, second.state), ('failed', 'sent'))

    def test_plain_address(self):
        message = self._one()
        self.env['ir.config_parameter'].sudo().set_param('web.base.url', 'http://localhost:8069')
        self.messages._cron()
        self.assertEqual(message.state, 'failed')
        self.assertIn('https', message.note)

    def test_stop(self):
        message = self._one()
        message.action_cancel()
        self.messages._cron()
        self.assertEqual(message.state, 'skipped')
        self.assertFalse(self.sent)

    # ---- The button ----

    def _wizard(self, move, **values):
        action = move.action_arabybot_whatsapp()
        with Form(self.env[action['res_model']].with_context(**action['context'])) as form:
            for name, value in values.items():
                setattr(form, name, value)
        return form.record if hasattr(form, 'record') else form.save()

    def test_button(self):
        self.company.write({'arabybot_hour_from': 5, 'arabybot_hour_to': 6})
        move = self._invoice(due=date(2031, 3, 5))
        wizard = self._wizard(move)
        self.assertEqual((wizard.template_id.name, wizard.lang, wizard.phone), ('odoo_invoice_new', 'en', '+201001234567'))
        self.assertEqual(wizard.line_ids.mapped('text')[:2], ['Nour Trading', move.name])
        self.assertIn(move.name, wizard.preview)
        self.assertTrue(wizard.file.endswith('.pdf'))
        self.assertFalse(wizard.before)
        wizard.line_ids[0].text = 'Mrs Nour'
        wizard.phone = '0111 222 3344'
        wizard.action_send()
        self.messages._cron()
        self.assertEqual((self.sent[0]['to'], self.sent[0]['variables'][0]), ('201112223344', 'Mrs Nour'), 'by hand it leaves at any hour')
        self.assertTrue(self._wizard(move).before, 'it says that this invoice has been sent')

    def test_button_refuses(self):
        wizard = self._wizard(self._invoice())
        wizard.phone = '12'
        with self.assertRaises(UserError):
            wizard.action_send()
        wizard.phone = '01001234567'
        wizard.line_ids[0].text = ' '
        with self.assertRaises(UserError):
            wizard.action_send()

    def test_rights(self):
        move = self._invoice()
        groups = 'group_ids' if 'group_ids' in self.env['res.users']._fields else 'groups_id'
        plain = self.env['res.users'].create({
            'name': 'Plain', 'login': 'arabybot_plain', 'email': 'plain@example.com', 'company_id': self.company.id,
            'company_ids': [(6, 0, self.company.ids)], groups: [(6, 0, self.env.ref('base.group_user').ids)]})
        with self.assertRaises(AccessError):
            self.company.with_user(plain).read(['arabybot_key'])
        with self.assertRaises(AccessError):
            self.env['arabybot.whatsapp.rule'].with_user(plain).search([])
        with self.assertRaises(AccessError):
            self.env['arabybot.whatsapp.send'].with_user(plain).create({'res_model': 'account.move', 'res_id': move.id}).phone
        with self.assertRaises(UserError):
            self.env['arabybot.whatsapp.send'].create({'res_model': 'res.partner', 'res_id': self.customer.id}).phone
