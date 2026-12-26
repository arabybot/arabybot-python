import React from 'react';
import { Badge } from 'storybook/internal/components';
import { STORY_CHANGED, STORY_RENDER_PHASE_CHANGED } from 'storybook/internal/core-events';
import { addons, types, useStorybookApi } from 'storybook/manager-api';

import { ADDON_ID, EVENTS, PANEL_ID, PARAM_KEY } from './constants.ts';
import { Panel } from './Panel.tsx';
import { update, useStore } from './store.ts';
import type { Result } from './types.ts';

const Title = () => {
  const selected = useStorybookApi().getSelectedPanel() === PANEL_ID;
  const count = useStore().result?.findings.length ?? 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span>Arabic text</span>
      {count > 0 && (
        <Badge compact status={selected ? 'active' : 'neutral'}>
          {count}
        </Badge>
      )}
    </div>
  );
};

addons.register(ADDON_ID, (api) => {
  api.on(STORY_CHANGED, () => update({ result: null, running: true }));
  api.on(STORY_RENDER_PHASE_CHANGED, ({ newPhase }: { newPhase: string }) => {
    if (newPhase === 'errored' || newPhase === 'aborted') update({ running: false });
  });
  api.on(EVENTS.RESULT, (result: Result) => update({ result, running: false }));

  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: Title,
    match: ({ viewMode }) => viewMode === 'story',
    render: ({ active }) => (active ? <Panel /> : null),
    paramKey: PARAM_KEY,
  });
});
