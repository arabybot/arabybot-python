import { forwardRef, useEffect, useState } from 'react';
import { Field, Flex, Link, Textarea, Typography } from '@strapi/design-system';
import { ExternalLink } from '@strapi/icons';
import { useField, useForm } from '@strapi/strapi/admin';
import { useIntl } from 'react-intl';

import { read, write } from '../link.js';
import { namesIn } from '../names.js';
import { key } from '../plugin.js';

const PROBLEMS = {
  empty: 'Write the phone number too.',
  plus: 'Start the number with + and its country code, like +20 100 123 4567.',
  abroad: 'This is not a complete phone number. Check the digits after the country code.',
  country: 'This is not a phone number in {country}. Numbers of other countries start with + and their code.',
};

const Input = forwardRef(({ attribute, disabled, hint, label, labelAction, name, required }, ref) => {
  const { formatMessage, locale } = useIntl();
  const field = useField(name);
  const country = attribute?.options?.country;
  const saved = field.value ?? '';

  // What was typed stays as it was typed, until the entry itself changes: another language, or "Discard changes".
  const [typed, setTyped] = useState({ value: null });
  const { number, message } = typed.value === saved ? typed : read(saved);
  const { problem, region } = write({ number, message }, country);

  // What Strapi said about the link when it last looked at the entry. It no longer holds once the link changes.
  const errors = useForm('WhatsAppLinkInput', form => form.errors);
  const [judged, setJudged] = useState(saved);
  useEffect(() => setJudged(saved), [errors]);

  const change = part => {
    const next = { number, message, ...part };
    const { value } = write(next, country);
    setTyped({ ...next, value });
    field.onChange(name, value || null);
  };

  const word = (id, defaultMessage, values) => formatMessage({ id: key(id), defaultMessage }, values);
  const countryOf = id => namesIn(locale)(id);
  const wrong = problem && word(`problem.${problem}`, PROBLEMS[problem], { country: country && problem === 'country' ? countryOf(country) : '' });

  return (
    <Flex direction="column" alignItems="stretch" gap={3}>
      <Field.Root id={name} name={name} hint={hint} error={wrong || (judged === saved ? field.error : undefined)} required={required}>
        <Field.Label action={labelAction}>{label}</Field.Label>
        <Field.Input
          ref={ref}
          dir="ltr"
          inputMode="tel"
          autoComplete="off"
          placeholder={country && country !== 'none' ? word('number', 'Phone number') : '+20 100 123 4567'}
          value={number}
          disabled={disabled}
          onChange={event => change({ number: event.target.value })}
        />
        <Field.Hint />
        <Field.Error />
      </Field.Root>
      <Field.Root id={`${name}.message`} name={`${name}.message`}>
        <Field.Label>{word('message', 'Message already written in the chat')}</Field.Label>
        <Textarea
          dir="auto"
          rows={3}
          placeholder={word('message.placeholder', 'Hello, I would like to ask about…')}
          value={message}
          disabled={disabled}
          onChange={event => change({ message: event.target.value })}
        />
      </Field.Root>
      {saved && !problem && (
        <Flex gap={3} wrap="wrap">
          <Link href={saved} isExternal endIcon={<ExternalLink />}>
            {word('open', 'Open the chat')}
          </Link>
          <Typography variant="pi" textColor="neutral600">
            <bdi dir="ltr">{read(saved).number}</bdi>
            {region && ` · ${countryOf(region)}`}
          </Typography>
        </Flex>
      )}
    </Flex>
  );
});

Input.displayName = 'WhatsAppLinkInput';

export default Input;
