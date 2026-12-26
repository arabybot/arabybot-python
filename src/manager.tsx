import { SideBySideIcon } from '@storybook/icons';
import React from 'react';
import { Badge, ToggleButton } from 'storybook/internal/components';
import { STORY_CHANGED } from 'storybook/internal/core-events';
import { addons, types, useStorybookApi } from 'storybook/manager-api';

import { ADDON_ID, EVENTS, FRAMES_ID, PANEL_ID, PARAM_KEY, TOOL_ID } from './constants.ts';
import { Frames } from './Frames.tsx';
import { Panel } from './Panel.tsx';
import { update, useStore } from './store.ts';
import type { Result } from './types.ts';

const Title = () => {
  const selected = useStorybookApi().getSelectedPanel() === PANEL_ID;
  const { result } = useStore();
  const count = result ? result.css.length + result.icon.length + result.overflow.length + result.position.length : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span>Right to left</span>
      {count > 0 && (
        <Badge compact status={selected ? 'active' : 'neutral'}>
          {count}
        </Badge>
      )}
    </div>
  );
};

const Tool = () => {
  const { both } = useStore();
  return (
    <ToggleButton
      variant="ghost"
      padding="small"
      pressed={both}
      ariaLabel="Left to right and right to left, side by side"
      onClick={() => update({ both: !both })}
    >
      <SideBySideIcon />
    </ToggleButton>
  );
};

/**
 * When the second frame moves on to another story, messages of the page it leaves may still be on their way. They arrive
 * without a source, and Storybook, which has no use for them, would warn about them in the console.
 */
function dropLateMessages(event: MessageEvent): void {
  const { source, origin, data } = event;
  const text: unknown = typeof data === 'string' ? data : data?.key;
  if (!source && origin === location.origin && typeof text === 'string' && text.includes('storybook-channel')) event.stopImmediatePropagation();
}

addons.register(ADDON_ID, (api) => {
  window.addEventListener('message', dropLateMessages, true);
  api.on(STORY_CHANGED, () => update({ result: null, selected: null }));
  api.on(EVENTS.RESULT, (result: Result) => update({ result, selected: null }));

  addons.add(FRAMES_ID, { type: types.PREVIEW, render: Frames });
  addons.add(TOOL_ID, { type: types.TOOL, title: 'Side by side', match: ({ viewMode }) => viewMode === 'story', render: () => <Tool /> });
  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: Title,
    match: ({ viewMode }) => viewMode === 'story',
    render: ({ active }) => (active ? <Panel /> : null),
    paramKey: PARAM_KEY,
  });
});
