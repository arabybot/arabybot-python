import { type Occasion } from './hijri';

export type Language = 'ar' | 'en' | 'fr' | 'id' | 'tr' | 'ur';
export type Digits = 'auto' | 'latn' | 'arab';

interface Words {
  locale: string;
  months: string[];
  era: string;
  today: string;
  /** What stands above the number of days: "until Ramadan" */
  until: (what: string) => string;
  occasions: Record<Occasion, string>;
}

export const words: Record<Language, Words> = {
  ar: {
    locale: 'ar-EG',
    months: [
      'المحرّم',
      'صفر',
      'ربيع الأول',
      'ربيع الآخر',
      'جمادى الأولى',
      'جمادى الآخرة',
      'رجب',
      'شعبان',
      'رمضان',
      'شوّال',
      'ذو القعدة',
      'ذو الحجة',
    ],
    era: 'هـ',
    today: 'اليوم',
    until: (what) => `باقٍ على ${what}`,
    occasions: {
      newYear: 'رأس السنة الهجرية',
      ashura: 'يوم عاشوراء',
      mawlid: 'المولد النبوي',
      ramadan: 'أول رمضان',
      fitr: 'عيد الفطر',
      arafah: 'يوم عرفة',
      adha: 'عيد الأضحى',
    },
  },
  en: {
    locale: 'en-GB',
    months: [
      'Muharram',
      'Safar',
      'Rabi al-Awwal',
      'Rabi al-Thani',
      'Jumada al-Ula',
      'Jumada al-Akhirah',
      'Rajab',
      'Shaban',
      'Ramadan',
      'Shawwal',
      'Dhu al-Qadah',
      'Dhu al-Hijjah',
    ],
    era: 'AH',
    today: 'Today',
    until: (what) => `Until ${what}`,
    occasions: {
      newYear: 'the Hijri New Year',
      ashura: 'Ashura',
      mawlid: 'Mawlid',
      ramadan: 'Ramadan',
      fitr: 'Eid al-Fitr',
      arafah: 'the Day of Arafah',
      adha: 'Eid al-Adha',
    },
  },
  fr: {
    locale: 'fr-FR',
    months: [
      'Mouharram',
      'Safar',
      'Rabi al-awal',
      'Rabi ath-thani',
      'Joumada al-oula',
      'Joumada ath-thania',
      'Rajab',
      'Chaabane',
      'Ramadan',
      'Chawwal',
      'Dhou al-qi’da',
      'Dhou al-hijja',
    ],
    era: 'H',
    today: 'Aujourd’hui',
    until: (what) => `Avant ${what}`,
    occasions: {
      newYear: 'le Nouvel An hégirien',
      ashura: 'Achoura',
      mawlid: 'le Mawlid',
      ramadan: 'le Ramadan',
      fitr: 'l’Aïd el-Fitr',
      arafah: 'le jour d’Arafat',
      adha: 'l’Aïd el-Adha',
    },
  },
  id: {
    locale: 'id-ID',
    months: [
      'Muharam',
      'Safar',
      'Rabiulawal',
      'Rabiulakhir',
      'Jumadilawal',
      'Jumadilakhir',
      'Rajab',
      'Syakban',
      'Ramadan',
      'Syawal',
      'Zulkaidah',
      'Zulhijah',
    ],
    era: 'H',
    today: 'Hari ini',
    until: (what) => `Menuju ${what}`,
    occasions: {
      newYear: 'Tahun Baru Islam',
      ashura: 'Hari Asyura',
      mawlid: 'Maulid Nabi',
      ramadan: 'Ramadan',
      fitr: 'Idulfitri',
      arafah: 'Hari Arafah',
      adha: 'Iduladha',
    },
  },
  tr: {
    locale: 'tr-TR',
    months: [
      'Muharrem',
      'Safer',
      'Rebiülevvel',
      'Rebiülahir',
      'Cemaziyelevvel',
      'Cemaziyelahir',
      'Recep',
      'Şaban',
      'Ramazan',
      'Şevval',
      'Zilkade',
      'Zilhicce',
    ],
    era: 'H.',
    today: 'Bugün',
    until: (what) => `Kalan süre: ${what}`,
    occasions: {
      newYear: 'Hicri yılbaşı',
      ashura: 'Aşure Günü',
      mawlid: 'Mevlid-i Nebi',
      ramadan: 'Ramazan',
      fitr: 'Ramazan Bayramı',
      arafah: 'Kurban Bayramı arifesi',
      adha: 'Kurban Bayramı',
    },
  },
  ur: {
    locale: 'ur-PK',
    months: [
      'محرم',
      'صفر',
      'ربیع الاول',
      'ربیع الثانی',
      'جمادی الاول',
      'جمادی الثانی',
      'رجب',
      'شعبان',
      'رمضان',
      'شوال',
      'ذوالقعدہ',
      'ذوالحجہ',
    ],
    era: 'ھ',
    today: 'آج',
    until: (what) => `باقی: ${what}`,
    occasions: {
      newYear: 'نیا ہجری سال',
      ashura: 'یوم عاشورہ',
      mawlid: 'عید میلاد النبی',
      ramadan: 'رمضان',
      fitr: 'عید الفطر',
      arafah: 'یوم عرفہ',
      adha: 'عید الاضحیٰ',
    },
  },
};

export const isRtl = (language: Language) => language === 'ar' || language === 'ur';

/** Arabic is read with ٠١٢٣ in one country and with 0123 in the next, so the digits are a choice of their own. */
export function numbering(language: Language, digits: Digits): string {
  if (digits === 'auto') {
    return language === 'ar' ? 'arab' : 'latn';
  }
  return digits === 'arab' && language === 'ur' ? 'arabext' : digits;
}

/** Formats numbers and Gregorian dates of days (UTC noon) in the language and the digits of the panel */
export function writer(language: Language, digits: Digits) {
  const locale = `${words[language].locale}-u-ca-gregory-nu-${numbering(language, digits)}`;
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const dates = (style: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...style });
  return {
    locale,
    number: (value: number) => plain.format(value),
    days: (count: number) => {
      const parts = new Intl.NumberFormat(locale, { style: 'unit', unit: 'day', unitDisplay: 'long' }).formatToParts(
        count
      );
      return parts
        .filter((one) => one.type === 'unit' || one.type === 'literal')
        .map((one) => one.value)
        .join('')
        .trim();
    },
    weekday: (date: Date, width: 'long' | 'short' | 'narrow' = 'long') => dates({ weekday: width }).format(date),
    gregorian: (date: Date) => dates({ day: 'numeric', month: 'long', year: 'numeric' }).format(date),
    months: (from: Date, to: Date) => dates({ month: 'long', year: 'numeric' }).formatRange(from, to),
    dayOfMonth: (date: Date) => plain.format(date.getUTCDate()),
    time: (moment: Date, timeZone: string | undefined, seconds: boolean, twelve: boolean) => {
      const style: Intl.DateTimeFormatOptions = {
        hour: twelve ? 'numeric' : '2-digit',
        minute: '2-digit',
        second: seconds ? '2-digit' : undefined,
        hourCycle: twelve ? 'h12' : 'h23',
      };
      try {
        return new Intl.DateTimeFormat(locale, { ...style, timeZone }).format(moment);
      } catch {
        return new Intl.DateTimeFormat(locale, style).format(moment);
      }
    },
  };
}
export type Writer = ReturnType<typeof writer>;
