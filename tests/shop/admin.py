from django.contrib import admin

from tests.shop.models import Customer


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    search_fields = ["name__arabic__contains"]
