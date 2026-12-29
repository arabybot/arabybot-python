<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\Tests;

use ArabyBot\ContaoWhatsapp\Message\Text;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class TextTest extends TestCase
{
    #[DataProvider('phones')]
    public function testPhone(string $written, string $country, string|null $phone): void
    {
        $this->assertSame($phone, Text::phone($written, $country));
    }

    /**
     * @return iterable<string, array{string, string, string|null}>
     */
    public static function phones(): iterable
    {
        yield 'with a plus' => ['+49 30 1234567', '', '49301234567'];
        yield 'with a plus as Contao keeps it' => ['&#43;49 30 1234567', '', '49301234567'];
        yield 'with two zeros' => ['0049 30 1234567', '20', '49301234567'];
        yield 'with the zero in brackets' => ['+49 (0) 30 / 123 45-67', '', '49301234567'];
        yield 'local with a country' => ['030 1234567', '49', '49301234567'];
        yield 'local with a country written +49' => ['030 1234567', '+49', '49301234567'];
        yield 'local without a country' => ['030 1234567', '', null];
        yield 'Arabic digits' => ['٠١٠١٢٣٤٥٦٧٨', '20', '201012345678'];
        yield 'Persian digits' => ['+۹۸۹۱۲۳۴۵۶۷۸۹', '', '989123456789'];
        yield 'words' => ['call me', '49', null];
        yield 'two numbers' => ['+4930111111,+4930222222', '', null];
        yield 'too short' => ['+49 1', '', null];
        yield 'nothing' => ['', '49', null];
    }

    #[DataProvider('variables')]
    public function testVariable(string $written, string $sent): void
    {
        $this->assertSame($sent, Text::variable($written));
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function variables(): iterable
    {
        yield 'line breaks and tabs' => ["Hello\r\n\r\nthere\t you", 'Hello there you'];
        yield 'nothing' => [" \n ", '-'];
        yield 'entities' => ['Tom &amp; Jerry &lt;3 &#123;&#123;date&#125;&#125;', 'Tom & Jerry <3 {{date}}'];
        yield 'Arabic' => ['  أهلًا  بك ', 'أهلًا بك'];
        yield 'too long' => [str_repeat('ä', 1000), str_repeat('ä', 899).'…'];
    }

    public function testMask(): void
    {
        $this->assertSame('4930…67', Text::mask('49301234567'));
    }
}
