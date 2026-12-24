/* Barqiya: six small helpers. Every page can be read without them. */
(function () {
    'use strict';
    var arabic = /^ar/.test(document.documentElement.lang);

    // 1. The menu on small screens
    var fold = document.querySelector('.fold');
    var menu = document.getElementById('menu');
    if (fold && menu) {
        fold.addEventListener('click', function () {
            fold.setAttribute('aria-expanded', String(menu.classList.toggle('open')));
        });
    }

    // 2. A telegram was paid by the word, so the last box holds the count. Without scripts it holds the reading time.
    var text = document.querySelector('.post-template .text');
    var length = document.querySelector('.head .length');
    if (text && length && !text.querySelector('.gate')) {
        var words = text.textContent.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’_-]*/gu);
        if (words) {
            length.querySelector('dt').textContent = length.querySelector('dt').dataset.words;
            length.querySelector('dd').textContent = words.length.toLocaleString('en');
        }
    }

    // 3. One kind of digits on a page. Ghost writes dates of an Arabic site as ٢٠ and other numbers as 20.
    var date = document.querySelector('time.digits');
    if (arabic && date && /[٠-٩]/.test(date.textContent)) {
        document.querySelectorAll('.digits').forEach(function (place) {
            var walk = document.createTreeWalker(place, NodeFilter.SHOW_TEXT);
            while (walk.nextNode()) {
                walk.currentNode.data = walk.currentNode.data.replace(/(\d),(\d)/g, '$1٬$2').replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; });
            }
        });
    }

    // 4. WhatsApp takes the number in digits alone, whatever way it was written in the settings
    document.querySelectorAll('a[data-number]').forEach(function (link) {
        link.href = link.href.replace(/(wa\.me\/)([^?]*)/, function (all, start, number) {
            return start + decodeURIComponent(number).replace(/\D/g, '').replace(/^00/, '');
        });
    });

    // 5. Copy the address of the post
    document.querySelectorAll('[data-copy]').forEach(function (button) {
        if (!navigator.clipboard) { return; }
        var label = button.textContent;
        button.hidden = false;
        button.addEventListener('click', function () {
            navigator.clipboard.writeText(button.dataset.copy).then(function () {
                button.textContent = button.dataset.done;
                setTimeout(function () { button.textContent = label; }, 2000);
            });
        });
    });

    // 6. Pictures of a gallery row share one height
    document.querySelectorAll('.kg-gallery-image img').forEach(function (picture) {
        var w = picture.getAttribute('width'), h = picture.getAttribute('height');
        if (w && h) { picture.closest('.kg-gallery-image').style.flex = (w / h) + ' 1 0%'; }
    });
}());
