# run inside `odoo shell`: a small company in Cairo with customers, two draft invoices, a quotation and a delivery
from datetime import timedelta
from odoo import fields, Command
P=env['ir.config_parameter'].sudo(); put=getattr(P,'set_param',None) or P.set_str; put('arabybot_whatsapp.api_url','http://127.0.0.1:8099/api/v1');  put('web.base.url','https://erp.example.com'); put('web.base.url.freeze','True')
eg=env.ref('base.eg'); env.ref('base.EGP').active=True
c=env.company; c.write({'name':'Nile Office','country_id':eg.id}); c.currency_id=env.ref('base.EGP')
u=env.ref('base.user_admin'); u.write({'tz':'Africa/Cairo'}); g='group_ids' if 'group_ids' in u._fields else 'groups_id'
u.write({g:[(4,env.ref(x).id) for x in ('account.group_account_manager','sales_team.group_sale_manager','stock.group_stock_manager')]})
A=env['res.partner'].create({'name':'Nour Trading','phone':'0100 123 4567','country_id':eg.id,'lang':'en_US'}); B=env['res.partner'].create({'name':'Refused Shop','phone':'+201000000009','country_id':eg.id,'lang':'fr_FR'}); D=env['res.partner'].create({'name':'مكتبة الأمل','phone':'0111 222 3344','country_id':eg.id,'lang':'ar_001'})
p=env['product.product'].create({'name':'Office chair','list_price':750,'type':'consu'})
def inv(k,days=14): return env['account.move'].create({'move_type':'out_invoice','partner_id':k.id,'invoice_date':fields.Date.today(),'invoice_date_due':fields.Date.today()+timedelta(days),'invoice_payment_term_id':False,'invoice_line_ids':[Command.create({'product_id':p.id,'quantity':2,'price_unit':750})]})
I=[inv(k) for k in (A,B,D)]
ma=env.ref('base.ma'); F=env['res.partner'].create({'name':'Papeterie Atlas','phone':'0612 345 678','country_id':ma.id,'lang':'fr_FR'})
S=[inv(k) for k in (A,F,D)]
for s in S: s.action_post()   # no key yet: nothing is sent, and the window opens as it does the first time
O=env['sale.order'].create({'partner_id':D.id,'order_line':[Command.create({'product_id':p.id,'product_uom_qty':2,'price_unit':750})]})
env.cr.commit()
act=lambda x: env.ref(x).id
import json
print('PREP',json.dumps({'moves':[i.id for i in I],'show':dict(zip(('en_US','fr_FR','ar_001'),[s.id for s in S])),'order':O.id,'user':u.id,'a':{k:act(v) for k,v in {'settings':'arabybot_whatsapp.settings_action','rules':'arabybot_whatsapp.rule_action','messages':'arabybot_whatsapp.message_action','templates':'arabybot_whatsapp.template_action','move':'account.action_move_out_invoice_type','order':'sale.action_quotations_with_onboarding'}.items()}}))
