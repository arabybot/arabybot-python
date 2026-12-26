import type { Preview } from '@storybook/react-vite';

import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';

const preview: Preview = {
  parameters: { layout: 'padded', controls: { expanded: false } },
};

export default preview;
