/* cursor.js - heart-shaped cursor that follows the mouse, grows over clickable things,
   squashes on press, and fires a heart burst + ring on every click/tap.
   Cursor itself is mouse/pen only; the burst also plays on touch taps. */
(function () {
    'use strict';
    if (window.__heartCursorBuilt) return;
    window.__heartCursorBuilt = true;

    var COLORS = ['#ff7aa8', '#e5457f', '#ff9ec0', '#f06292', '#ffd6e6', '#ec407a'];
    var CLICKABLE = 'a, button, input, select, textarea, label, summary, [role="button"], .pb-card, .mu-card, .pn-card, .jar-btn, .lv-env__btn';
    var BURST_COUNT = 10;

    var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function reduced() { return !!(reduceMq && reduceMq.matches); }

    function el(tag, cls) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        return n;
    }
    function rand(a, b) { return a + Math.random() * (b - a); }

    function init() {
        var root = document.documentElement;

        var cursor = el('div', 'hc');
        cursor.setAttribute('aria-hidden', 'true');
        var heart = el('div', 'hc__heart');
        heart.innerHTML =
            '<svg viewBox="0 0 24 24" focusable="false">' +
            '<defs><linearGradient id="hc-grad" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0" stop-color="#ff7aa8"/><stop offset="1" stop-color="#e5457f"/>' +
            '</linearGradient></defs>' +
            '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" ' +
            'fill="url(#hc-grad)" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>' +
            '</svg>';
        cursor.appendChild(heart);

        var fx = el('div', 'hc-fx');
        fx.setAttribute('aria-hidden', 'true');

        document.body.appendChild(cursor);
        document.body.appendChild(fx);

        var pulseTimer = 0;

        function place(x, y) {
            cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
        }

        function onMove(e) {
            if (e.pointerType === 'touch') return;
            if (!root.classList.contains('has-heart-cursor')) root.classList.add('has-heart-cursor');
            place(e.clientX, e.clientY);
            cursor.classList.add('is-visible');
            var t = e.target;
            cursor.classList.toggle('is-link', !!(t && t.closest && t.closest(CLICKABLE)));
        }

        function burst(x, y) {
            if (reduced() || !fx.animate) return;

            var ring = el('div', 'hc-ring');
            ring.style.left = x + 'px';
            ring.style.top = y + 'px';
            fx.appendChild(ring);
            var ra = ring.animate(
                [
                    { transform: 'scale(0.2)', opacity: 0.9 },
                    { transform: 'scale(1.6)', opacity: 0 }
                ],
                { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'forwards' }
            );
            ra.onfinish = function () { ring.remove(); };

            for (var i = 0; i < BURST_COUNT; i++) {
                var bit = el('span', 'hc-bit');
                bit.textContent = '\u2665';
                bit.style.left = x + 'px';
                bit.style.top = y + 'px';
                bit.style.color = COLORS[Math.floor(Math.random() * COLORS.length)];
                bit.style.fontSize = rand(10, 20).toFixed(0) + 'px';
                fx.appendChild(bit);

                var ang = (i / BURST_COUNT) * Math.PI * 2 + rand(-0.3, 0.3);
                var dist = rand(34, 78);
                var dx = Math.cos(ang) * dist;
                var dy = Math.sin(ang) * dist - 10;   // slight upward drift
                var rot = rand(-50, 50);
                var anim = bit.animate(
                    [
                        { transform: 'translate(-50%, -50%) scale(0.3) rotate(0deg)', opacity: 1 },
                        { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px)) scale(1) rotate(' + rot.toFixed(0) + 'deg)', opacity: 1, offset: 0.65 },
                        { transform: 'translate(calc(-50% + ' + (dx * 1.15).toFixed(1) + 'px), calc(-50% + ' + (dy * 1.15 + 14).toFixed(1) + 'px)) scale(0.6) rotate(' + (rot * 1.4).toFixed(0) + 'deg)', opacity: 0 }
                    ],
                    { duration: rand(550, 850), easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' }
                );
                (function (node) { anim.onfinish = function () { node.remove(); }; })(bit);
            }
        }

        function onDown(e) {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (e.pointerType !== 'touch') {
                cursor.classList.remove('is-pulse');
                cursor.classList.add('is-down');
            }
            burst(e.clientX, e.clientY);
        }

        function onUp(e) {
            if (e.pointerType === 'touch') return;
            cursor.classList.remove('is-down');
            if (reduced()) return;
            cursor.classList.remove('is-pulse');
            void cursor.offsetWidth;                  // restart the animation
            cursor.classList.add('is-pulse');
            clearTimeout(pulseTimer);
            pulseTimer = setTimeout(function () { cursor.classList.remove('is-pulse'); }, 480);
        }

        // Capture phase, so pages that stopPropagation (carousels, modals) never swallow them
        document.addEventListener('pointermove', onMove, true);
        document.addEventListener('pointerdown', onDown, true);
        document.addEventListener('pointerup', onUp, true);
        document.addEventListener('pointercancel', function () { cursor.classList.remove('is-down'); }, true);

        root.addEventListener('mouseleave', function () { cursor.classList.remove('is-visible'); });
        root.addEventListener('mouseenter', function () { cursor.classList.add('is-visible'); });
        window.addEventListener('blur', function () { cursor.classList.remove('is-visible'); });
    }

    if (document.body) init();
    else document.addEventListener('DOMContentLoaded', init);
})();