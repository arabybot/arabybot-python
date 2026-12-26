/* The panel inside Freshdesk: Freshworks' server makes every call and puts the send key in. This page never has it. */
(function () {
  'use strict';
  let client = null, open = null;

  // the four calls the panel makes, each a template in config/requests.json
  function template(method, path) {
    if (method === 'GET') { return path === '/templates' ? ['listTemplates', {}] : ['readMessage', { id: path.split('/').pop() }]; }
    return [path === '/messages/text' ? 'sendText' : 'sendTemplate', {}];
  }

  function read(name) {
    return client.data.get(name).then(function (data) { return data[name] || {}; }, function () { return {}; });
  }

  // a person's own number comes before the office number
  function ticket() {
    return Promise.all([read('ticket'), read('requester')]).then(function (all) {
      const person = all[1];
      return { id: String(all[0].display_id || all[0].id || ''), phone: String(person.mobile || person.phone || ''), name: String(person.name || '') };
    });
  }

  window.Desk = {
    name: 'freshdesk',
    locale: 'en',
    ready: function () {
      return app.initialized().then(function (given) {
        client = given;
        return Promise.all([read('loggedInUser'), ticket()]);
      }).then(function (all) {
        const user = all[0], short = String((user.contact || user).language || 'en').slice(0, 2).toLowerCase();
        window.Desk.locale = ['ar', 'fr'].indexOf(short) >= 0 ? short : 'en';
        open = all[1];
        // the same page stays open when the agent goes on to the next ticket
        client.events.on('app.activated', function () {
          ticket().then(function (next) {
            if (next.id === open.id) { return; }
            open = next;
            window.Desk.onTicket(next);
          });
        });
        return { strings: STRINGS[window.Desk.locale], ticket: open };
      });
    },
    call: function (method, path, message) {
      const which = template(method, path), given = { context: which[1] };
      if (message) { given.body = JSON.stringify(message); }
      return client.request.invokeTemplate(which[0], given).then(function (answer) {
        return JSON.parse(answer.response);
      }, function (refused) {
        // ArabyBot's refusals are JSON with a reason; anything else is the way there
        try { return JSON.parse(refused.response); } catch (e) { throw refused; }
      });
    },
    onTicket: function () { /* the panel puts its own here */ },
    fit: function () { /* the sidebar scrolls by itself */ }
  };
})();
