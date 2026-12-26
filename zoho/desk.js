/* The panel inside Zoho Desk: Zoho's server makes every call and puts the send key in place of {{sendkey}}. */
(function () {
  'use strict';
  var API = 'https://app.arabybot.com/api/v1', app = null;

  // Zoho answers with a string that holds the real answer under "response", itself a string or an object
  function body(raw) {
    var value = raw;
    for (var i = 0; i < 6 && value; i++) {
      if (typeof value === 'string') { try { value = JSON.parse(value); } catch (e) { return null; } continue; }
      if (value.success !== undefined && (value.error_code || value.success === true)) { return value; }
      value = value.response || value.message || value.data || null;
    }
    return null;
  }

  window.Desk = {
    name: 'zoho',
    locale: 'en',
    ready: function () {
      return ZOHODESK.extension.onload().then(function (App) {
        app = App;
        var short = String(App.locale || 'en').slice(0, 2);
        window.Desk.locale = ['ar', 'fr'].indexOf(short) >= 0 ? short : 'en';
        // the panel opens without the customer's number rather than not at all
        var none = new Promise(function (resolve) { setTimeout(resolve, 8000, {}); });
        return Promise.race([none, ZOHODESK.get('ticket').catch(function () { return {}; })]);
      }).then(function (answer) {
        var t = answer.ticket || {};
        return { strings: STRINGS[window.Desk.locale], ticket: { id: String(t.number || t.id || ''), phone: String(t.phone || ''), name: String(t.contactName || '') } };
      });
    },
    // Zoho's server never gets an answer to a GET whose path ends in /templates (seen on 25 December 2026; every other
    // path answers), so that one letter is sent encoded: the address is the same. And when its server fails, the promise
    // is never settled, so the panel stops waiting by itself.
    call: function (method, path, message) {
      var late = new Promise(function (resolve, reject) { setTimeout(reject, 25000, null); });
      return Promise.race([late, ZOHODESK.request({
        url: API + path.replace('/templates', '/%74emplates'),
        type: method,
        headers: { 'X-Api-Key': '{{sendkey}}', 'Content-Type': 'application/json' },
        data: {},
        postBody: message || {}
      })]).then(body, function (error) {
        var refused = body(error);
        if (refused) { return refused; }
        throw error;
      });
    },
    fit: function () { /* the right panel scrolls by itself */ }
  };
})();
