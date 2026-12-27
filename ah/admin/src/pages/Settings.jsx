import { useEffect, useState } from 'react';
import { Box, Button, Field, Flex, Grid, NumberInput, Textarea, Typography } from '@strapi/design-system';
import { ArrowClockwise, Check } from '@strapi/icons';
import { Layouts, Page, useFetchClient, useNotification } from '@strapi/strapi/admin';

import { DomainTable } from '../components/DomainTable.jsx';
import { allowed } from '../plugin.js';
import { useWords } from '../words.js';

function Settings() {
  const { get, post, put } = useFetchClient();
  const { toggleNotification } = useNotification();
  const { word, time } = useWords();
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState({ names: '', days: 30 });
  const [wrong, setWrong] = useState({});
  const [dates, setDates] = useState(null);
  const [busy, setBusy] = useState('load');

  const show = ({ names, days }) => {
    const lines = names.map(name => name.shown).join('\n');
    setSaved({ names: lines, days });
    setForm({ names: lines, days });
  };
  const failed = () => toggleNotification({ type: 'danger', message: word('failed') });

  useEffect(() => {
    let here = true;
    (async () => {
      try {
        const { data } = await get('/domain-expiry/settings');
        if (!here) return;
        show(data);
        const answer = await get('/domain-expiry/dates');
        if (here) setDates(answer.data);
      } catch {
        if (here) failed();
      }
      if (here) setBusy(null);
    })();
    return () => {
      here = false;
    };
  }, []);

  const save = async event => {
    event.preventDefault();
    setBusy('save');
    setWrong({});
    try {
      const { data } = await put('/domain-expiry/settings', form);
      show(data);
      toggleNotification({ type: 'success', message: word('saved') });
      setDates((await get('/domain-expiry/dates')).data);
    } catch (error) {
      const { field, reason, values } = error?.response?.data?.error?.details ?? {};
      if (field) setWrong({ [field]: word(`wrong.${reason}`, { values: values.join(' ') }) });
      else failed();
    }
    setBusy(null);
  };

  const check = async () => {
    setBusy('check');
    try {
      setDates((await post('/domain-expiry/check')).data);
    } catch {
      failed();
    }
    setBusy(null);
  };

  if (!saved && busy) return <Page.Loading />;
  if (!saved) return <Page.Error />;
  const changed = form.names !== saved.names || form.days !== saved.days;

  return (
    <Page.Main>
      <Page.Title>{word('title')}</Page.Title>
      <form onSubmit={save}>
        <Layouts.Header
          title={word('title')}
          subtitle={word('subtitle')}
          primaryAction={
            <Button type="submit" startIcon={<Check />} loading={busy === 'save'} disabled={!changed || Boolean(busy)}>
              {word('save')}
            </Button>
          }
        />
        <Layouts.Content>
          <Flex direction="column" alignItems="stretch" gap={6}>
            <Box background="neutral0" hasRadius shadow="filterShadow" padding={6}>
              <Grid.Root gap={5}>
                <Grid.Item col={8} s={12} direction="column" alignItems="stretch">
                  <Field.Root name="names" hint={word('names.hint')} error={wrong.names}>
                    <Field.Label>{word('names')}</Field.Label>
                    <Textarea dir="ltr" rows={6} placeholder={'example.com\nexample.org'} value={form.names} onChange={event => setForm({ ...form, names: event.target.value })} />
                    <Field.Hint />
                    <Field.Error />
                  </Field.Root>
                </Grid.Item>
                <Grid.Item col={4} s={12} direction="column" alignItems="stretch">
                  <Field.Root name="days" hint={word('days.hint')} error={wrong.days}>
                    <Field.Label>{word('days')}</Field.Label>
                    <NumberInput value={form.days} onValueChange={days => setForm({ ...form, days })} />
                    <Field.Hint />
                    <Field.Error />
                  </Field.Root>
                </Grid.Item>
              </Grid.Root>
            </Box>

            {dates?.domains.length > 0 && (
              <Box background="neutral0" hasRadius shadow="filterShadow" padding={6}>
                <Flex justifyContent="space-between" alignItems="center" gap={4} wrap="wrap" paddingBottom={4}>
                  <Box>
                    <Typography variant="delta" tag="h2">
                      {word('dates')}
                    </Typography>
                    <Typography variant="pi" textColor="neutral600">
                      {word('checked', { time: time(dates.checked_at) })}
                    </Typography>
                  </Box>
                  <Button variant="tertiary" startIcon={<ArrowClockwise />} loading={busy === 'check'} disabled={Boolean(busy)} onClick={check}>
                    {word('check')}
                  </Button>
                </Flex>
                <DomainTable domains={dates.domains} />
              </Box>
            )}
          </Flex>
        </Layouts.Content>
      </form>
    </Page.Main>
  );
}

export default function ProtectedSettings() {
  return (
    <Page.Protect permissions={allowed.settings}>
      <Settings />
    </Page.Protect>
  );
}
