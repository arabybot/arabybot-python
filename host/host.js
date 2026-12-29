// A page that does what the CMS does around a plugin, over the kit's own protocol (penpal 4).
import connectToChild from 'penpal/lib/connectToChild';

const light = { '--color--ink': '#1b1f24', '--color--ink-subtle': '#5b636d', '--color--ink-danger': '#b42318', '--color--ink-link': '#1d4ed8', '--color--ink-placeholder': '#737b85', '--color--surface': '#ffffff', '--color--border': '#e3e6ea', '--color--border-control': '#c6cbd1', '--color--border-control-hover': '#9aa1a9', '--color--focus--border': '#1d4ed8', '--color--focus--outline': '#1d4ed833', '--color--disabled-field--surface': '#f3f4f6', '--color--disabled-field--ink': '#5b636d', '--color--primary--surface': '#1f2937', '--color--primary--surface-hover': '#111827', '--color--primary--ink': '#ffffff' };
const dark = { '--color--ink': '#f0f2f5', '--color--ink-subtle': '#a7afb9', '--color--ink-danger': '#ff9b91', '--color--ink-link': '#93b7ff', '--color--ink-placeholder': '#939ba5', '--color--surface': '#1c2026', '--color--border': '#343a42', '--color--border-control': '#4b535d', '--color--border-control-hover': '#6d7682', '--color--focus--border': '#93b7ff', '--color--focus--outline': '#93b7ff44', '--color--disabled-field--surface': '#262b32', '--color--disabled-field--ink': '#a7afb9', '--color--primary--surface': '#e5e7eb', '--color--primary--surface-hover': '#ffffff', '--color--primary--ink': '#111827' };

const log = window.log = [];
const frames = [];

window.host = {
  form: {}, saved: null, fields: [], records: {}, delay: 0,
  async frame(src, box, props, methods = {}) {
    const iframe = document.createElement('iframe');
    iframe.src = src; iframe.style.cssText = 'display:block;width:100%;border:0;height:40px;background:transparent';
    document.querySelector(box).append(iframe);
    const own = { ui: { locale: 'en', dateFormat: 'dd/MM/yyyy', timezone: 'Africa/Cairo', twentyFourHour: true }, colorScheme: 'light', cssDesignTokens: light, rootFontSize: 16, bodyPadding: [0, 0, 0, 0], plugin: { id: 'P', attributes: { parameters: {} } }, site: { id: '1', attributes: { locales: ['en', 'ar'] } }, theme: {}, fields: {}, itemTypes: {}, isSubmitting: false, disabled: false, ...props };
    if (own.colorScheme === 'dark') own.cssDesignTokens = dark;
    if (own.oldHost) { delete own.cssDesignTokens; delete own.colorScheme; delete own.rootFontSize; delete own.oldHost; }
    const settings = () => ({ ...own, formValues: structuredClone(host.form) });
    const connection = connectToChild({
      iframe,
      methods: {
        getSettings: settings, forwardKeyDown() {}, callAdditionalCtxMethod: (id, name, args) => { log.push([name, ...args]); },
        setHeight: height => { iframe.style.height = `${height}px`; },
        async setFieldValue(path, value) {
          log.push(['set', path, value]);
          if (host.delay) await new Promise(done => setTimeout(done, host.delay));
          const keys = path.split('.'); const last = keys.pop();
          keys.reduce((inside, key) => (inside[key] ??= {}), host.form)[last] = value;
          await host.changed();
        },
        setParameters: parameters => { log.push(['parameters', parameters]); own.parameters = parameters; return host.changed(); },
        loadItemTypeFields: async () => host.fields,
        loadFieldsUsingPlugin: async () => host.fields,
        loadItems: async ids => ids.map(id => host.records[id] ?? null),
        alert: text => { log.push(['alert', text]); }, notice() {}, scrollToField: (...where) => { log.push(['scroll', ...where]); },
        ...methods,
      },
    });
    const child = await connection.promise;
    if (props.mode === 'onBoot') await new Promise(done => setTimeout(done, 300));
    const made = { child, own, iframe, change: more => { Object.assign(own, more); return child.onChange(settings()); } };
    frames.push(made);
    return made;
  },
  changed: () => Promise.all(frames.map(one => one.child.onChange({ ...one.own, formValues: structuredClone(host.form) }))),
};
window.ready = true;
