<?php

namespace Tests\Feature;

use App\Models\Customer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ArabicSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_old_rows_are_filled(): void
    {
        $this->assertSame('احمد القديم', Customer::sole()->name_plain);
    }

    public function test_every_spelling_finds_the_same_people(): void
    {
        Customer::query()->delete();

        foreach (['أحمد علي', 'احمد على', 'أحْمَد عليّ', 'فاطمة سعيد', 'خصم 100%'] as $name) {
            Customer::create(['name' => $name]);
        }

        foreach (['احمد', 'أحمد', 'أحْمَد', 'احمد علي'] as $typed) {
            $this->assertSame(3, Customer::named($typed)->count(), $typed);
        }

        $this->assertSame(1, Customer::named('فاطمه')->count());
        $this->assertSame(1, Customer::named('١٠٠%')->count());
        $this->assertSame(0, Customer::named('_')->count());

        $plan = DB::select("explain select * from customers where name_plain like 'احمد%'")[0];
        fwrite(STDERR, "\nprefix plan: ".json_encode($plan)."\n");
        fwrite(STDERR, "\n".DB::selectOne('select version() v')->v.' plain like: '
            .Customer::whereLike('name', '%احمد%')->pluck('name')->implode(' | ').' ; equal: '
            .Customer::where('name', 'احمد علي')->pluck('name')->implode(' | ')."\n");
    }

    public function test_a_changed_name_is_found(): void
    {
        Customer::query()->delete();
        $customer = Customer::create(['name' => 'منى']);
        $customer->update(['name' => 'هُدى']);

        $this->assertSame(0, Customer::named('مني')->count());
        $this->assertSame(1, Customer::named('هدي')->count());
    }
}
