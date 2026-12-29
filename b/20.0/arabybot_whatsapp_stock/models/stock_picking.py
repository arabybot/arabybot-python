from odoo import _, api, models

EVENTS = {
    'delivery_done': {
        'model': 'stock.picking', 'file': False, 'anytime': True, 'values': ['customer', 'ref', 'number'],
        'ar': "أهلًا {{1}}،\nخرج طلبك رقم {{2}} من مخازننا، ورقم إذن التسليم {{3}}.\nنتمنى أن يصلك قريبًا.",
        'fr': "Bonjour {{1}},\nVotre commande {{2}} a quitté notre entrepôt, avec le bon de livraison {{3}}.\nBonne réception.",
        'en': "Hello {{1}},\nYour order {{2}} has left our warehouse, with delivery note {{3}}.\nIt will be with you soon.",
    },
}


class ArabyBotRule(models.Model):
    _inherit = 'arabybot.whatsapp.rule'

    @api.model
    def _events(self):
        return {**super()._events(), **EVENTS}

    @api.model
    def _select_event(self):
        return super()._select_event() + [('delivery_done', _('Order has left the warehouse'))]


class ArabyBotRuleValue(models.Model):
    _inherit = 'arabybot.whatsapp.rule.value'

    @api.model
    def _select_value(self):
        return super()._select_value() + [('carrier', _('Carrier')), ('tracking', _('Tracking number')), ('tracking_link', _('Tracking link'))]


class StockPicking(models.Model):
    _name = 'stock.picking'
    _inherit = ['stock.picking', 'arabybot.whatsapp.mixin']

    def _arabybot_event(self):
        return 'delivery_done'

    def _arabybot_value(self, value, lang):
        if value == 'ref':
            return self.origin or self.name
        if value == 'date':
            return self._arabybot_day(self.date_done or self.scheduled_date, lang)
        # The carrier belongs to Odoo's own delivery module, which may not be there.
        if value == 'carrier':
            return self.carrier_id.name if 'carrier_id' in self._fields else ''
        if value == 'tracking':
            return self.carrier_tracking_ref if 'carrier_tracking_ref' in self._fields else ''
        if value == 'tracking_link':
            return self.carrier_tracking_url if 'carrier_tracking_url' in self._fields else ''
        return super()._arabybot_value(value, lang)

    def _action_done(self):
        moved = self.filtered(lambda picking: picking.state != 'done')
        result = super()._action_done()
        moved.filtered(lambda picking: picking.state == 'done' and picking.picking_type_code == 'outgoing' and picking.partner_id)._arabybot_queue('delivery_done')
        return result
