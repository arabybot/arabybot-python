import React from 'react';

import './message.css';

export type Locale = 'en' | 'ar';

const TEXT = {
  en: {
    name: 'Salma Adel',
    time: '10:24',
    quote: 'Can you deliver before Thursday?',
    text: 'Yes, your order leaves the warehouse tomorrow morning.',
    reply: 'Reply',
    open: 'Open order',
  },
  ar: {
    name: 'سلمى عادل',
    time: '10:24',
    quote: 'هل يمكن التوصيل قبل الخميس؟',
    text: 'نعم، يخرج طلبك من المخزن صباح الغد.',
    reply: 'رد',
    open: 'افتح الطلب',
  },
};

const Reply = () => (
  <svg className="icon-reply" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M9 17 4 12l5-5" />
    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
  </svg>
);

const Chevron = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m9 18 6-6-6-6" />
  </svg>
);

interface MessageProps {
  /** `physical` was styled with left and right, `logical` with start and end. They look the same in English. */
  css: 'physical' | 'logical';
  locale?: Locale;
}

export function Message({ css, locale = 'en' }: MessageProps) {
  const text = TEXT[locale];
  return (
    <article className={`message ${css}`} lang={locale}>
      <span className="unread" />
      <span className="avatar" aria-hidden>
        {text.name[0]}
      </span>
      <div className="body">
        <header>
          <strong>{text.name}</strong>
          <time>{text.time}</time>
        </header>
        <blockquote>{text.quote}</blockquote>
        <p>{text.text}</p>
        <footer>
          <button type="button">
            <Reply />
            {text.reply}
          </button>
          <a href="#order">
            {text.open}
            <Chevron />
          </a>
        </footer>
      </div>
    </article>
  );
}
