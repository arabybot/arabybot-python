<?php
// The table of the README, printed by the rule itself
require getcwd() . '/vendor/autoload.php';
use ArabyBot\LaravelWhatsApp\Rules\ArabPhone;
$t = new class ('x') extends \ArabyBot\LaravelWhatsApp\Tests\TestCase { public function go() { $this->setUp();
  foreach (['0100 123 4567', '٠١٠٠١٢٣٤٥٦٧', '+20 (0)100 123 4567', '0020 100 1234567', '+966 50 123 4567', '02 2391 2345', '0100 123 456'] as $typed) {
    $v = \Illuminate\Support\Facades\Validator::make(['phone' => $typed], ['phone' => new ArabPhone('EG')]);
    echo "| `$typed` | ", $v->fails() ? $v->errors()->first() : '`' . $v->validated()['phone'] . '`', " |\n";
  }
  $v = \Illuminate\Support\Facades\Validator::make(['phone' => '0100 123 4567'], ['phone' => new ArabPhone()]); echo '| no country given | ', $v->errors()->first(), " |\n";
} };
$t->go();
