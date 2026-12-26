import os, sys
sys.path.insert(0, "")
os.environ["DJANGO_SETTINGS_MODULE"] = "saas.settings"
import django; django.setup()
from django.contrib.auth.models import User
from shops.models import Shop, ShopDomain
User.objects.create_superuser("mona", "", "trial-only")
rows = [ShopDomain(shop=Shop.objects.create(title=t), name=n) for t, n in
        (("Sara's bookshop", "shop.example.com"), ("Omar Coffee", "coffee.example.com"), ("Nile Prints", "prints.example.com"))]
with open("records.txt", "w") as f:
    print("shop.example.com CNAME customers.yoursaas.example", "_verify.shop.example.com TXT " + rows[0].proof,
          "coffee.example.com A 192.0.2.7", "_verify.coffee.example.com TXT " + rows[1].proof, sep="\n", file=f)
for row in rows:
    row.save(); print(row.name, row.check_dns(), row.problems)
