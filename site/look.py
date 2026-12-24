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
from magazine.arabic import arabic_words
from magazine.models import ArticlePage
from wagtail.models import Page
root = Page.objects.get(depth=1)
T = [("a", "أحمد زويل وجائزة نوبل", "<p>وُلِد العالم في دمنهور.</p>"), ("b", "مدرسة في القاهرة", "<p>افتُتِحت سنة ٢٠٢٦ في وسط المدينة.</p>"), ("c", "دليل المدرسة", "<p>مواعيد الحضور والانصراف.</p>"),
     ("d", "مصطفى محمود", "<p>العلم والإيمان، برنامج قديم.</p>"), ("e", "إدارة الأعمال", "<p>كتاب عن الشركات الصغيرة.</p>"), ("f", "رسالة إلى المؤلّف", "<p>كتبها قارئ من بيروت.</p>")]
for k, title, body in T: root.add_child(instance=ArticlePage(title=title, slug=k, body=body))
call_command("update_index", verbosity=0)
fixed = os.environ["WAY"] == "fixed"
Q = [("احمد", "a"), ("أحمد", "a"), ("ولد", "a"), ("مدرسة", "bc"), ("مدرسه", "bc"), ("المدرسة", "bc"), ("القاهره", "b"), ("2026", "b"), ("مصطفي", "d"), ("الايمان", "d"), ("ادارة", "e"), ("اداره الاعمال", "e"), ("رساله", "f"), ("المؤلف", "f"), ("شركة", "e")]
for name, change in (("typed", lambda q: q), ("changed", arabic_words)):
    if name == "changed" and not fixed: continue
    right = 0
    for q, want in Q:
        got = "".join(sorted(p.slug for p in Page.objects.search(change(q)))); right += got == want
        if got != want: print(name, "MISS", q, "| wanted", want, "| got", got or "-")
    print(name, "RIGHT", right, "of", len(Q))
    print(name, "autocomplete", [(q, "".join(sorted(p.slug for p in Page.objects.autocomplete(change(q)))) or "-") for q in ("احم", "أحم", "مدر", "المدر", "ادار", "القاهره")])
print("wrong ones", [(q, "".join(sorted(p.slug for p in Page.objects.search(arabic_words(q) if fixed else q))) or "-") for q in ("محمد", "درس", "كتب", "بيت", "قهر")])
from django.contrib.auth import get_user_model
from django.test import Client
u = get_user_model().objects.create_superuser("a", "a@example.com", "a"); c = Client(HTTP_HOST="localhost"); c.force_login(u)
import re
for q in ("احمد", "أحمد", "مدرسه", "رساله"):
    r = c.get("/admin/pages/search/", {"q": q}); h = r.content.decode()
    print("admin box", q, r.status_code, "".join(k for k, title, b in T if title in h) or "-")
