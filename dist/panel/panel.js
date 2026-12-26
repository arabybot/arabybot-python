'use strict';
/* global webviewApi */
(() => {
  const at = id => document.getElementById(id);
  let last = 0;
  let timer = 0;

  // Notes come from anywhere, so their words only ever go in as text.
  const write = (tag, className, pieces) => {
    const element = document.createElement(tag);
    element.className = className;
    element.dir = 'auto';
    for (const piece of pieces) {
      if (piece.hit) element.appendChild(document.createElement('mark')).textContent = piece.text;
      else element.append(piece.text);
    }
    return element;
  };

  const row = note => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.id = note.id;
    button.append(write('span', 'title', note.title));
    if (note.line.length) button.append(write('span', 'line', note.line));
    const where = document.createElement('span');
    where.className = 'where';
    where.append(write('bdi', '', [{ text: note.folder }]));
    if (note.way) where.append(write('span', 'way', [{ text: note.way }]));
    button.append(where);
    const item = document.createElement('li');
    item.append(button);
    return item;
  };

  async function search() {
    const typed = at('typed').value;
    const mine = ++last;
    const answer = await webviewApi.postMessage({ type: 'search', typed });
    if (mine !== last) return; // something newer was typed meanwhile
    at('status').textContent = answer.status || at('arabic-search').dataset.hint;
    at('found').replaceChildren(...answer.notes.map(row));
  }

  async function open(button) {
    const answer = await webviewApi.postMessage({ type: 'open', id: button.dataset.id });
    if (answer && answer.status) at('status').textContent = answer.status;
  }

  document.addEventListener('input', event => {
    if (event.target.id !== 'typed') return;
    clearTimeout(timer);
    timer = setTimeout(search, 200);
  });

  document.addEventListener('click', event => {
    if (event.target.closest('#close')) webviewApi.postMessage({ type: 'close' });
    const button = event.target.closest('#found button');
    if (button) open(button);
  });

  document.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const buttons = [...document.querySelectorAll('#found button')];
    const here = buttons.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' && here < buttons.length - 1) {
      buttons[here + 1].focus();
      event.preventDefault();
    } else if (event.key === 'ArrowUp' && here >= 0) {
      (buttons[here - 1] || at('typed')).focus();
      event.preventDefault();
    } else if (event.key === 'Enter' && event.target.id === 'typed' && buttons.length) {
      open(buttons[0]);
      event.preventDefault();
    } else if (event.key === 'Escape' && !(event.target.id === 'typed' && event.target.value)) {
      webviewApi.postMessage({ type: 'close' });
    }
  });

  const begin = () => {
    window.focus();
    at('typed').focus();
    at('typed').select();
    if (at('typed').value) search(); // the notes may have changed while the panel was closed
    else webviewApi.postMessage({ type: 'search', typed: '' }); // reads the notes while the first word is being typed
  };

  webviewApi.onMessage(event => {
    const message = event.message || event;
    if (message.type === 'status' && at('typed').value) at('status').textContent = message.text;
    if (message.type === 'focus') begin();
    // Not while somebody is walking through the list
    if (message.type === 'changed' && at('typed').value && !at('found').contains(document.activeElement)) search();
  });

  webviewApi.postMessage({ type: 'ready' }).then(answer => { if (answer && answer.focus) begin(); });
})();
