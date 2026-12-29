<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp;

use Illuminate\Auth\Events\Registered;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Contracts\Config\Repository;
use Illuminate\Database\Eloquent\Model;
use LogicException;

/** Finds or makes the account of a number that has just been proved. */
final class Accounts
{
    /** @var (\Closure(string): (Authenticatable|null))|null */
    private static ?\Closure $using = null;

    public function __construct(private readonly Repository $config)
    {
    }

    /**
     * Your own way from a number to an account, for example with a name or a role for new people.
     *
     * @param (\Closure(string): (Authenticatable|null))|null $using null brings back the way of this package
     */
    public static function using(?\Closure $using): void
    {
        self::$using = $using;
    }

    /** @throws OtpRefused when there is no account and new ones are not wanted */
    public function of(string $phone): Authenticatable
    {
        $user = self::$using !== null ? (self::$using)($phone) : $this->find($phone);

        return $user ?? throw OtpRefused::because('no_account');
    }

    private function find(string $phone): ?Authenticatable
    {
        $class = $this->config->get('auth.providers.users.model');
        if (! is_string($class) || ! is_subclass_of($class, Model::class) || ! is_subclass_of($class, Authenticatable::class)) {
            throw new LogicException('auth.providers.users.model is not an Eloquent model. Say how an account is found with Accounts::using().');
        }
        $column = $this->config->get('whatsapp-otp.column');
        $column = is_string($column) && $column !== '' ? $column : 'phone';
        $user = $class::query()->where($column, $phone)->first();
        if ($user === null && $this->config->get('whatsapp-otp.register') === true) {
            $user = new $class();
            // forceFill, because "phone" is rarely among the model's fillable attributes. The number is the name until the
            // person gives another.
            $user->forceFill([$column => $phone, 'name' => $phone])->save();
            event(new Registered($user));
        }

        return $user instanceof Authenticatable ? $user : null;
    }
}
