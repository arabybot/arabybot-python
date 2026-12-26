import { ChevronSmallDownIcon, LocationIcon, SyncIcon } from '@storybook/icons';
import React, { useEffect, useState } from 'react';
import { HIGHLIGHT, HIGHLIGHT_MENU_CLICK, REMOVE_HIGHLIGHT, SCROLL_INTO_VIEW } from 'storybook/highlight';
import { Badge, Button, EmptyTabContent, ToggleButton } from 'storybook/internal/components';
import { useChannel, useStorybookApi } from 'storybook/manager-api';
import { styled } from 'storybook/theming/emotion';

import { EVENTS, HIGHLIGHT_ID, PANEL_ID } from './constants.ts';
import { update, useStore } from './store.ts';
import type { Finding, FoundElement, Level, RuleId } from './types.ts';

const OUTLINE: Record<Level, string> = { error: '2px solid #ff4400', warning: '2px dashed #e69d00' };
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

const Page = styled.div(({ theme }) => ({
  containerType: 'inline-size',
  fontSize: theme.typography.size.s2,
  lineHeight: 1.5,
  color: theme.color.defaultText,
}));

const Bar = styled.div(({ theme }) => ({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 6,
  minHeight: 40,
  padding: '5px 10px 5px 15px',
  background: theme.background.content,
  borderBottom: `1px solid ${theme.appBorderColor}`,
}));

const Summary = styled.div(({ theme }) => ({
  flexGrow: 1,
  span: { color: theme.textMutedColor },
}));

const Row = styled.section(({ theme }) => ({ borderBottom: `1px solid ${theme.appBorderColor}` }));

const Head = styled.button(({ theme }) => ({
  all: 'unset',
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  minHeight: 40,
  padding: '6px 15px',
  cursor: 'pointer',
  '&:hover': { background: theme.background.hoverable },
  '&:focus-visible': { outline: `2px solid ${theme.color.secondary}`, outlineOffset: -2 },
  strong: { flexGrow: 1 },
  small: { color: theme.textMutedColor, fontSize: theme.typography.size.s1, whiteSpace: 'nowrap' },
  svg: { color: theme.textMutedColor, transition: 'transform 0.1s ease-in-out' },
  '&[aria-expanded="true"] svg': { transform: 'rotate(180deg)' },
}));

const Body = styled.div({
  display: 'grid',
  gap: 20,
  padding: '4px 15px 20px',
  '@container (min-width: 760px)': { gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 30 },
});

const Elements = styled.ul(({ theme }) => ({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  alignSelf: 'start',
  border: `1px solid ${theme.appBorderColor}`,
  borderRadius: theme.appBorderRadius,
  'li + li': { borderTop: `1px solid ${theme.appBorderColor}` },
}));

const Item = styled.li({ display: 'flex', alignItems: 'start', gap: 10, padding: '8px 8px 10px 12px' });

const Quote = styled.div({ flexGrow: 1, minWidth: 0 });

const Arabic = styled.p(({ theme }) => ({
  margin: 0,
  textAlign: 'start',
  fontSize: 16,
  lineHeight: 1.8,
  overflowWrap: 'anywhere',
  '&[data-suggestion]': { color: theme.fgColor.positive },
}));

const Detail = styled.p(({ theme }) => ({
  margin: '2px 0 0',
  fontFamily: theme.typography.fonts.mono,
  fontSize: theme.typography.size.s1,
  overflowWrap: 'anywhere',
  color: theme.textMutedColor,
  b: { fontWeight: 'normal', color: theme.color.defaultText },
}));

const About = styled.div(({ theme }) => ({
  p: { margin: '0 0 10px', maxWidth: '68ch' },
  'p:first-of-type': { color: theme.textMutedColor },
  pre: {
    margin: 0,
    padding: '8px 10px',
    overflowX: 'auto',
    whiteSpace: 'pre',
    fontFamily: theme.typography.fonts.mono,
    fontSize: theme.typography.size.s1,
    lineHeight: 1.7,
    background: theme.background.app,
    border: `1px solid ${theme.appBorderColor}`,
    borderRadius: theme.appBorderRadius,
  },
}));

const FoundRow = ({ element, onShow }: { element: FoundElement; onShow: () => void }) => (
  <Item>
    <Quote>
      <Arabic lang="ar" dir="rtl">
        {element.text}
      </Arabic>
      {element.suggestion && (
        <Arabic lang="ar" dir="rtl" data-suggestion>
          {element.suggestion}
        </Arabic>
      )}
      <Detail>
        <b>{element.name}</b> {element.detail}
      </Detail>
    </Quote>
    <Button variant="ghost" padding="small" ariaLabel="Show in the story" onClick={onShow}>
      <LocationIcon />
    </Button>
  </Item>
);

export const Panel = () => {
  const { result, running, highlight } = useStore();
  const selected = useStorybookApi().getSelectedPanel() === PANEL_ID;
  /** What the reader opened or closed; until then the first finding is open. */
  const [open, setOpen] = useState<Partial<Record<RuleId, boolean>>>({});
  const findings = result?.findings ?? [];

  const emit = useChannel({
    [HIGHLIGHT_MENU_CLICK]: (highlightId: string, rule: string) => {
      if (!highlightId.startsWith(HIGHLIGHT_ID)) return;
      setOpen((now) => ({ ...now, [rule]: true }));
      setTimeout(() => document.getElementById(`${PANEL_ID}/${rule}`)?.scrollIntoView({ block: 'nearest' }), 50);
    },
  });

  useEffect(() => setOpen({}), [result?.storyId]);

  useEffect(() => {
    for (const level of ['error', 'warning'] as const) {
      const id = `${HIGHLIGHT_ID}/${level}`;
      const shown = findings.filter((f) => f.level === level);
      if (!highlight || !selected || !shown.length) {
        emit(REMOVE_HIGHLIGHT, id);
        continue;
      }
      emit(HIGHLIGHT, {
        id,
        priority: level === 'error' ? 1 : 0,
        selectors: [...new Set(shown.flatMap((f) => f.elements.map((e) => e.selector)))],
        styles: { outline: OUTLINE[level], outlineOffset: '2px' },
        hoverStyles: { backgroundColor: 'rgba(255, 68, 0, 0.08)' },
        // Every finding is offered, whichever outline was pressed: one element may have an error and a warning.
        menu: findings.map((f) => [
          {
            id: f.rule,
            title: f.title,
            description: f.fix,
            iconRight: 'chevronRight' as const,
            clickable: true,
            selectors: f.elements.map((e) => e.selector),
          },
        ]),
      });
    }
  }, [result, highlight, selected]);

  if (result?.disabled) {
    return <EmptyTabContent title="The Arabic text check is off for this story" description="Its parameters set arabicText.disable." />;
  }
  if (result?.error) {
    return <EmptyTabContent title="The check stopped with an error" description={result.error} />;
  }
  if (!result) {
    return <EmptyTabContent title={running ? 'Waiting for the story' : 'The story did not render'} />;
  }

  const again = (
    <Button
      variant="ghost"
      ariaLabel={false}
      onClick={() => {
        update({ running: true });
        emit(EVENTS.CHECK);
      }}
    >
      <SyncIcon />
      Check again
    </Button>
  );

  if (!findings.length) {
    return (
      <EmptyTabContent
        title={result.checked ? 'Nothing wrong found' : 'No Arabic text in this story'}
        description={
          result.checked
            ? `${plural(result.checked, 'Arabic text')} checked.`
            : 'Give the story Arabic content, or switch your locale to Arabic, and the check runs by itself.'
        }
        footer={again}
      />
    );
  }

  const errors = findings.filter((f) => f.level === 'error').length;
  return (
    <Page>
      <Bar>
        <Summary aria-live="polite">
          {[errors && plural(errors, 'error'), findings.length - errors && plural(findings.length - errors, 'warning')].filter(Boolean).join(', ')}{' '}
          <span>in {plural(result.checked, 'Arabic text')}</span>
        </Summary>
        <ToggleButton variant="ghost" ariaLabel={false} pressed={highlight} onClick={() => update({ highlight: !highlight })}>
          Highlight
        </ToggleButton>
        {again}
      </Bar>
      {findings.map((finding, i) => (
        <FindingRow
          key={finding.rule}
          finding={finding}
          open={open[finding.rule] ?? i === 0}
          onToggle={(value) => setOpen((now) => ({ ...now, [finding.rule]: value }))}
          onShow={(element) => emit(SCROLL_INTO_VIEW, element.selector)}
        />
      ))}
    </Page>
  );
};

interface FindingRowProps {
  finding: Finding;
  open: boolean;
  onToggle: (open: boolean) => void;
  onShow: (element: FoundElement) => void;
}

const FindingRow = ({ finding, open, onToggle, onShow }: FindingRowProps) => {
  const id = `${PANEL_ID}/${finding.rule}`;
  return (
    <Row id={id} data-rule={finding.rule}>
      <Head type="button" aria-expanded={open} aria-controls={`${id}/details`} onClick={() => onToggle(!open)}>
        <Badge status={finding.level === 'error' ? 'negative' : 'warning'}>{finding.level === 'error' ? 'Error' : 'Warning'}</Badge>
        <strong>{finding.title}</strong>
        <small>{plural(finding.elements.length, 'element')}</small>
        <ChevronSmallDownIcon />
      </Head>
      {open && (
        <Body id={`${id}/details`}>
          <Elements>
            {finding.elements.map((element) => (
              <FoundRow key={element.selector} element={element} onShow={() => onShow(element)} />
            ))}
          </Elements>
          <About>
            <p>{finding.why}</p>
            <p>{finding.fix}</p>
            <pre>{finding.code}</pre>
          </About>
        </Body>
      )}
    </Row>
  );
};
