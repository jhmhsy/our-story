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

    // Celebration effects - triggered when milestone date matches today
    function isToday(dateStr, recurring) {
        var target = getNextOccurrence(dateStr, recurring);
        var today = new Date();
        return target.getFullYear() === today.getFullYear() &&
               target.getMonth() === today.getMonth() &&
               target.getDate() === today.getDate();
    }

    function getCelebrationKey(item) {
        return 'ms1-celebrated-' + item.id + '-' + new Date().toDateString();
    }

    function hasCelebratedToday(item) {
        try { return sessionStorage.getItem(getCelebrationKey(item)) === '1'; } catch (e) { return false; }
    }

    function markCelebrated(item) {
        try { sessionStorage.setItem(getCelebrationKey(item), '1'); } catch (e) {}
    }

    function triggerCelebration(item) {
        if (reduce || hasCelebratedToday(item)) return;
        markCelebrated(item);

        var type = item.type || 'custom';
        var colors, shapes, count;

        switch (type) {
            case 'anniversary':
                colors = ['#ff7aa8', '#e5457f', '#fff', '#ffdce8'];
                shapes = ['heart', 'sparkle'];
                count = 30;
                break;
            case 'birthday':
                colors = ['#ffd36b', '#ff9f1c', '#fff', '#fff8e7'];
                shapes = ['balloon', 'confetti'];
                count = 40;
                break;
            default: // custom
                colors = ['#6bd0ff', '#3ab8f5', '#fff', '#e8f5ff'];
                shapes = ['star', 'confetti'];
                count = 25;
        }

        var canvas = document.createElement('canvas');
        canvas.style.position = 'fixed';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '9999';
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        document.body.appendChild(canvas);

        var ctx = canvas.getContext('2d');
        var particles = [];

        function createParticle() {
            var shape = shapes[Math.floor(Math.random() * shapes.length)];
            return {
                x: Math.random() * canvas.width,
                y: canvas.height + 20,
                vx: (Math.random() - 0.5) * 2,
                vy: -2 - Math.random() * 3,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.1,
                size: 12 + Math.random() * 16,
                color: colors[Math.floor(Math.random() * colors.length)],
                shape: shape,
                opacity: 1,
                life: 0
            };
        }

        for (var i = 0; i < count; i++) {
            setTimeout(function () { particles.push(createParticle()); }, i * 50);
        }

        function drawHeart(ctx, x, y, size, color) {
            ctx.save();
            ctx.translate(x, y);
            ctx.beginPath();
            var s = size / 20;
            ctx.scale(s, s);
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(0, -3, -6, -10, -12, -10);
            ctx.bezierCurveTo(-18, -10, -22, -3, -22, 3);
            ctx.bezierCurveTo(-22, 10, -10, 20, 0, 30);
            ctx.bezierCurveTo(10, 20, 22, 10, 22, 3);
            ctx.bezierCurveTo(22, -3, 18, -10, 12, -10);
            ctx.bezierCurveTo(6, -10, 0, -3, 0, 0);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.restore();
        }

        function drawBalloon(ctx, x, y, size, color) {
            ctx.save();
            ctx.translate(x, y);
            var r = size / 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 0.8, r, 0, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(-r * 0.2, -r * 0.3, r * 0.25, r * 0.4, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(0, r);
            ctx.quadraticCurveTo(0, r + 30, (Math.random() - 0.5) * 10, r + 40);
            ctx.strokeStyle = 'rgba(0,0,0,0.3)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();
        }

        function drawStar(ctx, x, y, size, color) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.PI / 4);
            ctx.beginPath();
            for (var i = 0; i < 4; i++) {
                ctx.lineTo(0, -size / 2);
                ctx.translate(0, -size / 2);
                ctx.rotate(Math.PI / 4);
                ctx.lineTo(0, -size / 4);
                ctx.translate(0, -size / 4);
                ctx.rotate(-Math.PI / 4);
            }
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            ctx.restore();
        }

        function drawConfetti(ctx, x, y, size, color) {
            ctx.save();
            ctx.translate(x, y);
            ctx.fillStyle = color;
            ctx.fillRect(-size / 2, -size / 3, size, size * 0.6);
            ctx.restore();
        }

        function animate() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            var alive = 0;

            particles.forEach(function (p) {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.05;
                p.rotation += p.rotationSpeed;
                p.life += 1/60;
                p.opacity = Math.max(0, 1 - p.life / 4);

                if (p.opacity > 0 && p.y < canvas.height + 50) {
                    alive++;
                    ctx.save();
                    ctx.globalAlpha = p.opacity;
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rotation);

                    switch (p.shape) {
                        case 'heart': drawHeart(ctx, 0, 0, p.size, p.color); break;
                        case 'balloon': drawBalloon(ctx, 0, 0, p.size, p.color); break;
                        case 'star': drawStar(ctx, 0, 0, p.size, p.color); break;
                        case 'confetti': drawConfetti(ctx, 0, 0, p.size, p.color); break;
                        case 'sparkle': drawStar(ctx, 0, 0, p.size * 0.6, p.color); break;
                    }
                    ctx.restore();
                }
            });

            if (alive > 0) requestAnimationFrame(animate);
            else canvas.remove();
        }

        requestAnimationFrame(animate);
    }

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

        // Trigger celebration if today is the milestone day
        if (isToday(item.date, item.recurring)) {
            triggerCelebration(item);
        }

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
        window.addEventListener('scroll', onScroll, { passive: true });
        tickClocks();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();