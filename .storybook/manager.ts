import { addons } from 'storybook/manager-api';
import { themes } from 'storybook/theming';

// ?theme=dark opens the example Storybook in the dark theme.
const dark = new URLSearchParams(location.search).get('theme') === 'dark';
addons.setConfig({ theme: dark ? themes.dark : themes.light });
