<?php

namespace App\Models;

use App\Support\Arabic;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    protected $fillable = ['name'];

    protected static function booted(): void
    {
        static::saving(function (Customer $customer) {
            $customer->name_plain = Arabic::plain($customer->name);
        });
    }

    #[Scope]
    protected function named(Builder $query, string $typed): void
    {
        $query->whereLike('name_plain', '%'.addcslashes(Arabic::plain($typed), '\\%_').'%');
    }
}
