import { SyncIcon } from '@storybook/icons';
import React, { useEffect, type ReactNode } from 'react';
import { HIGHLIGHT, REMOVE_HIGHLIGHT, SCROLL_INTO_VIEW } from 'storybook/highlight';
import { Button, EmptyTabContent } from 'storybook/internal/components';
import { useChannel } from 'storybook/manager-api';
import { styled } from 'storybook/theming/emotion';

import { ADDON_ID, EVENTS, HIGHLIGHT_ID } from './constants.ts';
import { update, useStore } from './store.ts';
import type { ElementFinding, Kind } from './types.ts';

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

const Page = styled.div(({ theme }) => ({
  containerType: 'inline-size',
  color: theme.color.defaultText,
  fontSize: theme.typography.size.s2,
  lineHeight: 1.5,
}));

const Bar = styled.div(({ theme }) => ({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  minHeight: 40,
  padding: '5px 10px 5px 15px',
  borderBottom: `1px solid ${theme.appBorderColor}`,
  background: theme.background.content,
}));

const Group = styled.section(({ theme }) => ({
  padding: '14px 15px 18px',
  borderBottom: `1px solid ${theme.appBorderColor}`,
  h3: { margin: 0, fontSize: theme.typography.size.s2, fontWeight: theme.typography.weight.bold },
  '& > p': { maxWidth: '80ch', margin: '2px 0 10px', color: theme.textMutedColor },
  '& > p code': { fontFamily: theme.typography.fonts.mono, fontSize: theme.typography.size.s1, color: theme.color.defaultText },
}));

const Rows = styled.ul(({ theme }) => ({
  margin: 0,
  padding: 0,
  overflow: 'hidden',
  listStyle: 'none',
  border: `1px solid ${theme.appBorderColor}`,
  borderRadius: theme.appBorderRadius,
  background: theme.background.content,
  'li + li': { borderTop: `1px solid ${theme.appBorderColor}` },
}));

const RowButton = styled.button(({ theme }) => ({
  all: 'unset',
  boxSizing: 'border-box',
  display: 'grid',
  alignItems: 'baseline',
  gap: '2px 16px',
  width: '100%',
  padding: '8px 12px',
  cursor: 'pointer',
  fontFamily: theme.typography.fonts.mono,
  fontSize: theme.typography.size.s1,
  overflowWrap: 'anywhere',
  '&:hover': { background: theme.background.hoverable },
  '&:focus-visible': { outline: `2px solid ${theme.color.secondary}`, outlineOffset: -2 },
  '&[aria-pressed="true"]': { boxShadow: `inset 3px 0 0 ${theme.color.secondary}`, background: theme.background.hoverable },
  small: { fontSize: 'inherit', color: theme.textMutedColor },
  del: { color: theme.fgColor.negative, textDecoration: 'none' },
  ins: { color: theme.fgColor.positive, textDecoration: 'none' },
  'ins::before': { content: '"→ "', color: theme.textMutedColor },
  '@container (min-width: 700px)': {
    gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 5fr) minmax(0, 4fr)',
    '&[data-columns="2"]': { gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 9fr)' },
  },
}));

const GROUPS: Record<Kind, { title: string; about: ReactNode }> = {
  css: {
    title: 'CSS that names a side',
    about: 'These rules hold an element on one side in both directions. What stands after the arrow follows the text.',
  },
  icon: {
    title: 'Icons that keep pointing the same way',
    about: (
      <>
        Back, next and arrows point along the text, so they turn around with it: <code>{'[dir="rtl"] .icon { scale: -1 1; }'}</code>
      </>
    ),
  },
  overflow: {
    title: 'Too wide',
    about: 'Measured at the width of the frame, once in each direction.',
  },
  position: {
    title: 'Stayed on the same side',
    about: 'No rule above explains these. Look for a transform, a position set by a script, or a width that differs between the directions.',
  },
};

export const Panel = () => {
  const { result, selected } = useStore();
  const emit = useChannel({});

  const rows = {
    css: (result?.css ?? []).map((f) => ({ ...f, key: `css/${f.where}/${f.declared}/${f.source}` })),
    icon: (result?.icon ?? []).map(asRow('icon')),
    overflow: (result?.overflow ?? []).map(asRow('overflow')),
    position: (result?.position ?? []).map(asRow('position')),
  };
  const all = [...rows.css, ...rows.icon, ...rows.overflow, ...rows.position];

  useEffect(() => {
    const elements = all.find((row) => row.key === selected)?.elements;
    const highlight = elements && {
      id: HIGHLIGHT_ID,
      priority: 1,
      selectors: elements,
      styles: { outline: '2px solid #ff4400', outlineOffset: '1px', backgroundColor: 'rgba(255, 68, 0, 0.08)' },
    };
    if (highlight) {
      emit(HIGHLIGHT, highlight);
      emit(SCROLL_INTO_VIEW, elements[0]);
    } else {
      emit(REMOVE_HIGHLIGHT, HIGHLIGHT_ID);
    }
    document
      .querySelector<HTMLIFrameElement>(`iframe[data-addon="${ADDON_ID}"]`)
      ?.contentWindow?.postMessage({ type: HIGHLIGHT_ID, highlight }, location.origin);
  }, [selected, result]);

  if (!result) return <EmptyTabContent title="Waiting for the story" />;
  if (result.error) return <EmptyTabContent title="The comparison stopped with an error" description={result.error} />;

  const again = (
    <Button variant="ghost" ariaLabel={false} onClick={() => emit(EVENTS.CHECK)}>
      <SyncIcon />
      Check again
    </Button>
  );
  const unreadable = result.unreadable.length > 0 && (
    <Group>
      <h3>Not read</h3>
      <p>The browser does not let a page read stylesheets from another site: {result.unreadable.join(', ')}</p>
    </Group>
  );
  if (!all.length) {
    return (
      <>
        <EmptyTabContent title="Everything mirrors" description="The story was laid out in both directions and compared." footer={again} />
        {unreadable}
      </>
    );
  }

  const toggle = (key: string) => update({ selected: selected === key ? null : key });
  return (
    <Page>
      <Bar>
        <span>{plural(all.length, 'finding')}. Press a row to see it in both frames.</span>
        {again}
      </Bar>
      {rows.css.length > 0 && (
        <Section kind="css">
          {rows.css.map((f) => (
            <li key={f.key}>
              <RowButton type="button" aria-pressed={selected === f.key} onClick={() => toggle(f.key)}>
                <del>{f.declared}</del>
                <ins>{f.instead}</ins>
                <small>
                  {f.where}
                  {f.source && ` in ${f.source}`}
                  {f.elements.length > 1 && `, ${f.elements.length} elements`}
                </small>
              </RowButton>
            </li>
          ))}
        </Section>
      )}
      {(['icon', 'overflow', 'position'] as const).map(
        (kind) =>
          rows[kind].length > 0 && (
            <Section key={kind} kind={kind}>
              {rows[kind].map((f) => (
                <li key={f.key}>
                  <RowButton type="button" data-columns="2" aria-pressed={selected === f.key} onClick={() => toggle(f.key)}>
                    <span>
                      {f.name}
                      {f.elements.length > 1 && ` × ${f.elements.length}`}
                    </span>
                    <small>{f.detail}</small>
                  </RowButton>
                </li>
              ))}
            </Section>
          ),
      )}
      {unreadable}
    </Page>
  );
};

const asRow = (kind: Kind) => (f: ElementFinding) => ({ ...f, key: `${kind}/${f.name}/${f.detail}` });

const Section = ({ kind, children }: { kind: Kind; children: ReactNode }) => (
  <Group data-kind={kind}>
    <h3>{GROUPS[kind].title}</h3>
    <p>{GROUPS[kind].about}</p>
    <Rows>{children}</Rows>
  </Group>
);
