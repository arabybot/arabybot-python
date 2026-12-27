import { useIntl } from 'react-intl';
import english from './translations/en.json';
import { key } from './plugin.js';

/** Gives the word for an id in the language of the panel, and in English where there is no translation. */
export function useWords() {
  const { formatMessage, formatDate, formatRelativeTime } = useIntl();
  return {
    word: (id, values) => formatMessage({ id: key(id), defaultMessage: english[id] }, values),
    date: day => formatDate(day, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    time: moment => formatDate(moment, { dateStyle: 'medium', timeStyle: 'short' }),
    // "in 12 days", "tomorrow", "3 days ago"
    away: days => formatRelativeTime(days, 'day', { numeric: 'auto' }),
  };
}
