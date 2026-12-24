from django.contrib.postgres.indexes import GinIndex, OpClass
from django.db import models

from .arabic import Arabic


class Customer(models.Model):
    name = models.CharField(max_length=100)

    class Meta:
        indexes = [
            GinIndex(OpClass(Arabic("name"), name="gin_trgm_ops"), name="customer_name_arabic"),
        ]

    def __str__(self):
        return self.name
