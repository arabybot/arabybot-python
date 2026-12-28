import {Token} from "./Scanner";

// What went wrong, where, and with which words. Read.ts puts it into a sentence.
export class Trouble extends Error {
    constructor(public code: string, public token: Token | undefined, public word = "") {
        super(code);
    }
}

const THOUSAND = (power: number) => Math.pow(1000, power);

/**
 * Adds up one number while the parser reads its words.
 *
 * "group" is the part below one thousand that is being read. A scale word that
 * follows it (خمسة وعشرون ألفًا) multiplies it. A scale word on its own, after
 * "and" (ومئة وألف), counts as one thousand and leaves the group as it is, so
 * the old way of writing years, small places first, works as well.
 */
export class Sum {
    public negative = false;
    private total = 0;
    private group = 0;
    private units = false;
    private tens = false;
    private hundreds = false;
    private whole = false;                       // the group came in digits
    private scales: { [power: number]: boolean } = {};
    private inTerm = false;                      // this term already has a value
    private scaled?: { value: number, power: number, token: Token, part: boolean };
    private fraction?: { part: number, token: Token };
    private power = 0;                           // the scale of the term before this one
    private zero = false;
    private outer?: Sum;                         // the number itself, while "minus" or decimals are read
    private zeros = 0;
    private decimals = 0;

    /** Starts one term: the words between two "and"s. */
    public NewTerm() {
        this.Close();
        if (this.fraction) throw new Trouble("afterFraction", this.fraction.token);
        this.inTerm = false;
    }

    private Close() {
        if (this.scaled) {
            const {value, power, token, part} = this.scaled;
            if (this.scales[power] && !part) throw new Trouble("scaleTwice", token);
            this.scales[power] = true;
            this.total += value;
            this.power = power;
            this.scaled = undefined;
        } else if (this.inTerm) {
            this.power = 0;
        }
    }

    public Add(t: Token, n: number) {
        if (this.zero) throw new Trouble("zero", t);
        const place = n >= 100 ? "hundreds" : n >= 20 ? "tens" : n >= 10 ? "both" : "units";
        if (this.whole || (place == "hundreds" && this.hundreds)
            || (place != "hundreds" && place != "units" && this.tens)
            || ((place == "units" || place == "both") && this.units)) {
            throw new Trouble("placeTwice", t, place);
        }
        if (place == "hundreds") this.hundreds = true;
        if (place == "tens" || place == "both") this.tens = true;
        if (place == "units" || place == "both") this.units = true;
        this.group += n;
        this.inTerm = true;
    }

    /** Does the term being read have a value already? */
    public HasValue(): boolean {
        return this.inTerm || !!this.fraction || !!this.scaled;
    }

    public Digits(t: Token) {
        const n = parseFloat(t.val.replace(/,/g, ""));
        if (this.group || this.zero) throw new Trouble("digits", t);
        this.group = n;
        this.whole = this.inTerm = true;
    }

    public Zero(t: Token) {
        if (this.group || this.total) throw new Trouble("zero", t);
        this.zero = this.inTerm = true;
    }

    public Scale(t: Token, power: number, times: number) {
        if (this.zero) throw new Trouble("zero", t);
        if (this.scaled) {                        // ألف مليون
            this.scaled.value *= times * THOUSAND(power);
            this.scaled.power += power;
        } else if (this.fraction) {               // نصف مليون
            this.scaled = {value: this.fraction.part * times * THOUSAND(power), power, token: t, part: true};
            this.fraction = undefined;
        } else if (this.inTerm) {                 // خمسة وعشرون ألفًا
            if (times > 1) throw new Trouble("dual", t);
            this.scaled = {value: this.group * THOUSAND(power), power, token: t, part: false};
            this.group = 0;
            this.units = this.tens = this.hundreds = this.whole = false;
        } else {                                  // ألف
            this.scaled = {value: times * THOUSAND(power), power, token: t, part: false};
        }
    }

    public Fraction(t: Token, part: number) {
        if (this.zero) throw new Trouble("zero", t);
        this.fraction = {part, token: t};
    }

    /** مليون إلا ربع, مئة إلا خمسة */
    public Minus(t: Token) {
        this.Settle();
        this.Inner();
    }

    public EndMinus() {
        const main = this.Outer(), less = this.total;
        if (less >= main) throw new Trouble("minus", undefined);
        this.total = main - less;
    }

    public DecimalZero() {
        this.zeros++;
    }

    public StartDecimals(t: Token) {
        this.Settle();
        this.Inner();
    }

    public EndDecimals() {
        const main = this.Outer(), digits = this.total;
        if (digits != Math.floor(digits)) throw new Trouble("decimals", undefined);
        this.decimals = parseFloat("0." + "0".repeat(this.zeros) + digits);
        this.total = main;
    }

    private Inner() {
        const outer = new Sum();
        outer.total = this.total;
        this.outer = outer;
        this.total = this.group = 0;
        this.units = this.tens = this.hundreds = this.whole = this.inTerm = this.zero = false;
        this.scales = {};                         // "power" stays: a quarter of what?
    }

    private Outer(): number {
        this.Settle();
        const main = this.outer!.total;
        this.outer = undefined;
        return main;
    }

    /** Puts everything read so far into the total. */
    private Settle() {
        const fraction = this.fraction;
        this.Close();
        this.total += this.group;
        this.group = 0;
        if (fraction) {                           // مليون ونصف is 1,500,000 but مئة ونصف is 100.5
            this.total += fraction.part * THOUSAND(this.power);
            this.fraction = undefined;
        }
    }

    public Value(): number {
        this.Settle();
        const value = this.total + this.decimals;
        return this.negative ? -value : value;
    }
}

const SMALL: { [unit: string]: { [small: string]: number } } = {
    pound: {piastre: 100, millime: 1000},
    riyal: {halala: 100, baisa: 1000, dirham: 100},
    dirham: {fils: 100, centime: 100},
    dinar: {fils: 1000, millime: 1000, dirham: 1000, piastre: 100, centime: 100},
    lira: {piastre: 100},
    dollar: {cent: 100},
    euro: {cent: 100},
};
const CODES: { [unit: string]: { [country: string]: string } } = {
    pound: {EG: "EGP", SD: "SDG"},
    riyal: {SA: "SAR", QA: "QAR", OM: "OMR", YE: "YER"},
    dirham: {AE: "AED", MA: "MAD"},
    dinar: {KW: "KWD", BH: "BHD", JO: "JOD", IQ: "IQD", TN: "TND", LY: "LYD", DZ: "DZD"},
    lira: {SY: "SYP", LB: "LBP", TR: "TRY"},
    dollar: {US: "USD"},
    euro: {},
};

const UNIT = /^(جنيه|ريال|درهم|دينار|ليره|دولار|يورو)$/;

export function IsUnit(word: string): boolean {
    return UNIT.test(word);
}

export class Money {
    public unit = "";
    public code = "";
    public part = 0;
    public main?: Sum;
    public small?: Sum;
    private smallUnit = "";
    private smallToken?: Token;

    public Unit(t: Token, unit: string) {
        this.unit = unit;
    }

    public Country(t: Token, country: string) {
        const code = CODES[this.unit][country];
        if (!code) throw new Trouble("country", t);
        this.code = code;
    }

    public Small(t: Token, small: string) {
        if (!SMALL[this.unit][small]) throw new Trouble("smallUnit", t);
        this.smallUnit = small;
        this.smallToken = t;
    }

    public Value(sum: Sum): number {
        const value = sum.Value();
        if (!this.small) return value + (value < 0 ? -this.part : this.part);
        const per = SMALL[this.unit][this.smallUnit], small = this.small.Value();
        if (small >= per) throw new Trouble("smallTooBig", this.smallToken, String(per));
        const all = (Math.abs(value) * per + small) / per;
        return value < 0 ? -all : all;
    }
}
