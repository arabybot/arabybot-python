import os, sys
sys.path.insert(0, "")
import django
from django.conf import settings
settings.configure(DEBUG=False, ALLOWED_HOSTS=["*"], SECRET_KEY="x", ROOT_URLCONF="__main__", MIDDLEWARE=["django.middleware.common.CommonMiddleware", "django.middleware.csrf.CsrfViewMiddleware"])
django.setup()
from django.urls import path
from orders_django import orders
urlpatterns = [path("arabybot/orders", orders)]
if len(sys.argv) > 1:
    from wsgiref.simple_server import make_server
    from django.core.wsgi import get_wsgi_application
    make_server("127.0.0.1", 8001, get_wsgi_application()).serve_forever()
