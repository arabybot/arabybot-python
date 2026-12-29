from odoo import Command
from odoo.tests import tagged

from odoo.addons.account.tests.common import AccountTestInvoicingCommon
from odoo.addons.arabybot_whatsapp.tests.common import ArabyBotCase


@tagged('post_install', '-at_install')
class TestStock(ArabyBotCase, AccountTestInvoicingCommon):

    def setUp(self):
        super().setUp()
        self._may('stock.group_stock_manager')
        self._arabybot_start(self.env.company)
        self.customer = self.env['res.partner'].create({'name': 'Nour Trading', 'phone': '+20 100 123 4567', 'country_id': self.env.ref('base.eg').id})
        self.warehouse = self.env['stock.warehouse'].search([('company_id', '=', self.env.company.id)], limit=1)

    def _move(self, kind):
        line = {'product_id': self.product_a.id, 'product_uom_qty': 1}
        if 'name' in self.env['stock.move']._fields:
            line['name'] = 'Chair'
        picking = self.env['stock.picking'].create({
            'partner_id': self.customer.id, 'picking_type_id': self.warehouse[kind].id, 'origin': 'S00042',
            'location_id': self.warehouse.lot_stock_id.id, 'location_dest_id': self.env.ref('stock.stock_location_customers').id,
            'move_ids': [Command.create({**line, 'location_id': self.warehouse.lot_stock_id.id, 'location_dest_id': self.env.ref('stock.stock_location_customers').id})]})
        picking.action_confirm()
        picking.move_ids.write({'quantity': 1, 'picked': True})
        picking._action_done()
        return picking

    def test_delivery(self):
        self._rule_on('delivery_done')
        picking = self._move('out_type_id')
        self.assertEqual(picking.state, 'done')
        self.messages._cron()
        self.assertEqual([one['template'] for one in self.sent], ['odoo_delivery_done'])
        self.assertEqual(self.sent[0]['variables'], ['Nour Trading', 'S00042', picking.name])
        self.assertFalse(self._of(self._move('int_type_id')), 'a move inside the warehouse is nobody else\'s business')
        for value in dict(self.env['arabybot.whatsapp.rule.value']._select_value()):
            if value != 'field':
                self.assertOneLine(picking._arabybot_text(value, '', 'en_US'))
