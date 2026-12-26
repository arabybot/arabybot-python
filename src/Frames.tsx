import React, { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { useGlobals, useParameter, useStorybookApi, useStorybookState } from 'storybook/manager-api';
import { styled } from 'storybook/theming/emotion';

import { ADDON_ID, PARAM_KEY } from './constants.ts';
import { useStore } from './store.ts';
import type { Direction, RtlSideBySideParameters } from './types.ts';

const LABELS: Record<Direction, string> = { ltr: 'Left to right', rtl: 'Right to left' };
const NONE: RtlSideBySideParameters = {};

const Split = styled.div({
  containerType: 'size',
  width: '100%',
  height: '100%',
});

const Sides = styled.div(({ theme }) => ({
  display: 'grid',
  width: '100%',
  height: '100%',
  gridTemplateColumns: '100%',
  gridTemplateRows: '100%',
  '&[data-both="true"]': {
    gap: 1,
    background: theme.appBorderColor,
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    '@container (max-width: 560px)': { gridTemplateColumns: '100%', gridTemplateRows: 'minmax(0, 1fr) minmax(0, 1fr)' },
  },
}));

const Side = styled.section(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  minWidth: 0,
  minHeight: 0,
  background: theme.background.app,
}));

const Label = styled.div(({ theme }) => ({
  flex: 'none',
  padding: '5px 12px',
  borderBottom: `1px solid ${theme.appBorderColor}`,
  background: theme.background.content,
  color: theme.textMutedColor,
  fontSize: theme.typography.size.s1,
  fontWeight: theme.typography.weight.bold,
  lineHeight: '16px',
}));

/** The same grid as the one Storybook puts around its frame. */
const Stage = styled.div({
  display: 'grid',
  flex: 1,
  gridTemplateColumns: '100%',
  gridTemplateRows: '100%',
  position: 'relative',
  minHeight: 0,
  overflow: 'auto',
});

const Frame = styled.iframe(({ theme }) => ({
  display: 'block',
  border: 0,
  background: theme.background.preview,
  transformOrigin: 'top left',
}));

interface FrameSize {
  width: number;
  height: number;
  scale: number;
  /** The viewport tool leaves room around the frame. */
  top: number;
  left: number;
}

/** The size, the place and the zoom of Storybook's own frame, so that the viewport tool counts for both. */
function useFrameSize(active: boolean): FrameSize | null {
  const [size, setSize] = useState<FrameSize | null>(null);
  useEffect(() => {
    const frame = active ? document.getElementById('storybook-preview-iframe') : null;
    if (!frame) return undefined;
    const read = (): void => {
      const { offsetWidth: width, offsetHeight: height } = frame;
      const stage = frame.closest('[data-stage]');
      if (!width || !stage) return;
      const [inner, outer] = [frame.getBoundingClientRect(), stage.getBoundingClientRect()];
      setSize({
        width,
        height,
        scale: inner.width / width,
        top: Math.max(0, inner.top - outer.top + stage.scrollTop),
        left: Math.max(0, inner.left - outer.left + stage.scrollLeft),
      });
    };
    const observer = new ResizeObserver(read);
    observer.observe(frame);
    read();
    return () => observer.disconnect();
  }, [active]);
  return size;
}

const inUrl = (globals: Record<string, string | number | boolean>): string =>
  Object.entries(globals)
    .map(([name, value]) => `${name}:${typeof value === 'boolean' ? `!${value}` : value}`)
    .join(';');

export const Frames = ({ children }: PropsWithChildren) => {
  const api = useStorybookApi();
  const { storyId, viewMode, refId } = useStorybookState();
  const [globals] = useGlobals();
  const parameters = useParameter<RtlSideBySideParameters>(PARAM_KEY, NONE);
  const { both } = useStore();
  const shown = both && viewMode === 'story' && !refId && !!storyId && !parameters.disable;
  const size = useFrameSize(shown);

  const first: Direction = globals.direction === 'rtl' ? 'rtl' : 'ltr';
  const second: Direction = first === 'rtl' ? 'ltr' : 'rtl';
  const { previewHref } = shown
    ? api.getStoryHrefs(storyId, {
        queryParams: { globals: inUrl({ ...(second === 'rtl' ? parameters.rtlGlobals : {}), direction: second }) },
      })
    : { previewHref: '' };

  // Storybook's frame keeps its place in this tree whether one direction is shown or both. Moving it would load it again.
  return (
    <Split>
      <Sides data-both={shown}>
        <Side aria-label={shown ? LABELS[first] : undefined}>
          {shown && <Label>{LABELS[first]}</Label>}
          <Stage data-stage>{children}</Stage>
        </Side>
        {shown && (
          <Side aria-label={LABELS[second]}>
            <Label>{LABELS[second]}</Label>
            <Stage>
              <SecondFrame src={previewHref} title={`${LABELS[second]} preview`} size={size} />
            </Stage>
          </Side>
        )}
      </Sides>
    </Split>
  );
};

const SecondFrame = ({ src, title, size }: { src: string; title: string; size: FrameSize | null }) => {
  const ref = useRef<HTMLIFrameElement>(null);
  const [first] = useState(src);
  const current = useRef(src);
  useEffect(() => {
    if (current.current === src) return;
    current.current = src;
    // A new value of the src attribute would add a step to the Back button.
    ref.current?.contentWindow?.location.replace(new URL(src, document.baseURI).href);
  }, [src]);
  return (
    <Frame
      ref={ref}
      src={first}
      title={title}
      data-addon={ADDON_ID}
      // Storybook's own mark for a preview that it shows without listening to it.
      data-is-storybook-thumbnail=""
      style={
        size
          ? { width: size.width, height: size.height, marginTop: size.top, marginLeft: size.left, transform: size.scale === 1 ? undefined : `scale(${size.scale})` }
          : { width: '100%', height: '100%' }
      }
    />
  );
};
