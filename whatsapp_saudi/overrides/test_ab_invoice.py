# trial only: a real submitted invoice, the real form script's method, a small HTTP copy of the API
import json, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import frappe
from frappe.tests.utils import FrappeTestCase
from whatsapp_saudi.overrides import whtatsapp_notification as wn
GOT=[]
class H(BaseHTTPRequestHandler):
    def do_POST(self):
        b=json.loads(self.rfile.read(int(self.headers["Content-Length"]))); GOT.append((self.headers.get("Authorization"),b))
        r=json.dumps({"success":True,"id":len(GOT),"message_id":f"wamid.{len(GOT)}","status":"accepted","to":b["to"]}).encode()
        self.send_response(200); self.send_header("Content-Length",str(len(r))); self.end_headers(); self.wfile.write(r)
    def log_message(self,*a): pass
class TestInvoice(FrappeTestCase):
    @classmethod
    def setUpClass(cls):
        from erpnext.setup.utils import before_tests
        from frappe.test_runner import make_test_records
        before_tests()
        import frappe
        for d in ('Payment Gateway','Payment Gateway Account'): frappe.local.test_objects.setdefault(d, [])   # they live in the separate payments app
        for d in ("Company","Customer","Item","Warehouse","Cost Center","Account","Sales Invoice"): make_test_records(d, commit=True)
        super().setUpClass()
    def test_invoice(self):
        from erpnext.accounts.doctype.sales_invoice.test_sales_invoice import create_sales_invoice
        srv=ThreadingHTTPServer(("127.0.0.1",0),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
        frappe.conf.arabybot_send_url=f"http://127.0.0.1:{srv.server_port}/api/v1/messages/template"
        s=frappe.get_single("Whatsapp Saudi")
        s.update({"whatsapp_provider":"ArabyBot","arabybot_api_key":"abk_live_test","arabybot_send_from":"+966 50 000 0000","arabybot_invoice_template_name":"","to_number":"0551112223"}); s.save()
        inv=create_sales_invoice()
        r=wn.get_whatsapp_pdf("SALES INVOICE",inv.name,"Sales Invoice","Standard"); print("no template:",r); self.assertEqual(r["status"],"error")
        s.update({"arabybot_invoice_template_name":"invoice_pdf","arabybot_invoice_language":"ar","arabybot_invoice_variables":'var1="{{ doc.customer_name }}"\nvar2="{{ doc.grand_total }}"\nbutton1="{{ doc.name }}"'}); s.save()
        from whatsapp_saudi.overrides.arabybot import test_arabybot_message, send_arabybot_invoice
        r=test_arabybot_message("0551112223"); print("test button:",r); self.assertEqual(r["status"],"success")
        r=send_arabybot_invoice(inv.name,"Standard",phone="+966 55 111 2224",pdf_a3=False); self.assertEqual(r["status"],"success")
        print(json.dumps(GOT,ensure_ascii=False,indent=1))
        self.assertEqual(GOT[0][1]["to"],"966551112223"); self.assertEqual(GOT[1][1]["to"],"966551112224")
        self.assertEqual(GOT[0][1]["from"],"966500000000"); self.assertEqual(GOT[0][1]["header"]["filename"],inv.name+".pdf")
        name=GOT[0][1]["header"]["link"].split("/files/")[1]; data=open(frappe.get_site_path("public","files",name),"rb").read(); print("pdf",data[:8],len(data)); self.assertTrue(data.startswith(b"%PDF"))
        # a Notification on submit goes through the queue function
        n=frappe.get_doc({"doctype":"Notification","name":"ab-n","subject":"x","enabled":1,"channel":"Whatsapp Saudi","document_type":"Sales Invoice","event":"Submit","message":'template_name="order"\nlanguage="ar"\nvar1="{{ doc.name }}"',"recipients":[{"receiver_by_document_field":"contact_mobile"}]}).insert()
        inv2=create_sales_invoice(do_not_submit=1); inv2.contact_mobile="0553334445"; inv2.save()
        frappe.flags.in_test=True; k=len(GOT)
        frappe.get_doc("Notification","ab-n").send(inv2)
        print("through Notification.send:",json.dumps(GOT[k:],ensure_ascii=False)); 
        srv.shutdown()
