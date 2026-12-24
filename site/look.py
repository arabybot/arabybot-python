import os, sys, django
import logging; logging.disable(logging.CRITICAL); os.environ["DJANGO_SETTINGS_MODULE"] = "project.settings"; django.setup()
from django.core.management import call_command
from django.conf import settings
from django.db import connection
if settings.DB == "postgres":
    with connection.cursor() as c: c.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public")
elif settings.DB == "mariadb":
    with connection.cursor() as c: c.execute("DROP DATABASE trial"); c.execute("CREATE DATABASE trial CHARACTER SET utf8mb4"); 
    connection.close()
call_command("makemigrations", "magazine", verbosity=0); call_command("migrate", verbosity=0)
from arabic_search import normalize
from magazine.models import ArticlePage
from wagtail.models import Page
root = Page.objects.get(depth=1)
T = [("a", "أحمد زويل وجائزة نوبل", "<p>وُلِد العالم في دمنهور.</p>"), ("b", "مدرسة في القاهرة", "<p>افتُتِحت سنة ٢٠٢٦ في وسط المدينة.</p>"), ("c", "دليل المدرسة", "<p>مواعيد الحضور والانصراف.</p>"),
     ("d", "مصطفى محمود", "<p>العلم والإيمان، برنامج قديم.</p>"), ("e", "إدارة الأعمال", "<p>كتاب عن الشركات الصغيرة.</p>"), ("f", "رسالة إلى المؤلّف", "<p>كتبها قارئ من بيروت.</p>")]
for k, title, body in T: root.add_child(instance=ArticlePage(title=title, slug=k, body=body))
call_command("update_index", verbosity=0)
fixed = os.environ["WAY"] == "fixed"
Q = [("احمد", "a"), ("أحمد", "a"), ("ولد", "a"), ("مدرسة", "bc"), ("مدرسه", "bc"), ("المدرسة", "bc"), ("القاهره", "b"), ("2026", "b"), ("مصطفي", "d"), ("الايمان", "d"), ("ادارة", "e"), ("اداره الاعمال", "e"), ("رساله", "f"), ("المؤلف", "f"), ("شركة", "e")]
right = 0
for q, want in Q:
    s = normalize(q) if fixed else q
    got = "".join(sorted(p.slug for p in Page.objects.search(s)))
    right += got == "".join(sorted(want)); print("ok  " if got == want else "MISS", q, "| wanted", want, "| got", got or "-")
print("RIGHT", right, "of", len(Q))
for q in ("احم", "مدر", "المدر", "ادار"):
    s = normalize(q) if fixed else q
    try: print("autocomplete", q, "".join(sorted(p.slug for p in Page.objects.autocomplete(s))) or "-")
    except Exception as e: print("autocomplete", q, type(e).__name__, e)
