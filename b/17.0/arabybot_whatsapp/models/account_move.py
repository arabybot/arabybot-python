from datetime import timedelta

from odoo import _, fields, models


class AccountMove(models.Model):
    _name = 'account.move'
    _inherit = ['account.move', 'arabybot.whatsapp.mixin']

    def _arabybot_event(self):
        if self.payment_state in ('paid', 'in_payment'):
            return 'invoice_paid'
        late = self.invoice_date_due and self.invoice_date_due < fields.Date.context_today(self)
        return 'invoice_overdue' if late else 'invoice_new'

    def _arabybot_stale(self, event):
        if self.state != 'posted':
            return _('The invoice is not posted any more.')
        if event in ('invoice_reminder', 'invoice_overdue') and self.payment_state not in ('not_paid', 'partial'):
            return _('The invoice has been paid.')
        return ''

    def _arabybot_value(self, value, lang):
        if value == 'total':
            return self._arabybot_money(self.amount_total, self.currency_id, lang)
        if value == 'rest':
            return self._arabybot_money(self.amount_residual, self.currency_id, lang)
        if value == 'due':
            return self._arabybot_day(self.invoice_date_due, lang)
        if value == 'date':
            return self._arabybot_day(self.invoice_date, lang)
        if value == 'ref':
            return self.ref
        if value == 'seller':
            return self.invoice_user_id.name
        return super()._arabybot_value(value, lang)

    def _post(self, soft=True):
        posted = super()._post(soft)
        # Not for old invoices that are brought in from another program.
        recent = fields.Date.context_today(self) - timedelta(3)
        posted.filtered(lambda move: move.move_type == 'out_invoice' and move.invoice_date and move.invoice_date >= recent)._arabybot_queue('invoice_new')
        return posted

    def _invoice_paid_hook(self):
        result = super()._invoice_paid_hook()
        self.filtered(lambda move: move.move_type == 'out_invoice' and move.state == 'posted' and move.amount_total)._arabybot_queue('invoice_paid')
        return result
