from odoo import _, fields, models
from odoo.exceptions import UserError

from ..api import ArabyBotError


class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'

    arabybot_key = fields.Char(related='company_id.arabybot_key', readonly=False)
    arabybot_from = fields.Char(related='company_id.arabybot_from', readonly=False)
    arabybot_number = fields.Char(related='company_id.arabybot_number')
    arabybot_problem = fields.Char(related='company_id.arabybot_problem')
    arabybot_hour_from = fields.Integer(related='company_id.arabybot_hour_from', readonly=False)
    arabybot_hour_to = fields.Integer(related='company_id.arabybot_hour_to', readonly=False)
    arabybot_tz = fields.Selection(related='company_id.arabybot_tz', readonly=False)
    arabybot_consent = fields.Boolean(related='company_id.arabybot_consent', readonly=False)

    def set_values(self):
        company = self.company_id
        before = (company.arabybot_key, company.arabybot_from)
        result = super().set_values()
        if not (0 <= company.arabybot_hour_from <= 24 and 0 <= company.arabybot_hour_to <= 24):
            raise UserError(_('Write the hours as numbers from 0 to 24.'))
        if (company.arabybot_key, company.arabybot_from) != before:
            if company.arabybot_key:
                self._arabybot_try()
            else:
                company.write({'arabybot_number': False, 'arabybot_problem': False})
        return result

    def _arabybot_try(self):
        try:
            self.company_id._arabybot_connect()
        except ArabyBotError as error:
            raise UserError(_('ArabyBot did not accept this: %s', error)) from error

    def action_arabybot_refresh(self):
        self._arabybot_try()
        return {'type': 'ir.actions.client', 'tag': 'reload'}
