/* timeline-floaters.js - small decorative images that drift into #story as it scrolls into view,
   settle on free background space (never over cards, line, markers or stickers) and drift back out
   when scrolled away. Runs after timeline.js. Optional config in SITE_CONTENT:
   floaters: [{src, size}, ...], floaterDir: 'images', floaterOpacity: 0.9 */
(function () {
    'use strict';
    var section = document.getElementById('story');
    var cfg = window.SITE_CONTENT && window.SITE_CONTENT.timeline;
    var site = window.SITE_CONTENT || {};
    if (!section || !cfg || section.getAttribute('data-fl-built')) return;
    var root = section.querySelector('.tl');
    var list = section.querySelector('.tl__list');
    if (!root || !list) return;

    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var DEFAULTS = [
        { src: 'elphaba_hat.png', size: 68 },
        { src: 'glinda_wand.png', size: 68 },
        { src: 'wanda_crown.png', size: 68 }
    ];
    var DIR = String(site.floaterDir || cfg.floaterDir || 'images').replace(/\/$/, '') + '/';
    // floaters can be at root level (site.floaters) or under timeline (cfg.floaters)
    var RAW = Array.isArray(site.floaters) ? site.floaters : (Array.isArray(cfg.floaters) ? cfg.floaters : DEFAULTS);
    var ITEMS = RAW.map(function (f) {
        if (typeof f === 'string') f = { src: f };
        var size = Number(f && f.size);
        return {
            src: (f && f.src) || '',
            size: Math.max(24, Math.min(200, isFinite(size) && size > 0 ? size : 68)),
            hidden: !!(f && f.hidden)
        };
    }).filter(function (f) { return f.src && !f.hidden; });
    var op = Number(site.floaterOpacity != null ? site.floaterOpacity : cfg.floaterOpacity);
    var OPACITY = isFinite(op) && op > 0 ? Math.min(1, op) : 0.9;
    if (!ITEMS.length) return;
    section.setAttribute('data-fl-built', '1');
    var DRIFT_Y = 140;                 // vertical drift distance while travelling

    /* ---- CSS ---- */
    if (!document.getElementById('tl-floaters-style')) {
        var st = document.createElement('style');
        st.id = 'tl-floaters-style';
        st.textContent =
            '#story .tl-floaters{position:absolute;top:0;right:0;bottom:0;left:0;z-index:2;pointer-events:none;overflow:hidden}' +
            '#story .tl-floater{position:absolute;opacity:0;will-change:transform,opacity}' +
            '#story .tl-floater img{display:block;width:100%;height:100%;object-fit:contain;-webkit-user-drag:none;' +
            'filter:drop-shadow(0 4px 6px rgba(120,20,70,.28));animation:tl-fl-bob var(--bob,6s) ease-in-out var(--bd,0s) infinite alternate}' +
            '@keyframes tl-fl-bob{from{transform:translateY(-4px)}to{transform:translateY(4px)}}' +
            '@media (prefers-reduced-motion: reduce){#story .tl-floater img{animation:none}}';
        document.head.appendChild(st);
    }

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function ease(p) { return p * p * (3 - 2 * p); }
    function mulberry32(a) {
        return function () {
            a |= 0; a = a + 0x6D2B79F5 | 0;
            var t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    /* ---- DOM ---- */
    var layer = document.createElement('div');
    layer.className = 'tl-floaters';
    layer.setAttribute('aria-hidden', 'true');
    var floaters = ITEMS.map(function (it, k) {
        var node = document.createElement('span');
        node.className = 'tl-floater';
        var img = document.createElement('img');
        // If src already has a protocol, leading slash, or is a data URL, use as-is.
        // Otherwise prepend the floaterDir. This handles both "cat.png" and "images/cat.png".
        var src = it.src;
        if (!/^(data:|https?:|\/)/.test(src) && src.indexOf('/') === -1) {
            src = DIR + src;
        }
        img.src = src;
        img.alt = '';
        img.draggable = false;
        img.decoding = 'async';
        img.style.setProperty('--bob', (5 + (k % 3)) + 's');
        img.style.setProperty('--bd', (-k * 1.3) + 's');
        node.appendChild(img);
        layer.appendChild(node);
        return { node: node, base: it.size, size: 0, home: null, rot: 0 };
    });
    section.appendChild(layer);

    /* ---- Layout: box in section coordinates, ignoring transforms (so reveal/hover shifts don't matter) ---- */
    function box(node) {
        var x = 0, y = 0, n = node;
        while (n && n !== section) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return { l: x, t: y, r: x + node.offsetWidth, b: y + node.offsetHeight };
    }
    function grow(b, px, py) { return { l: b.l - px, t: b.t - py, r: b.r + px, b: b.b + py }; }
    function hits(b, arr) {
        for (var i = 0; i < arr.length; i++) {
            var o = arr[i];
            if (b.l < o.r && b.r > o.l && b.t < o.b && b.b > o.t) return true;
        }
        return false;
    }

    function layout() {
        var entries = list.children, n = entries.length;
        var lb = box(list), rb = box(root);
        // FIX: Operator precedence bug - !lb.r - lb.l was parsed as (!lb.r) - lb.l
        // Correct check: list must have positive width and height
        if (!n || lb.r <= lb.l || lb.b <= lb.t) return false;

        var avoid = [];
        Array.prototype.forEach.call(list.querySelectorAll('.tl-card'), function (c) { avoid.push(grow(box(c), 18, 18)); });
        Array.prototype.forEach.call(section.querySelectorAll('.tl-sticker'), function (s) { avoid.push(grow(box(s), 6, 6)); });
        var marker = list.querySelector('.tl-entry__marker');
        if (marker) {                                       // marker's left:50% is its centre = the dotted line
            var cx = box(marker).l;
            avoid.push({ l: cx - 30, r: cx + 30, t: lb.t, b: lb.b });
        }

        var vw = Math.min(window.innerWidth, 1200);
        var sizeK = clamp(vw / 1100, 0.7, 1);
        var placed = [];

        floaters.forEach(function (f, k) {
            var rnd = mulberry32(k * 977 + 13);
            var ei = Math.min(n - 1, Math.floor((k + 0.5) * n / floaters.length));
            f.home = null;
            for (var a = 0; a < 260; a++) {
                var scale = a < 120 ? 1 : (a < 200 ? 0.78 : 0.58);
                var s = Math.round(f.base * sizeK * scale);
                var idx = clamp(ei + (a >= 120 ? Math.floor(rnd() * 3) - 1 : 0), 0, n - 1);
                var eb = box(entries[idx]);
                var minX = rb.l, maxX = rb.r - s;
                var minY = Math.max(lb.t, eb.t - 20), maxY = Math.min(lb.b, eb.b + 20) - s;
                if (maxX <= minX || maxY <= minY) continue;
                var x = minX + rnd() * (maxX - minX), y = minY + rnd() * (maxY - minY);
                var b = { l: x, t: y, r: x + s, b: y + s };
                if (hits(b, avoid) || hits(grow(b, 12, 12), placed)) continue;
                placed.push(b);
                f.home = { x: x, y: y };
                f.size = s;
                f.rot = (rnd() - 0.5) * 24;
                break;
            }
            var st2 = f.node.style;
            if (f.home) {
                st2.width = st2.height = f.size + 'px';
                st2.left = f.home.x + 'px';
                st2.top = f.home.y + 'px';
                st2.display = '';
            } else {
                st2.display = 'none';                       // no clean spot (e.g. narrow phones): stay hidden
            }
        });
        return true;
    }

    /* ---- Scroll-driven motion ---- */
    var raf = 0;
    function update() {
        raf = 0;
        var sr = section.getBoundingClientRect();
        var vh = window.innerHeight;
        floaters.forEach(function (f) {
            if (!f.home) return;
            var cy = sr.top + f.home.y + f.size / 2;
            var p = reduce ? 1 : 1 - clamp((Math.abs(cy - vh / 2) - vh * 0.15) / (vh * 0.4), 0, 1);
            var e = ease(p), r = 1 - e;
            var right = f.home.x + f.size / 2 > sr.width / 2;
            var dx = right ? (sr.width - f.home.x + 40) : -(f.home.x + f.size + 40);
            var dy = (cy > vh / 2 ? 1 : -1) * DRIFT_Y;
            var rot = f.rot + (right ? 1 : -1) * r * 40;
            f.node.style.transform = 'translate3d(' + (dx * r).toFixed(1) + 'px,' + (dy * r).toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg)';
            f.node.style.opacity = (e * OPACITY).toFixed(3);
        });
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(update); }
    function relayout() { layout(); schedule(); }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', function () { requestAnimationFrame(relayout); });
    if ('ResizeObserver' in window) {
        new ResizeObserver(function () { requestAnimationFrame(relayout); }).observe(root);   // fires on password unlock and when images load
    }
    window.addEventListener('load', relayout);
    relayout();
})();