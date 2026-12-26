import type { Meta, StoryObj } from '@storybook/react-vite';
import React, { type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Each story has one thing wrong, and its name is the rule that finds it. */
const meta = { title: 'Rules' } satisfies Meta;
export default meta;
type Story = StoryObj;

const PLEX = "Inter, 'IBM Plex Sans Arabic', sans-serif";

const Arabic = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div lang="ar" dir="rtl" style={{ maxWidth: 460, fontFamily: PLEX, fontSize: 18, lineHeight: 1.8, ...style }}>
    {children}
  </div>
);

export const Direction: Story = {
  render: () => (
    <Arabic>
      <p dir="ltr">يصل طلبك خلال 3 أيام من الشراء عبر WhatsApp.</p>
    </Arabic>
  ),
};

export const Font: Story = {
  render: () => (
    <Arabic>
      <h3 style={{ fontFamily: 'Inter, sans-serif' }}>تابع طلبك من هاتفك</h3>
      <p>هذا السطر مكتوب بخط فيه حروف عربية.</p>
    </Arabic>
  ),
};

export const CutText: Story = {
  render: () => (
    <Arabic>
      <p style={{ overflow: 'hidden', height: 20, lineHeight: '20px', fontSize: 22 }}>جميع الحقوق محفوظة</p>
      <p style={{ overflow: 'hidden', width: 180, whiteSpace: 'nowrap' }}>الشحن مجاني لكل الطلبات في القاهرة والجيزة</p>
      <p style={{ overflow: 'hidden', height: 66 }}>
        يمكنك استبدال المنتج أو إرجاعه خلال أربعة عشر يومًا من تاريخ الاستلام، بشرط أن يكون بحالته الأصلية ومعه الفاتورة. وتتحمل أنت مصاريف الشحن إذا كان
        الإرجاع لأنك غيرت رأيك.
      </p>
    </Arabic>
  ),
};

export const TightLines: Story = {
  render: () => (
    <Arabic>
      <h2 style={{ fontSize: 34, lineHeight: 0.95, width: 300 }}>خصومات الجمعة على جميع الأجهزة المنزلية</h2>
    </Arabic>
  ),
};

export const LetterSpacing: Story = {
  render: () => (
    <Arabic>
      <h3 style={{ letterSpacing: '0.12em' }}>
        أحدث <b>المنتجات</b>
      </h3>
    </Arabic>
  ),
};

export const Language: Story = {
  render: () => (
    <div dir="rtl" style={{ fontFamily: PLEX, lineHeight: 1.8 }}>
      <p>أهلًا بك في متجرنا</p>
      <p>
        تصفح <a href="#offers">عروض اليوم</a> قبل أن تنتهي
      </p>
    </div>
  ),
};

export const Punctuation: Story = {
  render: () => (
    <Arabic>
      <p>هل وصل طلب رقم 1520?</p>
      <p>أهلًا يا سارة, طلبك جاهز; يمكنك استلامه الآن</p>
    </Arabic>
  ),
};

export const Digits: Story = {
  render: () => (
    <Arabic>
      <p>
        السعر <b>٣٥٠</b> جنيهًا بدلًا من <s>500</s>
      </p>
    </Arabic>
  ),
};

export const Italic: Story = {
  render: () => (
    <Arabic>
      <p>
        التوصيل <em>مجاني</em> اليوم
      </p>
    </Arabic>
  ),
};

export const Case: Story = {
  render: () => (
    <Arabic>
      <button type="button" style={{ font: 'inherit', textTransform: 'uppercase' }}>
        أضف إلى السلة
      </button>
    </Arabic>
  ),
};

export const Justify: Story = {
  render: () => (
    <Arabic style={{ width: 260 }}>
      <p style={{ textAlign: 'justify' }}>نرسل لك رسالة عند خروج الطلب من المخزن، ورسالة ثانية عند وصول المندوب إلى عنوانك.</p>
    </Arabic>
  ),
};

/** A dialog that opens in the body, outside the story's own element. */
export const Dialog: Story = {
  render: () =>
    createPortal(
      <div role="dialog" lang="ar" dir="rtl" style={{ position: 'fixed', inset: '80px auto auto 80px', padding: 20, border: '1px solid #ccc', fontFamily: PLEX, lineHeight: 1.8 }}>
        <p>هل تريد إلغاء الطلب?</p>
      </div>,
      document.body,
    ),
};

/** The page itself is Arabic, as in the real application. */
export const WholePage: Story = {
  beforeEach: () => {
    Object.assign(document.documentElement, { lang: 'ar', dir: 'rtl' });
    return () => Object.assign(document.documentElement, { lang: 'en', dir: '' });
  },
  render: () => <p style={{ width: 300, fontFamily: PLEX, fontSize: 18, lineHeight: 1.8 }}>هل تريد إلغاء الطلب?</p>,
};

/** Texts that look like one of the problems and are not. Nothing may be reported here. */
export const NothingWrong: Story = {
  render: () => (
    <>
      <p style={{ fontFamily: PLEX }}>Dear محمد, your order is on its way.</p>
      <Arabic>
        <p>السعر 1,250 جنيهًا؛ هل تريد الدفع الآن؟ راسلنا على help@example.com?subject=1</p>
        <p>هاتف iPhone 15 بسعر ٤٥٬٠٠٠ جنيه، ومقاس الورق A4</p>
        <p style={{ letterSpacing: 2 }}>دار</p>
        <p style={{ overflow: 'hidden', width: 160, whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>عنوان طويل اختار المصمم أن يختصره بنقاط</p>
        <p style={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', width: 200 }}>
          وصف طويل للمنتج يظهر منه سطران فقط، ثم يفتح القارئ الصفحة إن أراد أن يقرأ بقيته كاملة
        </p>
        <div style={{ overflow: 'auto', height: 60 }}>
          <p>نص طويل داخل صندوق له شريط تمرير، فلا يضيع منه شيء لأن القارئ يصل إلى آخره بإصبعه متى أراد، سطرًا بعد سطر</p>
        </div>
        <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>للقارئ الصوتي فقط</span>
        <p style={{ fontFamily: 'system-ui, sans-serif' }}>خط الجهاز نفسه</p>
        <p style={{ fontFamily: 'Tahoma, sans-serif' }}>خط موجود في ويندوز وماك</p>
        <input dir="auto" defaultValue="شارع التحرير، الدقي" style={{ font: 'inherit' }} />
        <p style={{ lineHeight: 1.35, fontSize: 28, width: 260 }}>عنوان كبير على سطرين متقاربين</p>
        <p>
          <code dir="ltr">git commit -m &quot;إصلاح, ثم نشر&quot;</code>
        </p>
      </Arabic>
    </>
  ),
};

export const NoArabic: Story = { render: () => <p>Your order is on its way.</p> };

export const SwitchedOff: Story = { ...Punctuation, parameters: { arabicText: { disable: true } } };

export const RuleSwitchedOff: Story = { ...Punctuation, parameters: { arabicText: { rules: { punctuation: false } } } };
