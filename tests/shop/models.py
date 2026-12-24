from django.db import connection, models

from arabic_search.lookups import Arabic


class Customer(models.Model):
    name = models.CharField(max_length=100)
    notes = models.TextField(blank=True)

    class Meta:
        indexes = [models.Index(Arabic("name"), name="customer_name_arabic")]
        if connection.vendor == "postgresql":
            from django.contrib.postgres.indexes import GinIndex, OpClass

            indexes.append(GinIndex(OpClass(Arabic("name"), name="gin_trgm_ops"), name="customer_name_contains"))

    def __str__(self):
        return self.name


class Coupon(models.Model):
    """A name that may be written only once, however it is spelled."""

    code = models.CharField(max_length=50)

    class Meta:
        constraints = [models.UniqueConstraint(Arabic("code"), name="coupon_code_once")]

    def __str__(self):
        return self.code
