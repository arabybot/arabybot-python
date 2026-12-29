from datetime import timedelta

from odoo import _, api, fields, models

EVENTS = {
    'proposal_new': {
        'model': 'sale.order', 'file': True, 'anytime': False, 'values': ['customer', 'number', 'total', 'due'],
        'ar': "أهلًا {{1}}،\nعرض السعر رقم {{2}} بقيمة {{3}} مرفق مع هذه الرسالة، وهو سارٍ حتى {{4}}.\nلأي سؤال عنه ردّ على هذه الرسالة.",
        'fr': "Bonjour {{1}},\nVotre devis {{2}} d'un montant de {{3}} est joint à ce message. Il est valable jusqu'au {{4}}.\nPour toute question, répondez à ce message.",
        'en': "Hello {{1}},\nYour quote {{2}} for {{3}} is attached. It is valid until {{4}}.\nFor any question, just answer this message.",
    },
    'order_new': {
        'model': 'sale.order', 'file': True, 'anytime': True, 'values': ['customer', 'number', 'total'],
        'ar': "أهلًا {{1}}،\nأكّدنا طلبك رقم {{2}} بقيمة {{3}}، وتفاصيله في الملف المرفق.\nنراسلك حين يخرج للشحن.",
        'fr': "Bonjour {{1}},\nVotre commande {{2}} d'un montant de {{3}} est confirmée. Le détail est en pièce jointe.\nNous vous écrirons à son expédition.",
        'en': "Hello {{1}},\nYour order {{2}} for {{3}} is confirmed. The details are attached.\nWe will write to you when it ships.",
    },
}


class ArabyBotRule(models.Model):
    _inherit = 'arabybot.whatsapp.rule'

    @api.model
    def _events(self):
        return {**super()._events(), **EVENTS}

    @api.model
    def _select_event(self):
        return super()._select_event() + [('proposal_new', _('Quotation')), ('order_new', _('Order confirmed'))]


class SaleOrder(models.Model):
    _name = 'sale.order'
    _inherit = ['sale.order', 'arabybot.whatsapp.mixin']

    def _arabybot_event(self):
        return 'order_new' if self.state == 'sale' else 'proposal_new'

    def _arabybot_stale(self, event):
        if self.state == 'cancel':
            return _('The order was cancelled.')
        if event == 'proposal_new' and self.state == 'sale':
            return _('The quotation has become an order.')
        return ''

    def _arabybot_value(self, value, lang):
        if value in ('total', 'rest'):
            return self._arabybot_money(self.amount_total, self.currency_id, lang)
        if value == 'due':
            return self._arabybot_day(self.validity_date, lang)
        if value == 'date':
            return self._arabybot_day(self.date_order, lang)
        if value == 'ref':
            return self.client_order_ref
        return super()._arabybot_value(value, lang)

    def write(self, vals):
        event = {'sent': 'proposal_new', 'sale': 'order_new'}.get(vals.get('state'))
        moved = self.filtered(lambda order: order.state != vals['state']) if event else self.browse()
        result = super().write(vals)
        # Not for old orders that are brought in from another program.
        recent = fields.Datetime.now() - timedelta(3)
        moved.filtered(lambda order: order.state == vals['state'] and (event == 'proposal_new' or order.date_order >= recent))._arabybot_queue(event)
        return result
