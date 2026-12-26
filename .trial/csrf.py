"""Is it true what the page says about CSRF behind HTTPS?"""
import django
from django.conf import settings
settings.configure(SECRET_KEY="x", ALLOWED_HOSTS=["*"], ROOT_URLCONF=__name__, MIDDLEWARE=["django.middleware.csrf.CsrfViewMiddleware"])
django.setup()
from django.http import HttpResponse
from django.middleware.csrf import get_token
from django.test import Client, override_settings
from django.urls import path
urlpatterns = [path("", lambda r: HttpResponse(get_token(r)))]
for header in (None, ("HTTP_X_FORWARDED_PROTO", "https")):
    with override_settings(SECURE_PROXY_SSL_HEADER=header):
        c = Client(enforce_csrf_checks=True, headers={"host": "shop.example.com", "origin": "https://shop.example.com", "x-forwarded-proto": "https"})
        token = c.get("/").content.decode()
        print(header, c.post("/", {"csrfmiddlewaretoken": token}).status_code)
