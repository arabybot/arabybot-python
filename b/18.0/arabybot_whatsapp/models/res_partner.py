from odoo import fields, models


class ResPartner(models.Model):
    _inherit = 'res.partner'

    arabybot_consent = fields.Boolean(string='Agreed to WhatsApp messages', copy=False)
