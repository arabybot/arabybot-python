// Reads a phone number the way people write it, and gives it the way WhatsApp needs it.
// The rules of each country are in regions.json, taken from Google's libphonenumber (Apache License 2.0).

const LINK = /(?:wa\.me\/|[?&]phone=)\+?(\d{7,15})\b/i;

/** Arabic, Persian and full-width digits as 0-9. */
export function asciiDigits(text) {
  return text.replace(/\p{Nd}/gu, (sign) => {
    let zero = sign.codePointAt(0);
    while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && sign.codePointAt(0) - zero < 9) {
      zero -= 1;
    }
    return String(sign.codePointAt(0) - zero);
  });
}

const fits = (pattern, digits) => Boolean(pattern) && new RegExp(`^(?:${pattern})$`).test(digits);

export class Phones {
  constructor(regions) {
    this.regions = regions;
    this.byCode = new Map();
    for (const [id, { code, main }] of Object.entries(regions)) {
      const list = this.byCode.get(code) ?? [];
      list[main ? "unshift" : "push"](id);
      this.byCode.set(code, list);
    }
  }

  /** 0100 123 4567 becomes 100 123 4567: what is dialled only inside the country goes. */
  withoutTrunk(region, digits) {
    const { trunk, rule, any } = this.regions[region];
    const found = trunk ? new RegExp(`^(?:${trunk})`).exec(digits) : null;
    if (!found?.[0]) {
      return digits;
    }
    const rest = digits.slice(found[0].length);
    const short = rule && found.at(-1) && found.length > 1 ? rule.replace(/\$(\d)/g, (_, group) => found[group] ?? "") + rest : rest;
    return fits(any, digits) && !fits(any, short) ? digits : short;
  }

  /** The number after + or 00. */
  abroad(digits) {
    const code = [1, 2, 3].map((size) => digits.slice(0, size)).find((start) => this.byCode.has(start));
    for (const kind of code ? ["mobile", "other"] : []) {
      for (const region of this.byCode.get(code)) {
        const national = this.withoutTrunk(region, digits.slice(code.length));
        const { lead } = this.regions[region];
        const led = kind === "mobile" || !lead || new RegExp(`^(?:${lead})`).test(national);
        if (led && fits(this.regions[region][kind], national)) {
          return { region, kind, digits: code + national };
        }
      }
    }
    return null;
  }

  /** The number as it is written inside its own country. */
  atHome(region, digits) {
    const rules = this.regions[region];
    const tries = [this.withoutTrunk(region, digits)];
    if (digits.startsWith(rules.code)) {
      tries.push(this.withoutTrunk(region, digits.slice(rules.code.length)));
    }
    for (const kind of ["mobile", "other"]) {
      const national = tries.find((one) => fits(rules[kind], one));
      if (national) {
        return { region, kind, digits: rules.code + national };
      }
    }
    return null;
  }

  /** Gives {region, kind, digits}, or nothing when the text is not a phone number. */
  read(value, region) {
    let text = asciiDigits(value).trim();
    const link = LINK.exec(text);
    if (link) {
      text = `+${link[1]}`;
    }
    const digits = text.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 18) {
      return null;
    }
    if (/^[(\s]*\+/.test(text)) {
      return this.abroad(digits);
    }
    if (region && this.regions[region]) {
      const home = this.atHome(region, digits);
      const out = home ? null : new RegExp(`^(?:${this.regions[region].out || "00"})`).exec(digits);
      return home ?? (out ? this.abroad(digits.slice(out[0].length)) : null);
    }
    return digits.startsWith("00") ? this.abroad(digits.slice(2)) : null;
  }
}
