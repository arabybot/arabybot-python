// An amount of money in Arabic words, the way cheques and invoices ask for it, with the grammar of numbers: ثلاثة جنيهات but ثلاث ليرات.
// Each money: is it a feminine word, how many digits its coins take, the word for one, two, three to ten, eleven to ninety-nine and whole hundreds; then the same for the coin.

const MONEY = {
  EGP: [false,2,["جنيه مصري","جنيهان مصريان","جنيهات مصرية","جنيهًا مصريًا","جنيه مصري"],[false,"قرش","قرشان","قروش","قرشًا","قرش"]],
  SAR: [false,2,["ريال سعودي","ريالان سعوديان","ريالات سعودية","ريالًا سعوديًا","ريال سعودي"],[true,"هللة","هللتان","هللات","هللة","هللة"]],
  QAR: [false,2,["ريال قطري","ريالان قطريان","ريالات قطرية","ريالًا قطريًا","ريال قطري"],[false,"درهم","درهمان","دراهم","درهمًا","درهم"]],
  OMR: [false,3,["ريال عماني","ريالان عمانيان","ريالات عمانية","ريالًا عمانيًا","ريال عماني"],[true,"بيسة","بيستان","بيسات","بيسة","بيسة"]],
  YER: [false,2,["ريال يمني","ريالان يمنيان","ريالات يمنية","ريالًا يمنيًا","ريال يمني"],[false,"فلس","فلسان","فلوس","فلسًا","فلس"]],
  AED: [false,2,["درهم إماراتي","درهمان إماراتيان","دراهم إماراتية","درهمًا إماراتيًا","درهم إماراتي"],[false,"فلس","فلسان","فلوس","فلسًا","فلس"]],
  MAD: [false,2,["درهم مغربي","درهمان مغربيان","دراهم مغربية","درهمًا مغربيًا","درهم مغربي"],[false,"سنتيم","سنتيمان","سنتيمات","سنتيمًا","سنتيم"]],
  KWD: [false,3,["دينار كويتي","ديناران كويتيان","دنانير كويتية","دينارًا كويتيًا","دينار كويتي"],[false,"فلس","فلسان","فلوس","فلسًا","فلس"]],
  BHD: [false,3,["دينار بحريني","ديناران بحرينيان","دنانير بحرينية","دينارًا بحرينيًا","دينار بحريني"],[false,"فلس","فلسان","فلوس","فلسًا","فلس"]],
  JOD: [false,3,["دينار أردني","ديناران أردنيان","دنانير أردنية","دينارًا أردنيًا","دينار أردني"],[false,"فلس","فلسان","فلوس","فلسًا","فلس"]],
  IQD: [false,3,["دينار عراقي","ديناران عراقيان","دنانير عراقية","دينارًا عراقيًا","دينار عراقي"],[false,"فلس","فلسان","فلوس","فلسًا","فلس"]],
  TND: [false,3,["دينار تونسي","ديناران تونسيان","دنانير تونسية","دينارًا تونسيًا","دينار تونسي"],[false,"مليم","مليمان","مليمات","مليمًا","مليم"]],
  DZD: [false,2,["دينار جزائري","ديناران جزائريان","دنانير جزائرية","دينارًا جزائريًا","دينار جزائري"],[false,"سنتيم","سنتيمان","سنتيمات","سنتيمًا","سنتيم"]],
  LYD: [false,3,["دينار ليبي","ديناران ليبيان","دنانير ليبية","دينارًا ليبيًا","دينار ليبي"],[false,"درهم","درهمان","دراهم","درهمًا","درهم"]],
  SDG: [false,2,["جنيه سوداني","جنيهان سودانيان","جنيهات سودانية","جنيهًا سودانيًا","جنيه سوداني"],[false,"قرش","قرشان","قروش","قرشًا","قرش"]],
  SYP: [true,2,["ليرة سورية","ليرتان سوريتان","ليرات سورية","ليرة سورية","ليرة سورية"],[false,"قرش","قرشان","قروش","قرشًا","قرش"]],
  LBP: [true,2,["ليرة لبنانية","ليرتان لبنانيتان","ليرات لبنانية","ليرة لبنانية","ليرة لبنانية"],[false,"قرش","قرشان","قروش","قرشًا","قرش"]],
  TRY: [true,2,["ليرة تركية","ليرتان تركيتان","ليرات تركية","ليرة تركية","ليرة تركية"],[false,"قرش","قرشان","قروش","قرشًا","قرش"]],
  USD: [false,2,["دولار أمريكي","دولاران أمريكيان","دولارات أمريكية","دولارًا أمريكيًا","دولار أمريكي"],[false,"سنت","سنتان","سنتات","سنتًا","سنت"]],
  EUR: [false,2,["يورو","يورو","يورو","يورو","يورو"],[false,"سنت","سنتان","سنتات","سنتًا","سنت"]],
  GBP: [false,2,["جنيه إسترليني","جنيهان إسترلينيان","جنيهات إسترلينية","جنيهًا إسترلينيًا","جنيه إسترليني"],[false,"بنس","بنسان","بنسات","بنسًا","بنس"]],
};
const NAMES = {
  EGP: "egp|le|l\\.e\\.?|e£|egyptian pounds?|pounds?|جنيه|جنيها|جنيهًا|جنيه مصري|جنيها مصريا|جنيهات|ج\\.م\\.?|ج",
  SAR: "sar|sr|﷼|⃁|saudi riyals?|riyals?|ريال|ريالا|ريالًا|ريالات|ريال سعودي|ر\\.س\\.?",
  QAR: "qar|qatari riyals?|ريال قطري|ر\\.ق\\.?",
  OMR: "omr|omani rials?|ريال عماني|ر\\.ع\\.?",
  YER: "yer|ريال يمني",
  AED: "aed|dhs?|dirhams?|درهم|درهما|درهمًا|دراهم|درهم إماراتي|درهم اماراتي|د\\.إ\\.?",
  MAD: "mad|moroccan dirhams?|درهم مغربي|د\\.م\\.?",
  KWD: "kwd|kd|kuwaiti dinars?|دينار|دينار كويتي|دنانير|د\\.ك\\.?",
  BHD: "bhd|bd|دينار بحريني|د\\.ب\\.?",
  JOD: "jod|jd|jordanian dinars?|دينار أردني|دينار اردني|د\\.أ\\.?",
  IQD: "iqd|iraqi dinars?|دينار عراقي|د\\.ع\\.?",
  TND: "tnd|dt|dinars? tunisiens?|دينار تونسي|د\\.ت\\.?",
  DZD: "dzd|da|دينار جزائري|د\\.ج\\.?",
  LYD: "lyd|دينار ليبي|د\\.ل\\.?",
  SDG: "sdg|جنيه سوداني",
  SYP: "syp|ليرة سورية|ل\\.س\\.?",
  LBP: "lbp|ليرة لبنانية|ليرة|ل\\.ل\\.?",
  TRY: "try|tl|₺|ليرة تركية",
  USD: "usd|us\\$|\\$|dollars?|دولار|دولارا|دولارًا|دولارات|دولار أمريكي",
  EUR: "eur|€|euros?|يورو",
  GBP: "gbp|£|sterling|جنيه إسترليني|جنيه استرليني",
};
const ONES = [["","واحد","اثنان","ثلاثة","أربعة","خمسة","ستة","سبعة","ثمانية","تسعة","عشرة","أحد عشر","اثنا عشر","ثلاثة عشر","أربعة عشر","خمسة عشر","ستة عشر","سبعة عشر","ثمانية عشر","تسعة عشر"],["","واحدة","اثنتان","ثلاث","أربع","خمس","ست","سبع","ثماني","تسع","عشر","إحدى عشرة","اثنتا عشرة","ثلاث عشرة","أربع عشرة","خمس عشرة","ست عشرة","سبع عشرة","ثماني عشرة","تسع عشرة"]];
const TENS = ["","","عشرون","ثلاثون","أربعون","خمسون","ستون","سبعون","ثمانون","تسعون"];
const HUNDREDS = ["","مائة","مائتان","ثلاثمائة","أربعمائة","خمسمائة","ستمائة","سبعمائة","ثمانمائة","تسعمائة"];
const BIG = [
  [1000000000, ["مليار","ملياران","مليارات","مليارًا","مليار"]],
  [1000000, ["مليون","مليونان","ملايين","مليونًا","مليون"]],
  [1000, ["ألف","ألفان","آلاف","ألفًا","ألف"]],
];

/** { whole, coins, money, sign: true for a money written beside it } when the text is a number with or without a money, else null */
export function read(text) {
  const plain = text.trim().replace(/[٠-٩]/g, sign => '٠١٢٣٤٥٦٧٨٩'.indexOf(sign)).replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u200e\u200f\u061c]/g, '');
  const parts = plain.match(/^([^\d]*?)\s*(\d[\d,]*(?:\.\d+)?)\s*([^\d]*)$/);
  const number = parts?.[2].match(/^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/);
  if (!number) return null;
  const beside = `${parts[1]} ${parts[3]}`.trim().replace(/\s+/g, ' ').toLowerCase();
  let money = null;
  if (beside) {
    money = Object.keys(NAMES).find(code => new RegExp(`^(?:${NAMES[code]})$`, 'u').test(beside)) ?? null;
    if (!money) return null;
  }
  const whole = number[1].replace(/,/g, '').replace(/^0+(?=\d)/, '');
  return whole.length > 12 ? null : { whole: Number(whole), coins: number[2] ?? '', money };
}

/** money null: only the number. frame: with فقط before and لا غير after. */
export function words({ whole, coins, money }, frame = true) {
  if (!money) return whole === 0 ? 'صفر' : number(whole, false, false);
  const [feminine, places, forms, small] = MONEY[money];
  // One more digit than there are coins is rounded, as a bank would.
  const sum = Math.round(Number(`0.${coins || '0'}`) * 10 ** places);
  const all = whole + Math.floor(sum / 10 ** places);
  const rest = sum % 10 ** places;
  const parts = [];
  if (all > 0 || rest === 0) parts.push(all === 0 ? `صفر ${forms[0]}` : counted(all, feminine, forms));
  if (rest > 0) parts.push(counted(rest, small[0], small.slice(1)));
  return frame ? `فقط ${parts.join(' و')} لا غير` : parts.join(' و');
}

export const known = Object.keys(MONEY);

/** A number with the thing it counts. */
function counted(many, feminine, forms) {
  const end = many % 100;
  if (many === 1) return `${forms[0]} ${ONES[Number(feminine)][1]}`;
  if (many === 2) return forms[1] === forms[0] ? `${ONES[Number(feminine)][2]} ${forms[0]}` : forms[1];
  // مائة جنيه وجنيه واحد, مائة جنيه وجنيهان
  if (end === 1 || end === 2) return `${counted(many - end, feminine, forms)} و${counted(end, feminine, forms)}`;
  return `${number(many, feminine)} ${end >= 3 && end <= 10 ? forms[2] : end >= 11 ? forms[3] : forms[4]}`;
}

function number(left, feminine, before = true) {
  const parts = [];
  for (const [size, forms] of BIG) {
    const many = Math.floor(left / size);
    left %= size;
    if (many > 0) parts.push(many === 1 ? forms[0] : many === 2 ? forms[1] : counted(many, false, forms));
  }
  if (left >= 100) {
    parts.push(HUNDREDS[Math.floor(left / 100)]);
    left %= 100;
  }
  if (left >= 20) {
    if (left % 10) parts.push((feminine && { 1: 'إحدى', 8: 'ثمانٍ' }[left % 10]) || ONES[Number(feminine)][left % 10]);
    parts.push(TENS[Math.floor(left / 10)]);
  } else if (left > 0) {
    parts.push(ONES[Number(feminine)][left]);
  }
  // مائتا جنيه, ألفا جنيه, أحد عشر ألف جنيه: the last word is shorter right before the thing it counts.
  if (left === 0 && before) {
    const last = parts.length - 1;
    parts[last] = parts[last].replace(/(مائت|ألف|مليون|مليار)ان$/, '$1ا').replace(/(ألف|مليون|مليار)ًا$/, '$1');
  }
  return parts.join(' و');
}
