import React from 'react';

import './order-card.css';

interface OrderCardProps {
  /** `translated` is a card made for English whose words were replaced. `arabic` is the same card made for both. */
  variant: 'translated' | 'arabic';
}

export function OrderCard({ variant }: OrderCardProps) {
  const arabic = variant === 'arabic';
  return (
    <article className={`order-card ${variant}`} {...(arabic ? { lang: 'ar', dir: 'rtl' } : {})}>
      <p className="eyebrow">متجر الياسمين</p>
      <h3>{arabic ? 'طلبك خرج للتوصيل، وسيصل إليك اليوم' : 'طلبك خرج للتوصيل, وسيصل إليك اليوم'}</h3>
      <p className="note">
        {arabic
          ? 'المندوب في الطريق إليك، والمبلغ المطلوب ١٬٢٥٠ جنيهًا عند الاستلام، ويمكنك فتح الشحنة قبل الدفع.'
          : 'المندوب في الطريق إليك, والمبلغ المطلوب 1,250 جنيهًا عند الاستلام خلال ٢٤ ساعة, ويمكنك فتح الشحنة قبل الدفع.'}
      </p>
      <button type="button">{arabic ? 'هل تريد تغيير الموعد؟' : 'هل تريد تغيير الموعد?'}</button>
    </article>
  );
}
