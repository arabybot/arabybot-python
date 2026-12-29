from . import models, wizard


def post_init_hook(env):
    env['arabybot.whatsapp.rule']._make(env['res.company'].search([]))
