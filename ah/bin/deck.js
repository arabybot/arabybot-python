// The line to the Stream Deck program: it starts this plugin with a port, and both sides talk JSON over a WebSocket.
// https://docs.elgato.com/streamdeck/sdk/references/websocket/plugin

/** One of our actions where a person has put it: on a key or on a dial. */
class Place {
  #deck;
  #shown = '';
  constructor(deck, context, action, payload = {}) {
    this.#deck = deck;
    this.context = context;
    this.action = action;
    this.dial = payload.controller === 'Encoder';
    this.multi = payload.isInMultiAction === true;
    this.settings = payload.settings ?? {};
  }

  #send(event, payload) { this.#deck.send({ event, context: this.context, ...(payload && { payload }) }); }
  /** An SVG drawing, or nothing to go back to the picture of the action. The same picture is not sent twice. */
  picture(svg) {
    if (svg === this.#shown) return;
    this.#shown = svg;
    this.#send('setImage', svg ? { image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` } : {});
  }

  strip(parts) { this.#send('setFeedback', parts); }
  layout(file) { this.#send('setFeedbackLayout', { layout: file }); }
  done() { this.#send('showOk'); }
  alert() { this.#send('showAlert'); }
  save(settings) { this.settings = settings; this.#send('setSettings', settings); }
  tell(message) { this.#deck.send({ event: 'sendToPropertyInspector', action: this.action, context: this.context, payload: message }); }
}

/**
 * actions: { 'com.example.plugin.action': handler }. A handler may have: show, hide, change, press, turn, tap, ask; each gets the place.
 * show: it came on screen. change: its settings changed. press: key or dial pressed. turn: dial turned. tap: touch strip. ask: a message from the settings pane.
 */
export class Deck {
  #socket;
  #wait = [];
  #here;
  constructor(actions, argv = process.argv.slice(2)) {
    this.actions = actions;
    this.places = new Map();
    this.memory = {};
    /** The memory has come from the program, or did not come within three seconds. */
    this.loaded = new Promise(go => { this.#here = go; setTimeout(go, 3000); });
    const given = {};
    for (let i = 0; i + 1 < argv.length; i += 2) given[argv[i].replace(/^-+/, '')] = argv[i + 1];
    if (!given.port || !given.pluginUUID || !given.registerEvent) throw new Error('Start this from the Stream Deck program.');
    this.id = given.pluginUUID;
    this.#socket = new WebSocket(`ws://127.0.0.1:${given.port}`);
    this.#socket.onopen = () => {
      this.#socket.send(JSON.stringify({ event: given.registerEvent, uuid: this.id }));
      this.send({ event: 'getGlobalSettings', context: this.id });
      for (const line of this.#wait.splice(0)) this.#socket.send(line);
    };
    this.#socket.onmessage = message => this.#hear(message.data);
    this.#socket.onclose = () => process.exit(0);
    process.on('uncaughtException', wrong => this.log(wrong));
    process.on('unhandledRejection', wrong => this.log(wrong));
  }

  send(command) {
    const line = JSON.stringify(command);
    if (this.#socket.readyState === WebSocket.OPEN) this.#socket.send(line); else this.#wait.push(line);
  }

  log(what) { this.send({ event: 'logMessage', payload: { message: String(what?.stack ?? what).slice(0, 1500) } }); }
  open(url) { this.send({ event: 'openUrl', payload: { url } }); }
  /** Kept by the Stream Deck program for the whole plugin. */
  keep(memory) { this.memory = memory; this.send({ event: 'setGlobalSettings', context: this.id, payload: memory }); }
  /** Every place of one action that is on screen now. */
  all(action) { return [...this.places.values()].filter(place => place.action === action); }

  async #hear(text) {
    let message;
    try { message = JSON.parse(text); } catch { return; }
    const { event, action, context, payload } = message;
    if (event === 'didReceiveGlobalSettings') { this.memory = payload?.settings ?? {}; this.#here(); this.onmemory?.(); return; }
    if (event === 'systemDidWakeUp') { this.onwake?.(); return; }
    const handler = this.actions[action];
    if (!handler || !context) return;
    if (event === 'willAppear') this.places.set(context, new Place(this, context, action, payload));
    const place = this.places.get(context) ?? new Place(this, context, action, payload);
    if (payload?.settings) place.settings = payload.settings;
    const [name, more] = {
      willAppear: ['show'], willDisappear: ['hide'], didReceiveSettings: ['change'], keyDown: ['press'], dialDown: ['press'],
      dialRotate: ['turn', payload?.ticks], touchTap: ['tap', payload?.hold === true], sendToPlugin: ['ask', payload],
    }[event] ?? [];
    if (event === 'willDisappear') this.places.delete(context);
    if (!name || !handler[name]) return;
    try {
      await handler[name](place, more);
    } catch (wrong) {
      this.log(wrong);
      place.alert();
    }
  }
}
