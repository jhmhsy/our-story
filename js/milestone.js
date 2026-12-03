/* milestone.js - Full-section milestone display (#milestones).
   Reads window.SITE_CONTENT.milestones.items:
   [{ id, type, title, date: 'YYYY-MM-DD', recurring, note, image }]
   Each type has its own colours, badge and confetti shapes (MILESTONE_TYPES below).
   If today is the milestone's date (month/day when recurring), a light confetti rain falls over
   the whole site once per session. Needs window.__createFlipClock (anniversary.js) for the clock. */
(function () {
    'use strict';

    var section = document.getElementById('milestones');
    if (!section || section.getAttribute('data-ms1-built')) return;
    section.setAttribute('data-ms1-built', '1');

    var cfg = (window.SITE_CONTENT && window.SITE_CONTENT.milestones) || {};
    var items = (cfg.items || []).filter(function (i) { return i && i.date; });
    if (!items.length) return;                       // unfinished section stays empty

    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var IMG_DIR = 'images/';

    /* ============================================================
       TYPES
       a / b  : badge + fallback background gradient (dark enough for the ink colour)
       ink    : badge text colour
       colors : confetti colours (saturated, so they show on light and dark sections)
       shapes : confetti shapes (see SHAPES)
       count  : most confetti pieces alive at once (kept low so text stays readable)
       ============================================================ */
    var MILESTONE_TYPES = {
        anniversary: {
            emoji: '💍', label: 'Anniversary', a: '#e5457f', b: '#b3174f', ink: '#ffffff',
            colors: ['#ff7aa8', '#e5457f', '#f06292', '#ffb3c9'], shapes: ['heart', 'sparkle', 'ring', 'heart'], count: 28
        },
        birthday: {
            emoji: '🎂', label: 'Birthday', a: '#ffd36b', b: '#ff9f1c', ink: '#2b1a00',
            colors: ['#ffb300', '#ff7043', '#ec407a', '#42a5f5', '#66bb6a'], shapes: ['balloon', 'confetti', 'star', 'confetti'], count: 36
        },
        beach: {
            emoji: '🏖️', label: 'Beach trip', a: '#00838f', b: '#005f6b', ink: '#ffffff',
            colors: ['#00bcd4', '#4fc3f7', '#ffca28', '#ff8a65'], shapes: ['wave', 'shell', 'sun', 'dot'], count: 32
        },
        safari: {
            emoji: '🦁', label: 'Safari adventure', a: '#8d6e63', b: '#5d4037', ink: '#ffffff',
            colors: ['#a1887f', '#ffb74d', '#8d6e63', '#7cb342'], shapes: ['paw', 'leaf', 'sun', 'confetti'], count: 30
        },
        coffee: {
            emoji: '☕', label: 'Coffee date', a: '#6d4c41', b: '#4e342e', ink: '#ffffff',
            colors: ['#8d6e63', '#d7a86e', '#ec407a', '#ffcc80'], shapes: ['heart', 'dot', 'bean', 'sparkle'], count: 24
        },
        international: {
            emoji: '✈️', label: 'International trip', a: '#3949ab', b: '#283593', ink: '#ffffff',
            colors: ['#5c6bc0', '#42a5f5', '#ffd54f', '#ef5350'], shapes: ['plane', 'ring', 'star', 'confetti'], count: 32
        },
        hiking: {
            emoji: '🥾', label: 'Hiking trip', a: '#2e7d32', b: '#1b5e20', ink: '#ffffff',
            colors: ['#4caf50', '#8bc34a', '#ffca28', '#8d6e63'], shapes: ['leaf', 'triangle', 'sun', 'confetti'], count: 28
        },
        concert: {
            emoji: '🎵', label: 'Concert / festival', a: '#8e24aa', b: '#6a1b9a', ink: '#ffffff',
            colors: ['#ab47bc', '#ec407a', '#ffd54f', '#29b6f6'], shapes: ['note', 'star', 'heart', 'confetti'], count: 32
        },
        movie: {
            emoji: '🎬', label: 'Movie night', a: '#ffd600', b: '#ffa000', ink: '#1a1a1a',
            colors: ['#ffc107', '#ff7043', '#ef5350', '#90a4ae'], shapes: ['star', 'confetti', 'sparkle', 'dot'], count: 26
        },
        picnic: {
            emoji: '🧺', label: 'Picnic date', a: '#558b2f', b: '#33691e', ink: '#ffffff',
            colors: ['#8bc34a', '#ec407a', '#ffca28', '#ef5350'], shapes: ['heart', 'leaf', 'flower', 'confetti'], count: 28
        },
        custom: {
            emoji: '✨', label: 'Special moment', a: '#1e88e5', b: '#1565c0', ink: '#ffffff',
            colors: ['#42a5f5', '#ab47bc', '#ffd54f', '#ec407a'], shapes: ['star', 'confetti', 'sparkle'], count: 22
        }
    };

    function getTypeConfig(type) {
        return MILESTONE_TYPES[type] || MILESTONE_TYPES.custom;
    }

    /* ============================================================
       HELPERS
       ============================================================ */
    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }
    function rand(a, b) { return a + Math.random() * (b - a); }
    function rgba(hex, a) {
        var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
        if (!m) return 'rgba(255,255,255,' + a + ')';
        return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')';
    }
    function parseDate(str) {
        var d = new Date(String(str).slice(0, 10) + 'T00:00:00');
        return isNaN(d.getTime()) ? null : d;
    }
    /* Recurring milestones repeat every year on the same month/day */
    function getNextOccurrence(d, recurring) {
        if (!recurring) return d;
        return new Date(new Date().getFullYear(), d.getMonth(), d.getDate());
    }
    function isToday(item) {
        var d = parseDate(item.date);
        if (!d) return false;
        var t = getNextOccurrence(d, !!item.recurring), n = new Date();
        return t.getFullYear() === n.getFullYear() && t.getMonth() === n.getMonth() && t.getDate() === n.getDate();
    }
    function resolveImage(src) {
        if (!src) return '';
        src = String(src);
        if (/^(data:|https?:|\/)/.test(src) || src.indexOf('/') !== -1) return src;
        return IMG_DIR + src;
    }

    /* ============================================================
       CONFETTI SHAPES - each is drawn centred on (0,0), s = size, colour already set
       ============================================================ */
    var SHAPES = {
        heart: function (c, s) {
            c.beginPath();
            c.moveTo(0, s * 0.38);
            c.bezierCurveTo(-s * 0.75, -s * 0.05, -s * 0.4, -s * 0.6, 0, -s * 0.2);
            c.bezierCurveTo(s * 0.4, -s * 0.6, s * 0.75, -s * 0.05, 0, s * 0.38);
            c.fill();
        },
        star: function (c, s) {
            c.beginPath();
            for (var i = 0; i < 10; i++) {
                var r = i % 2 ? s * 0.2 : s * 0.5, a = -Math.PI / 2 + i * Math.PI / 5;
                c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
            }
            c.closePath();
            c.fill();
        },
        sparkle: function (c, s) {
            c.beginPath();
            for (var i = 0; i < 8; i++) {
                var r = i % 2 ? s * 0.12 : s * 0.5, a = -Math.PI / 2 + i * Math.PI / 4;
                c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
            }
            c.closePath();
            c.fill();
        },
        confetti: function (c, s) { c.fillRect(-s * 0.5, -s * 0.25, s, s * 0.5); },
        dot: function (c, s) { c.beginPath(); c.arc(0, 0, s * 0.3, 0, Math.PI * 2); c.fill(); },
        bean: function (c, s) { c.beginPath(); c.ellipse(0, 0, s * 0.3, s * 0.18, 0.6, 0, Math.PI * 2); c.fill(); },
        triangle: function (c, s) {
            c.beginPath(); c.moveTo(0, -s * 0.4); c.lineTo(s * 0.4, s * 0.3); c.lineTo(-s * 0.4, s * 0.3); c.closePath(); c.fill();
        },
        balloon: function (c, s) {
            c.beginPath(); c.ellipse(0, -s * 0.1, s * 0.3, s * 0.38, 0, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.moveTo(0, s * 0.28); c.lineTo(-s * 0.06, s * 0.36); c.lineTo(s * 0.06, s * 0.36); c.closePath(); c.fill();
            c.lineWidth = s * 0.03;
            c.beginPath(); c.moveTo(0, s * 0.36); c.quadraticCurveTo(s * 0.08, s * 0.43, 0, s * 0.5); c.stroke();
        },
        ring: function (c, s) {
            c.lineWidth = s * 0.14;
            c.beginPath(); c.arc(0, s * 0.08, s * 0.28, 0, Math.PI * 2); c.stroke();
            c.beginPath(); c.moveTo(0, -s * 0.36); c.lineTo(-s * 0.1, -s * 0.2); c.lineTo(s * 0.1, -s * 0.2); c.closePath(); c.fill();
        },
        wave: function (c, s) {
            c.lineWidth = s * 0.12;
            c.beginPath(); c.moveTo(-s * 0.45, 0);
            c.bezierCurveTo(-s * 0.25, -s * 0.35, -s * 0.05, -s * 0.35, 0, 0);
            c.bezierCurveTo(s * 0.05, s * 0.35, s * 0.25, s * 0.35, s * 0.45, 0);
            c.stroke();
        },
        shell: function (c, s) {
            c.beginPath(); c.arc(0, s * 0.3, s * 0.5, Math.PI * 1.15, Math.PI * 1.85); c.closePath(); c.fill();
        },
        sun: function (c, s) {
            c.beginPath(); c.arc(0, 0, s * 0.2, 0, Math.PI * 2); c.fill();
            c.lineWidth = s * 0.07;
            for (var i = 0; i < 8; i++) {
                var a = i * Math.PI / 4;
                c.beginPath();
                c.moveTo(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3);
                c.lineTo(Math.cos(a) * s * 0.46, Math.sin(a) * s * 0.46);
                c.stroke();
            }
        },
        paw: function (c, s) {
            c.beginPath(); c.ellipse(0, s * 0.12, s * 0.22, s * 0.18, 0, 0, Math.PI * 2); c.fill();
            [[-0.26, -0.1], [-0.09, -0.28], [0.09, -0.28], [0.26, -0.1]].forEach(function (p) {
                c.beginPath(); c.arc(p[0] * s, p[1] * s, s * 0.09, 0, Math.PI * 2); c.fill();
            });
        },
        leaf: function (c, s) {
            c.beginPath(); c.moveTo(-s * 0.5, 0);
            c.quadraticCurveTo(0, -s * 0.55, s * 0.5, 0);
            c.quadraticCurveTo(0, s * 0.55, -s * 0.5, 0);
            c.fill();
        },
        note: function (c, s) {
            c.beginPath(); c.ellipse(-s * 0.12, s * 0.28, s * 0.2, s * 0.14, -0.4, 0, Math.PI * 2); c.fill();
            c.fillRect(s * 0.04, -s * 0.38, s * 0.07, s * 0.68);
            c.beginPath(); c.moveTo(s * 0.11, -s * 0.38);
            c.quadraticCurveTo(s * 0.4, -s * 0.25, s * 0.3, 0);
            c.quadraticCurveTo(s * 0.28, -s * 0.2, s * 0.11, -s * 0.18);
            c.fill();
        },
        plane: function (c, s) {
            c.beginPath(); c.moveTo(s * 0.5, 0); c.lineTo(-s * 0.5, -s * 0.3); c.lineTo(-s * 0.2, 0); c.lineTo(-s * 0.5, s * 0.3); c.closePath(); c.fill();
        },
        flower: function (c, s) {
            for (var i = 0; i < 5; i++) {
                var a = i * Math.PI * 2 / 5;
                c.beginPath(); c.arc(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2, s * 0.17, 0, Math.PI * 2); c.fill();
            }
            c.fillStyle = '#fff8e1';
            c.beginPath(); c.arc(0, 0, s * 0.1, 0, Math.PI * 2); c.fill();
        }
    };

    /* Each shape/colour pair is drawn once to a small canvas, then stamped per particle (cheap) */
    var SPRITE = 48, sprites = {};
    function sprite(shape, color) {
        var k = shape + color;
        if (sprites[k]) return sprites[k];
        var cv = document.createElement('canvas');
        cv.width = cv.height = SPRITE;
        var x = cv.getContext('2d');
        x.translate(SPRITE / 2, SPRITE / 2);
        x.fillStyle = x.strokeStyle = color;
        x.lineCap = x.lineJoin = 'round';
        (SHAPES[shape] || SHAPES.dot)(x, SPRITE * 0.8);
        sprites[k] = cv;
        return cv;
    }

    /* ============================================================
       CELEBRATION - gentle confetti rain over the whole site
       ============================================================ */
    function celebrationKey(item) {
        return 'ms1-celebrated-' + (item.id != null ? item.id : item.title) + '-' + new Date().toDateString();
    }
    function hasCelebratedToday(item) {
        try { return sessionStorage.getItem(celebrationKey(item)) === '1'; } catch (e) { return false; }
    }
    function markCelebrated(item) {
        try { sessionStorage.setItem(celebrationKey(item), '1'); } catch (e) { }
    }

    function triggerCelebration(item) {
        if (reduce || hasCelebratedToday(item)) return;
        markCelebrated(item);

        var t = getTypeConfig(item.type);
        var SPAWN_MS = 15000;                           // rain keeps starting for 15 s, then drains away
        var RATE = t.count / 9;                         // pieces per second (a piece lives ~9 s)

        var canvas = el('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:40';
        document.body.appendChild(canvas);
        var ctx = canvas.getContext('2d');
        var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 1.5);

        function resize() {
            W = window.innerWidth; H = window.innerHeight;
            canvas.width = Math.round(W * dpr);
            canvas.height = Math.round(H * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        window.addEventListener('resize', resize);

        var parts = [], acc = 0, start = performance.now(), last = start;

        function spawn() {
            var shape = t.shapes[Math.floor(Math.random() * t.shapes.length)];
            parts.push({
                img: sprite(shape, t.colors[Math.floor(Math.random() * t.colors.length)]),
                flip: shape === 'confetti',
                x0: rand(0, W), y: -20,
                vy: rand(55, 105),
                amp: rand(10, 28), f: rand(0.8, 1.8),
                rot: rand(0, 6.28), vr: rand(-1.2, 1.2),
                size: rand(11, 17), o: rand(0.55, 0.8), age: 0
            });
        }

        function frame(now) {
            var dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            if (now - start < SPAWN_MS) {
                acc += dt * RATE;
                while (acc >= 1) { if (parts.length < t.count) spawn(); acc -= 1; }
            }

            ctx.clearRect(0, 0, W, H);
            for (var i = parts.length - 1; i >= 0; i--) {
                var p = parts[i];
                p.age += dt;
                p.y += p.vy * dt;
                p.rot += p.vr * dt;
                if (p.y > H + 24) { parts.splice(i, 1); continue; }
                ctx.save();
                ctx.globalAlpha = p.o * Math.min(1, p.age * 2);
                ctx.translate(p.x0 + Math.sin(p.age * p.f) * p.amp, p.y);
                ctx.rotate(p.rot);
                if (p.flip) ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(p.age * 3))));
                ctx.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
                ctx.restore();
            }

            if (now - start >= SPAWN_MS && !parts.length) {
                window.removeEventListener('resize', resize);
                canvas.remove();
                return;
            }
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }

    /* ============================================================
       BUILD
       ============================================================ */
    var UNITS = [
        { key: 'days', label: 'Days' },
        { key: 'hours', label: 'Hours' },
        { key: 'minutes', label: 'Minutes' },
        { key: 'seconds', label: 'Seconds' }
    ];
    var DATE_FMT = { year: 'numeric', month: 'long', day: 'numeric' };
    var clocks = [];
    var nodes = [];

    function timeParts(target) {
        var diff = Math.abs(Date.now() - target.getTime());
        return {
            days: Math.floor(diff / 86400000),
            hours: Math.floor((diff % 86400000) / 3600000),
            minutes: Math.floor((diff % 3600000) / 60000),
            seconds: Math.floor((diff % 60000) / 1000)
        };
    }

    function buildItem(item) {
        var t = getTypeConfig(item.type);
        var img = resolveImage(item.image);
        var target = parseDate(item.date);
        var node = el('article', 'ms1-item' + (img ? '' : ' ms1-item--plain'));
        node.style.setProperty('--ms1-a', t.a);
        node.style.setProperty('--ms1-b', t.b);
        node.style.setProperty('--ms1-ink', t.ink);
        node.style.setProperty('--ms1-glow', rgba(t.a, 0.45));
        if (img) node.style.setProperty('--ms1-img', 'url("' + img.replace(/"/g, '%22') + '")');

        var content = el('div', 'ms1-content');

        var badge = el('span', 'ms1-badge');
        badge.appendChild(el('span', 'ms1-badge__emoji', t.emoji));
        badge.appendChild(el('span', 'ms1-badge__label', t.label));
        content.appendChild(badge);
        if (isToday(item)) content.appendChild(el('span', 'ms1-today', 'Today 🎉'));

        content.appendChild(el('h2', 'ms1-title', item.title || t.label));
        if (target) content.appendChild(el('p', 'ms1-date', target.toLocaleDateString(undefined, DATE_FMT)));
        var note = item.note || item.caption;
        if (note) content.appendChild(el('p', 'ms1-note', note));

        if (target && window.__createFlipClock) {
            content.appendChild(el('p', 'ms1-since', target > new Date() ? 'Time until' : 'Time since'));
            var wrap = el('div', 'ms1-clock-wrap');
            content.appendChild(wrap);
            clocks.push({
                clock: window.__createFlipClock(wrap, UNITS, { flipMs: 600 }),
                getTime: function () { return timeParts(target); }
            });
        }

        node.appendChild(content);
        section.appendChild(node);
        nodes.push(node);
    }
    items.forEach(buildItem);

    function tickAll() {
        if (document.hidden) return;
        clocks.forEach(function (c) { c.clock.tick(c.getTime); });
    }
    if (clocks.length) {
        tickAll();
        setInterval(tickAll, 250);
    }

    /* ---- Side dots: only visible while the milestones section is on screen ---- */
    if (nodes.length > 1) {
        var nav = el('div', 'ms1-nav');
        nav.setAttribute('aria-label', 'Milestones');
        var dots = nodes.map(function (n, i) {
            var d = el('button', 'ms1-nav__dot');
            d.type = 'button';
            d.setAttribute('aria-label', items[i].title || ('Milestone ' + (i + 1)));
            d.addEventListener('click', function () {
                n.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
            });
            nav.appendChild(d);
            return d;
        });
        section.appendChild(nav);

        if ('IntersectionObserver' in window) {
            var ratios = nodes.map(function () { return 0; });
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (e) {
                    var i = nodes.indexOf(e.target);
                    if (i > -1) ratios[i] = e.intersectionRatio;
                });
                var max = Math.max.apply(null, ratios), best = ratios.indexOf(max);
                nav.classList.toggle('is-visible', max > 0.15);
                dots.forEach(function (d, i) { d.classList.toggle('active', i === best); });
            }, { threshold: [0, 0.15, 0.35, 0.55, 0.75, 1] });
            nodes.forEach(function (n) { io.observe(n); });
        } else {
            nav.classList.add('is-visible');
        }
    }

    /* ---- Celebrate on the day, once the password gate has been passed ---- */
    function whenUnlocked(cb) {
        var site = document.getElementById('site-content');
        if (!site || !site.hasAttribute('hidden')) { cb(); return; }
        var timer = setInterval(function () {
            if (!site.hasAttribute('hidden')) { clearInterval(timer); cb(); }
        }, 300);
    }
    var today = items.filter(function (i) { return isToday(i) && !hasCelebratedToday(i); })[0];
    if (today) whenUnlocked(function () { setTimeout(function () { triggerCelebration(today); }, 700); });
})();