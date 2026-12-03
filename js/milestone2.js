/* milestone2.js - Card grid milestone display.
   Reads from window.SITE_CONTENT.milestones. Uses window.__createFlipClock factory. */
(function () {
    'use strict';

    var section = document.getElementById('milestones');
    if (!section || section.getAttribute('data-ms2-built')) return;
    section.setAttribute('data-ms2-built', '1');

    var cfg = (window.SITE_CONTENT && window.SITE_CONTENT.milestones) || {};
    var items = cfg.items || [];
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var clocks = [];

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }

    function getTimeUntil(targetDate) {
        var now = new Date();
        var diff = targetDate - now;
        if (diff < 0) diff = 0;
        return {
            days: Math.floor(diff / 86400000),
            hours: Math.floor((diff % 86400000) / 3600000),
            minutes: Math.floor((diff % 3600000) / 60000),
            seconds: Math.floor((diff % 60000) / 1000)
        };
    }

    function getNextOccurrence(dateStr, recurring) {
        var base = new Date(dateStr + 'T00:00:00');
        if (!recurring) return base;
        var now = new Date();
        var next = new Date(base);
        next.setFullYear(now.getFullYear());
        if (next < now) {
            next.setFullYear(now.getFullYear() + 1);
        }
        return next;
    }

    function buildHeader() {
        var header = el('div', 'ms2-header');
        var h2 = el('h2', null, cfg.title || 'Our Milestones');
        var p = el('p', null, cfg.subtitle || 'Counting down to our special moments');
        header.appendChild(h2);
        header.appendChild(p);
        section.appendChild(header);
    }

    function buildGrid() {
        var grid = el('div', 'ms2-grid');
        items.forEach(function (item) {
            var targetDate = getNextOccurrence(item.date, item.recurring);
            var dateStr = targetDate.toLocaleDateString(undefined, { 
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
            });

            var card = el('article', 'ms2-card');

            var imageWrap = el('div', 'ms2-card__image');
            var img = document.createElement('img');
            img.src = item.image;
            img.alt = item.title;
            img.loading = 'lazy';
            imageWrap.appendChild(img);
            card.appendChild(imageWrap);

            var badge = el('span', 'ms2-card__badge ' + (item.type || 'custom'),
                item.type === 'anniversary' ? 'Anniversary' : 
                item.type === 'birthday' ? 'Birthday' : 'Special');
            imageWrap.appendChild(badge);

            var content = el('div', 'ms2-card__content');
            var title = el('h3', 'ms2-card__title', item.title);
            content.appendChild(title);

            var dateEl = el('p', 'ms2-card__date', dateStr);
            content.appendChild(dateEl);

            if (item.note) {
                var note = el('p', 'ms2-card__note', item.note);
                content.appendChild(note);
            }

            var clockWrap = el('div', 'ms2-card__clock');
            content.appendChild(clockWrap);
            card.appendChild(content);

            grid.appendChild(card);

            // Create flip clock using factory
            var units = [
                { key: 'days', label: 'Days' },
                { key: 'hours', label: 'Hours' },
                { key: 'minutes', label: 'Minutes' },
                { key: 'seconds', label: 'Seconds' }
            ];

            if (window.__createFlipClock) {
                var clock = window.__createFlipClock(clockWrap, units, { flipMs: 600 });
                clocks.push({
                    clock: clock,
                    targetDate: targetDate,
                    getTimeFn: function () { return getTimeUntil(targetDate); }
                });
            }
        });
        section.appendChild(grid);
    }

    function tickClocks() {
        clocks.forEach(function (c) {
            c.clock.tick(c.getTimeFn);
        });
        requestAnimationFrame(tickClocks);
    }

    function init() {
        buildHeader();
        buildGrid();
        tickClocks();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();