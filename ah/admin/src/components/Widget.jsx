import { useEffect, useState } from 'react';
import { Widget, useFetchClient } from '@strapi/strapi/admin';
import { useWords } from '../words.js';
import { DomainTable } from './DomainTable.jsx';

const ROWS = 4;

/** The domains that need a look first, on the homepage. */
export default function DomainWidget() {
  const { get } = useFetchClient();
  const { word } = useWords();
  const [answer, setAnswer] = useState(null);

  useEffect(() => {
    let here = true;
    get('/domain-expiry/dates').then(
      ({ data }) => here && setAnswer(data),
      () => here && setAnswer({ failed: true }),
    );
    return () => {
      here = false;
    };
  }, [get]);

  if (!answer) return <Widget.Loading />;
  if (answer.failed) return <Widget.Error />;
  if (!answer.domains.length) return <Widget.NoData>{word('empty')}</Widget.NoData>;
  return <DomainTable domains={answer.domains.slice(0, ROWS)} />;
}
