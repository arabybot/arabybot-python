// The other direction: a number in standard Arabic words, on its own or as an amount of money.

const UNITS = [
    ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"],
    ["", "واحدة", "اثنتان", "ثلاث", "أربع", "خمس", "ست", "سبع", "ثمان", "تسع", "عشر"], // counting a feminine word
];
const TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = ["", "مئة", "مئتان", "ثلاثمئة", "أربعمئة", "خمسمئة", "ستمئة", "سبعمئة", "ثمانمئة", "تسعمئة"];

// one, two, three to ten, eleven to ninety-nine, after a whole hundred
type Forms = [string, string, string, string, string];
const SCALES: Forms[] = [
    ["", "", "", "", ""],
    ["ألف", "ألفان", "آلاف", "ألفًا", "ألف"],
    ["مليون", "مليونان", "ملايين", "مليونًا", "مليون"],
    ["مليار", "ملياران", "مليارات", "مليارًا", "مليار"],
    ["تريليون", "تريليونان", "تريليونات", "تريليونًا", "تريليون"],
];

function Teen(n: number, f: number): string {
    if (n == 11) return f ? "إحدى عشرة" : "أحد عشر";
    if (n == 12) return f ? "اثنتا عشرة" : "اثنا عشر";
    return f ? (n == 18 ? "ثماني" : UNITS[1][n - 10]) + " عشرة" : UNITS[0][n - 10] + " عشر";
}

/** 1 to 999. f is 1 when the thing counted is feminine. */
function Below(n: number, f: number): string {
    const rest = n % 100, parts: string[] = [];
    if (n >= 100) parts.push(HUNDREDS[Math.floor(n / 100)]);
    if (rest > 10 && rest < 20) parts.push(Teen(rest, f));
    else if (rest && rest <= 10) parts.push(UNITS[f][rest]);
    else if (rest) parts.push((rest % 10 ? (f && rest % 10 == 1 ? "إحدى" : f && rest % 10 == 8 ? "ثمانٍ" : UNITS[f][rest % 10]) + " و" : "") + TENS[Math.floor(rest / 10)]);
    return parts.join(" و");
}

/** Which form of the counted word goes after n, from three up. */
function Form(n: number): number {
    const rest = n % 100;
    if (rest >= 3 && rest <= 10) return 2;
    if (rest >= 11) return 3;
    return 4;
}

/** A whole number from 0 up to 999,999,999,999,999. */
export function Say(n: number, f = 0): string {
    if (n == 0) return "صفر";
    const parts: string[] = [];
    for (let power = 4; power >= 0; power--) {
        const chunk = Math.floor(n / Math.pow(1000, power)) % 1000;
        if (!chunk) continue;
        if (!power) parts.push(Below(chunk, f));
        else if (chunk <= 2) parts.push(SCALES[power][chunk - 1]);
        else parts.push(Joined(Below(chunk, 0)) + " " + SCALES[power][Form(chunk)]);
    }
    return parts.join(" و");
}

/** The end a number has right before the word it counts: مئتا ألف, ألفا جنيه, خمسة عشر ألف جنيه. */
function Joined(words: string): string {
    return words.replace(/(مئت|ألف|مليون|مليار|تريليون)ان$/, "$1ا").replace(/ًا$/, "");
}

export interface Currency {
    main: Forms;
    small: Forms;
    per: number;
    f?: 0 | 1;     // the small unit is feminine
}

export const CURRENCIES: { [code: string]: Currency } = {
    EGP: {main: ["جنيه مصري", "جنيهان مصريان", "جنيهات مصرية", "جنيهًا مصريًا", "جنيه مصري"], small: ["قرش", "قرشان", "قروش", "قرشًا", "قرش"], per: 100},
    SAR: {main: ["ريال سعودي", "ريالان سعوديان", "ريالات سعودية", "ريالًا سعوديًا", "ريال سعودي"], small: ["هللة", "هللتان", "هللات", "هللة", "هللة"], per: 100, f: 1},
    AED: {main: ["درهم إماراتي", "درهمان إماراتيان", "دراهم إماراتية", "درهمًا إماراتيًا", "درهم إماراتي"], small: ["فلس", "فلسان", "فلوس", "فلسًا", "فلس"], per: 100},
    KWD: {main: ["دينار كويتي", "ديناران كويتيان", "دنانير كويتية", "دينارًا كويتيًا", "دينار كويتي"], small: ["فلس", "فلسان", "فلوس", "فلسًا", "فلس"], per: 1000},
    QAR: {main: ["ريال قطري", "ريالان قطريان", "ريالات قطرية", "ريالًا قطريًا", "ريال قطري"], small: ["درهم", "درهمان", "دراهم", "درهمًا", "درهم"], per: 100},
    BHD: {main: ["دينار بحريني", "ديناران بحرينيان", "دنانير بحرينية", "دينارًا بحرينيًا", "دينار بحريني"], small: ["فلس", "فلسان", "فلوس", "فلسًا", "فلس"], per: 1000},
    OMR: {main: ["ريال عماني", "ريالان عمانيان", "ريالات عمانية", "ريالًا عمانيًا", "ريال عماني"], small: ["بيسة", "بيستان", "بيسات", "بيسة", "بيسة"], per: 1000, f: 1},
    JOD: {main: ["دينار أردني", "ديناران أردنيان", "دنانير أردنية", "دينارًا أردنيًا", "دينار أردني"], small: ["فلس", "فلسان", "فلوس", "فلسًا", "فلس"], per: 1000},
    USD: {main: ["دولار أمريكي", "دولاران أمريكيان", "دولارات أمريكية", "دولارًا أمريكيًا", "دولار أمريكي"], small: ["سنت", "سنتان", "سنتات", "سنتًا", "سنت"], per: 100},
};

function Count(n: number, forms: Forms, f: number): string {
    if (n == 1) return forms[0] + (f ? " واحدة" : " واحد");
    if (n == 2) return forms[1];
    return Joined(Say(n, f)) + " " + forms[Form(n)];
}

/** An amount as it is written on a cheque or a receipt. The number comes as text, so no digit is lost. */
export function SayAmount(number: string, code: string): string {
    const money = CURRENCIES[code], [whole, part = ""] = number.split(".");
    const digits = String(money.per).length - 1;
    const main = parseInt(whole || "0", 10), small = parseInt((part + "000").slice(0, digits), 10);
    const words: string[] = [];
    if (main || !small) words.push(main ? Count(main, money.main, 0) : "صفر " + money.main[0]);
    if (small) words.push(Count(small, money.small, money.f || 0));
    return "فقط " + words.join(" و") + " لا غير";
}
