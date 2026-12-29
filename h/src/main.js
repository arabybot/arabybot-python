import { connect } from 'datocms-plugin-sdk';
import { drawPanel } from './panel.js';
import { wordsFor } from './words.js';
import '../style.css';

connect({
  itemFormSidebarPanels: (itemType, ctx) => [{ id: 'damagedText', label: wordsFor(ctx).panel, startOpen: true, initialHeight: 60 }],
  renderItemFormSidebarPanel: (id, ctx) => drawPanel(ctx),
});
