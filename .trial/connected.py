import os, sys
sys.path.insert(0, "")
os.environ["DJANGO_SETTINGS_MODULE"] = "saas.settings"
import django; django.setup()
from django.utils import timezone
from shops.models import Shop, ShopDomain
ShopDomain.objects.create(shop=Shop.objects.create(title="Sara's bookshop"), name="shop.example.com", connected_at=timezone.now())
