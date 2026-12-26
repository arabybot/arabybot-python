/* The panel inside Zendesk Support: Zendesk's server makes every call and puts the send key in place of the setting. */
(function () {
  'use strict';
  var API = 'https://app.arabybot.com/api/v1', client = ZAFClient.init();

  window.Desk = {
    name: 'zendesk',
    locale: 'en',
    ready: function () {
      client.on('app.activated', function () { window.Desk.fit(); });
      return client.get(['currentUser.locale', 'ticket.id', 'ticket.requester']).then(function (d) {
        var person = d['ticket.requester'] || {}, short = String(d['currentUser.locale'] || 'en').slice(0, 2).toLowerCase();
        var phone = (person.identities || []).filter(function (i) { return i.type === 'phone_number' || i.type === 'phone'; })[0];
        window.Desk.locale = ['ar', 'fr'].indexOf(short) >= 0 ? short : 'en';
        return { strings: STRINGS[window.Desk.locale], ticket: { id: String(d['ticket.id'] || ''), phone: phone ? String(phone.value) : '', name: String(person.name || '') } };
      });
    },
    call: function (method, path, message) {
      var request = {
        url: API + path,
        type: method,
        headers: { 'X-Api-Key': '{{setting.send_key}}' },
        accepts: 'application/json',
        secure: true
      };
      if (message) { request.contentType = 'application/json'; request.data = JSON.stringify(message); }
      return client.request(request).then(function (answer) {
        return typeof answer === 'string' ? JSON.parse(answer) : answer;
      }, function (refused) {
        if (refused && refused.responseJSON) { return refused.responseJSON; }
        try { return JSON.parse(refused.responseText); } catch (e) { throw refused; }
      });
    },
    fit: function () {
      requestAnimationFrame(function () {
        client.invoke('resize', { width: '100%', height: Math.min(document.getElementById('app').offsetHeight + 4, 640) + 'px' });
      });
    }
  };
})();
