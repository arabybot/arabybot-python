<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Tests;

use Laravel\Sanctum\HasApiTokens;

/** As in a new Laravel application: "phone" is not among the fillable attributes. */
final class User extends \Illuminate\Foundation\Auth\User
{
    use HasApiTokens;

    protected $fillable = ['name', 'email', 'password'];

    protected $hidden = ['password', 'remember_token'];
}
