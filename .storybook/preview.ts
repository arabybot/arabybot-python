import type { Preview } from '@storybook/react-vite';

import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';

const preview: Preview = {
  globalTypes: {
    locale: { toolbar: { title: 'Language', icon: 'globe', items: ['en', 'ar'] } },
  },
  initialGlobals: { locale: 'en' },
  parameters: {
    layout: 'padded',
    // The right-to-left frame uses the Arabic texts of the example.
    rtlSideBySide: { rtlGlobals: { locale: 'ar' } },
  },
};

export default preview;
