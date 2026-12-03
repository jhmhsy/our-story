/* milestone1.js - Immersive full-section background milestone display.
   Reads from window.SITE_CONTENT.milestones. Uses window.__createFlipClock factory. */
(function () {
    'use strict';

    var section = document.getElementById('milestones');
    if (!section || section.getAttribute('data-ms1-built')) return;
    section.setAttribute('data-ms1-built', '1');

    var cfg = (window.SITE_CONTENT && window.SITE_CONTENT.milestones) || {};
    var items = cfg.items || [];
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var currentIndex = 0;
    var clocks = [];
    var navDots = null;
    var scrollHint = null;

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

    function buildItem(item, index) {
        var wrapper = el('div', 'ms1-item');
        wrapper.style.backgroundImage = 'url("' + item.image + '")';

        var content = el('div', 'ms1-content');

        var badge = el('span', 'ms1-badge ' + (item.type || 'custom'), 
            item.type === 'anniversary' ? 'Anniversary' : 
            item.type === 'birthday' ? 'Birthday' : 'Special');
        content.appendChild(badge);

        var title = el('h2', 'ms1-title', item.title);
        content.appendChild(title);

        var targetDate = getNextOccurrence(item.date, item.recurring);
        var dateStr = targetDate.toLocaleDateString(undefined, { 
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
        });
        var dateEl = el('p', 'ms1-date', dateStr);
        content.appendChild(dateEl);

        if (item.note) {
            var note = el('p', 'ms1-note', item.note);
            content.appendChild(note);
        }

        var clockWrap = el('div', 'ms1-clock-wrap');
        content.appendChild(clockWrap);

        wrapper.appendChild(content);
        section.appendChild(wrapper);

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

        return wrapper;
    }

    function buildNav() {
        navDots = el('nav', 'ms1-nav');
        navDots.setAttribute('aria-label', 'Milestone navigation');
        items.forEach(function (_, i) {
            var dot = el('button', 'ms1-nav__dot');
            dot.setAttribute('aria-label', 'Go to milestone ' + (i + 1));
            dot.addEventListener('click', function () { scrollToItem(i); });
            navDots.appendChild(dot);
        });
        document.body.appendChild(navDots);
        updateNav();
    }

    function buildScrollHint() {
        scrollHint = el('div', 'ms1-scroll-hint');
        scrollHint.innerHTML = '&#8595; Scroll for more';
        section.appendChild(scrollHint);
    }

    function scrollToItem(index) {
        if (index < 0 || index >= items.length) return;
        currentIndex = index;
        var itemEl = section.querySelectorAll('.ms1-item')[index];
        if (itemEl) {
            itemEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }
        updateNav();
    }

    function updateNav() {
        if (!navDots) return;
        var dots = navDots.querySelectorAll('.ms1-nav__dot');
        dots.forEach(function (dot, i) {
            dot.classList.toggle('active', i === currentIndex);
        });
    }

    function onScroll() {
        var scrollY = window.scrollY || window.pageYOffset;
        var windowHeight = window.innerHeight;
        var newIndex = Math.round(scrollY / windowHeight);
        newIndex = Math.max(0, Math.min(newIndex, items.length - 1));
        if (newIndex !== currentIndex) {
            currentIndex = newIndex;
            updateNav();
        }
    }

    function tickClocks() {
        clocks.forEach(function (c) {
            c.clock.tick(c.getTimeFn);
        });
        requestAnimationFrame(tickClocks);
    }

    function init() {
        items.forEach(buildItem);
        buildNav();
        buildScrollHint();
        window.addEventListener('scroll', onScroll, { passive: true });
        tickClocks();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();