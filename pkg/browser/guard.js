/* whatsapp-link-guard, the button. MIT. https://arabybot.com/guides/whatsapp-link-captcha */
(function () {
  'use strict';
  var API = {
    turnstile: { name: 'turnstile', src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=' },
    hcaptcha: { name: 'hcaptcha', src: 'https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off&onload=' }
  };
  var TEXT = {
    ar: { wait: 'لحظة للتأكد أنك لست برنامجًا آليًا…', bad: 'لم يكتمل التحقق. أعد المحاولة.', ready: 'افتح واتساب:' },
    fr: { wait: 'Un instant, nous vérifions que vous n’êtes pas un robot…', bad: 'La vérification a échoué. Réessayez.', ready: 'Ouvrir WhatsApp :' },
    en: { wait: 'One moment, checking that you are not a robot…', bad: 'The check did not go through. Try again.', ready: 'Open WhatsApp:' }
  };
  var loading = {}, count = 0;

  function load(service) {
    return loading[service] || (loading[service] = new Promise(function (ok, no) {
      var call = 'whatsappLinkGuard' + (++count), s = document.createElement('script');
      window[call] = function () { delete window[call]; ok(window[API[service].name]); };
      s.src = API[service].src + call; s.async = true;
      s.onerror = function () { delete loading[service]; no(new Error('script')); };
      document.head.appendChild(s);
    }));
  }

  function start(button) {
    var service = API[button.dataset.service] ? button.dataset.service : 'turnstile';
    var lang = (button.closest('[lang]') || document.documentElement).lang.slice(0, 2), t = TEXT[lang] || TEXT.en;
    var box = document.createElement('div'), place = document.createElement('div'), say = document.createElement('p'), widget;
    box.className = 'whatsapp-guard'; say.setAttribute('role', 'status'); say.textContent = t.wait;
    box.appendChild(place); box.appendChild(say); button.after(box); button.disabled = true;

    function failed() {
      say.textContent = t.bad; button.disabled = false; place.remove();
      button.addEventListener('click', function () { box.remove(); }, { once: true, capture: true });
    }
    function solved(token) {
      fetch(button.dataset.whatsappGuard, {
        method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ token: token, contact: button.dataset.contact })
      }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (link) {
        var a = document.createElement('a'); a.href = link.url; a.className = button.className; a.textContent = button.textContent.trim();
        say.textContent = t.ready + ' '; var n = document.createElement('bdi'); n.dir = 'ltr'; n.textContent = link.number; say.appendChild(n);
        place.remove(); button.replaceWith(a); a.focus();
        a.dispatchEvent(new CustomEvent('whatsapp-guard', { bubbles: true, detail: link }));
        if (button.dataset.open !== 'no') window.location.href = link.url;
      }).catch(failed);
    }
    load(service).then(function (api) {
      var o = { sitekey: button.dataset.sitekey, theme: button.dataset.theme || 'light', callback: solved, 'error-callback': failed, 'expired-callback': failed };
      if (service === 'hcaptcha') o.hl = lang; else o.language = lang || 'auto';
      widget = api.render(place, o);
    }).catch(failed);
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-whatsapp-guard]');
    if (b && !b.disabled) start(b);
  });
})();
