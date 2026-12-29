/** An element with its properties and children. */
export function make(tag, { attributes = {}, ...properties } = {}, ...children) {
  const element = Object.assign(document.createElement(tag), properties);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** The colours of the project, which the host sends with each change. Older hosts send none: style.css has its own. */
export function dress(ctx) {
  for (const [name, value] of Object.entries(ctx.cssDesignTokens ?? {})) document.documentElement.style.setProperty(name, value);
  document.body.style.padding = (ctx.bodyPadding ?? [0, 0, 0, 0]).map(side => `${side}px`).join(' ');
  document.documentElement.lang = ctx.ui.locale;
}

/** The value at a path of the form, "chat.en" or "blocks.0.chat". */
export const at = (values, path) => path.split('.').reduce((inside, key) => inside?.[key], values);
