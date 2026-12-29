from datetime import timedelta

from odoo import Command, fields
from odoo.tests import tagged

from odoo.addons.account.tests.common import AccountTestInvoicingCommon
from odoo.addons.arabybot_whatsapp.tests.common import ArabyBotCase


@tagged('post_install', '-at_install')
class TestSale(ArabyBotCase, AccountTestInvoicingCommon):

    def setUp(self):
        super().setUp()
        self._may('sales_team.group_sale_manager')
        self._arabybot_start(self.env.company)
        customer = self.env['res.partner'].create({'name': 'Nour Trading', 'phone': '+20 100 123 4567', 'country_id': self.env.ref('base.eg').id})
        self.order = self.env['sale.order'].create({
            'partner_id': customer.id, 'validity_date': fields.Date.today() + timedelta(10),
            'order_line': [Command.create({'name': 'Chair', 'product_id': self.product_a.id, 'product_uom_qty': 2, 'price_unit': 250})]})

    def test_quotation_and_order(self):
        self._rule_on('proposal_new')
        self._rule_on('order_new')
        self.order.action_quotation_sent()
        self.messages._cron()
        self.order.action_confirm()
        self.messages._cron()
        self.assertEqual([one['template'] for one in self.sent], ['odoo_proposal_new', 'odoo_order_new'])
        for one in self.sent:
            self.assertEqual(one['variables'][:2], ['Nour Trading', self.order.name])
            self.assertIn('/my/orders/%s?' % self.order.id, one['header']['link'])
            self.assertIn('access_token=', one['header']['link'])

    def test_confirmed_before_the_quotation_left(self):
        self._rule_on('proposal_new')
        self.order.action_quotation_sent()
        self.order.action_confirm()
        self.messages._cron()
        self.assertEqual(self._of(self.order).mapped('state'), ['skipped'])

    def test_button(self):
        action = self.order.action_arabybot_whatsapp()
        wizard = self.env[action['res_model']].with_context(**action['context']).create({})
        self.assertEqual(wizard.template_id.name, 'odoo_proposal_new')
        wizard.action_send()
        self.messages._cron()
        self.assertEqual(len(self.sent), 1)
        for value in dict(self.env['arabybot.whatsapp.rule.value']._select_value()):
            if value != 'field':
                self.assertOneLine(self.order._arabybot_text(value, '', 'en_US'))
