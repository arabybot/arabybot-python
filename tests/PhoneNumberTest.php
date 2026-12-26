<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use ArabyBot\LaravelWhatsApp\PhoneNumber;
use InvalidArgumentException;
use libphonenumber\PhoneNumberType;
use libphonenumber\PhoneNumberUtil;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Group;

final class PhoneNumberTest extends \PHPUnit\Framework\TestCase
{
    #[DataProvider('typed')]
    public function testWhatPeopleType(string $typed, ?string $country, ?string $e164, bool $isMobile = true): void
    {
        $number = PhoneNumber::read($typed, $country);

        self::assertSame($e164, $number?->e164);
        self::assertSame($e164 === null ? null : $isMobile, $number?->isMobile);
    }

    /**
     * @return list<array{0: string, 1: string|null, 2: string|null, 3?: bool}>
     */
    public static function typed(): array
    {
        return [
            ['0100 123 4567', 'EG', '+201001234567'],
            ['٠١٠٠١٢٣٤٥٦٧', 'eg', '+201001234567'],
            ['۰۵۰۱۲۳۴۵۶۷', 'SA', '+966501234567'],
            ['1001234567', 'EG', '+201001234567'],
            ['+20 100 123 4567', null, '+201001234567'],
            ['0020-100-1234567', 'SA', '+201001234567'],
            ['201001234567', 'EG', '+201001234567'],
            ['+20 (0)100 123 4567', null, '+201001234567'],
            ["\u{202A}+966 50 123 4567\u{202C}", null, '+966501234567'],
            ['+971501234567', 'EG', '+971501234567'],
            ['5001 2345', 'KW', '+96550012345'],
            ['0612-345678', 'MA', '+212612345678'],
            ['(02) 2391 2345', 'EG', '+20223912345', false],
            ['0100 123 456', 'EG', null],
            // A mobile number in Saudi Arabia, and a landline of Mansoura in Egypt.
            ['050 123 4567', 'SA', '+966501234567'],
            ['050 123 4567', 'EG', '+20501234567', false],
            ['0501234567', null, null],
            ['+33612345678', 'EG', null],
            ['call me', 'EG', null],
            ['01001234567 / 01112223333', 'EG', null],
            ['01001234567 ext 5', 'EG', null],
            ['++201001234567', null, null],
            ["\xFF", 'EG', null],
            ['', 'EG', null],
        ];
    }

    public function testEveryCountryReadsItsOwnExample(): void
    {
        self::assertCount(22, PhoneNumber::countries());
        foreach (PhoneNumber::countries() as $country) {
            $number = PhoneNumber::read(PhoneNumber::example($country), $country);
            self::assertSame([$country, true], [$number?->country, $number?->isMobile]);
            self::assertEquals($number, PhoneNumber::read((string) $number));
        }
        self::assertSame(['مصر', 'Egypt'], [PhoneNumber::nameOf('EG', 'ar_EG'), PhoneNumber::nameOf('eg')]);
    }

    public function testACountryThatIsNotArabIsAMistakeOfTheProgram(): void
    {
        $this->expectException(InvalidArgumentException::class);
        PhoneNumber::read('0612345678', 'FR');
    }

    /** 300 numbers of each country, good and bad: the same answer as the library the plans come from. */
    #[Group('libphonenumber')]
    public function testTheSameAnswersAsLibphonenumber(): void
    {
        $library = PhoneNumberUtil::getInstance();
        mt_srand(2026);
        $good = 0;
        foreach (PhoneNumber::countries() as $country) {
            $example = $library->getExampleNumberForType($country, PhoneNumberType::MOBILE);
            self::assertNotNull($example);
            for ($i = 0; $i < 300; $i++) {
                $national = (string) $example->getNationalNumber();
                for ($change = mt_rand(1, 3); $change > 0; $change--) {
                    $national[mt_rand(0, min(3, strlen($national) - 1))] = (string) mt_rand($change === 1 ? 1 : 0, 9);
                }
                $national = ltrim($national, '0');
                $typed = '+' . $example->getCountryCode() . $national;
                $theirs = $library->parse($typed);
                $ours = PhoneNumber::read($typed);
                self::assertSame($library->isValidNumberForRegion($theirs, $country), $ours !== null, $typed);
                if ($ours !== null) {
                    $good++;
                    self::assertSame($library->getNumberType($theirs) === PhoneNumberType::MOBILE, $ours->isMobile, $typed);
                }
            }
        }
        self::assertGreaterThan(1000, $good);
    }
}
