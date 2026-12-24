from django.urls import include, path
from wagtail import urls
from wagtail.admin import urls as admin_urls
from search import views
urlpatterns = [path("admin/", include(admin_urls)), path("search/", views.search, name="search"), path("", include(urls))]
