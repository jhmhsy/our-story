(function () {
    'use strict';

    // ==========================================================================
    // CONFIGURATION
    // ==========================================================================
    var ANNIVERSARY_DATE = new Date('2023-02-20T00:00:00');
    var FLIP_MS = 600;            // must equal 2 x --ac-flip-half in anniversary.css
    var TAP_CLOSE_MS = 5000;      // touch: auto-close so it is never stuck open
    var TAP_SCROLL_PX = 8;        // touch: scroll distance that closes a tap-opened clock

    // ==========================================================================
    // FORMATS - which cards each format shows (first card is the "big" unit)
    // ==========================================================================
    var U = {
        years: { key: 'years', label: 'Years' },
        months: { key: 'months', label: 'Months' },
        days: { key: 'days', label: 'Days' },
        hours: { key: 'hours', label: 'Hours' },
        minutes: { key: 'minutes', label: 'Minutes' },
        seconds: { key: 'seconds', label: 'Seconds' }
    };

    var FORMATS = [
        { id: 'years', name: 'Years', units: [U.years, U.months, U.days, U.hours, U.minutes, U.seconds] },
        { id: 'months', name: 'Months', units: [U.months, U.days, U.hours, U.minutes, U.seconds] },
        { id: 'days', name: 'Days', units: [U.days, U.hours, U.minutes, U.seconds] },
        { id: 'minutes', name: 'Minutes', units: [U.minutes, U.seconds] }
    ];

    // ==========================================================================
    // DOM & STATE
    // ==========================================================================
    var clockEl = document.getElementById('anniversary-clock');
    if (!clockEl) return;

    var digitElements = {};
    var timerRow = null;
    var toggleBtns = {};
    var currentFormat = FORMATS[0];   // years is the default
    var rafId = null;
    var prefersReducedMotion = false;
    var lastSecond = -1;

    // Expand / collapse state. Expanded = hoverOpen || tapOpen
    var hoverOpen = false;        // mouse hover
    var tapOpen = false;          // touch / pen tap
    var tapTimer = null;
    var lastPointerType = 'mouse';
    var lastScrollY = window.scrollY || window.pageYOffset || 0;

    // ==========================================================================
    // INITIALIZATION
    // ==========================================================================
    function init() {
        clockEl.classList.add('is-collapsed');

        prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (window.matchMedia) {
            var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
            if (mq.addEventListener) {
                mq.addEventListener('change', onReducedMotionChange);
            } else if (mq.addListener) {
                mq.addListener(onReducedMotionChange);
            }
        }

        buildClock();
        setupExpandCollapse();
        applyState();
        tick();
        rafId = requestAnimationFrame(loop);
    }

    // ==========================================================================
    // EXPAND / COLLAPSE
    // ==========================================================================
    function applyState() {
        var open = hoverOpen || tapOpen;
        clockEl.classList.toggle('is-collapsed', !open);
        clockEl.setAttribute('aria-label', open
            ? 'Time since our first anniversary'
            : 'Time since our first anniversary (collapsed - hover or tap to expand)');
    }

    function closeTap() {
        clearTimeout(tapTimer);
        tapTimer = null;
        if (tapOpen) {
            tapOpen = false;
            applyState();
        }
    }

    function setupExpandCollapse() {
        // --- Mouse hover: open on enter, close on leave ---
        clockEl.addEventListener('pointerenter', function (e) {
            if (e.pointerType !== 'mouse') return;
            hoverOpen = true;
            applyState();
        });
        clockEl.addEventListener('pointerleave', function (e) {
            if (e.pointerType !== 'mouse') return;
            hoverOpen = false;
            applyState();
        });

        // --- Touch / pen: tap toggles ---
        clockEl.addEventListener('pointerdown', function (e) {
            lastPointerType = e.pointerType || 'mouse';
        });
        clockEl.addEventListener('click', function (e) {
            if (lastPointerType === 'mouse') return;   // mouse uses hover

            // Tapping a format button must not collapse the clock; just keep it open longer
            if (e.target.closest && e.target.closest('.ac-toggle')) {
                if (tapOpen) {
                    clearTimeout(tapTimer);
                    tapTimer = setTimeout(closeTap, TAP_CLOSE_MS);
                }
                return;
            }

            tapOpen = !tapOpen;
            clearTimeout(tapTimer);
            tapTimer = null;
            if (tapOpen) tapTimer = setTimeout(closeTap, TAP_CLOSE_MS);
            applyState();
        });

        // Tap anywhere else closes it
        document.addEventListener('pointerdown', function (e) {
            if (tapOpen && !clockEl.contains(e.target)) closeTap();
        }, true);

        // Scrolling closes a tap-opened clock
        window.addEventListener('scroll', function () {
            var y = window.scrollY || window.pageYOffset || 0;
            if (tapOpen && Math.abs(y - lastScrollY) > TAP_SCROLL_PX) closeTap();
            lastScrollY = y;
        }, { passive: true });

        // Never stay stuck open if the tab loses focus
        window.addEventListener('blur', function () {
            hoverOpen = false;
            closeTap();
            applyState();
        });
    }

    function onReducedMotionChange(e) {
        prefersReducedMotion = e.matches;
    }

    // ==========================================================================
    // BUILD CLOCK DOM
    // ==========================================================================
    function buildClock() {
        var frag = document.createDocumentFragment();

        timerRow = document.createElement('div');
        timerRow.className = 'ac-timer-row';
        renderDigits();
        frag.appendChild(timerRow);

        var indicator = document.createElement('div');
        indicator.className = 'ac-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        indicator.textContent = 'Since we both made it official <3';
        frag.appendChild(indicator);

        frag.appendChild(createToggle());

        clockEl.appendChild(frag);
    }

    /* (Re)builds the digit cards for the current format */
    function renderDigits() {
        Object.keys(digitElements).forEach(function (k) { clearTimeout(digitElements[k].timer); });
        digitElements = {};
        while (timerRow.firstChild) timerRow.removeChild(timerRow.firstChild);

        currentFormat.units.forEach(function (unit, index) {
            var digit = createDigit(unit.key, unit.label);
            digitElements[unit.key] = digit;
            timerRow.appendChild(digit.wrapper);

            if (index < currentFormat.units.length - 1) {
                timerRow.appendChild(createSeparator());
            }
        });
    }

    function createToggle() {
        var group = document.createElement('div');
        group.className = 'ac-toggle';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', 'Counter format');

        FORMATS.forEach(function (f) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ac-toggle__btn';
            btn.textContent = f.name;
            btn.setAttribute('aria-pressed', f.id === currentFormat.id ? 'true' : 'false');
            btn.addEventListener('click', function () { setFormat(f.id); });
            toggleBtns[f.id] = btn;
            group.appendChild(btn);
        });

        return group;
    }

    function setFormat(id) {
        if (id === currentFormat.id) return;
        var next = null;
        FORMATS.forEach(function (f) { if (f.id === id) next = f; });
        if (!next) return;

        currentFormat = next;
        FORMATS.forEach(function (f) {
            toggleBtns[f.id].setAttribute('aria-pressed', f.id === id ? 'true' : 'false');
        });

        renderDigits();
        lastSecond = -1;   // force a render on the next tick
        tick();
    }

    function createHalf(position, flap) {
        var half = document.createElement('div');
        half.className = 'ac-half ac-half--' + position + (flap ? ' ac-flap ac-flap--' + position : '');
        half.setAttribute('aria-hidden', 'true');
        var span = document.createElement('span');
        span.textContent = '00';
        half.appendChild(span);
        return { el: half, span: span };
    }

    function createDigit(key, label) {
        var wrapper = document.createElement('div');
        wrapper.className = 'ac-digit';
        wrapper.setAttribute('data-unit', key);

        var card = document.createElement('div');
        card.className = 'ac-card';

        // Order matters: flaps come after the static halves so they paint on top
        var staticTop = createHalf('top', false);
        var staticBottom = createHalf('bottom', false);
        var flapTop = createHalf('top', true);
        var flapBottom = createHalf('bottom', true);

        card.appendChild(staticTop.el);
        card.appendChild(staticBottom.el);
        card.appendChild(flapTop.el);
        card.appendChild(flapBottom.el);

        var labelEl = document.createElement('div');
        labelEl.className = 'ac-label';
        labelEl.textContent = label;

        wrapper.appendChild(card);
        wrapper.appendChild(labelEl);

        return {
            wrapper: wrapper,
            card: card,
            staticTop: staticTop.span,
            staticBottom: staticBottom.span,
            flapTop: flapTop.span,
            flapBottom: flapBottom.span,
            lastValue: -1,
            shown: '00',
            timer: 0
        };
    }

    function createSeparator() {
        var sep = document.createElement('div');
        sep.className = 'ac-separator';
        sep.setAttribute('aria-hidden', 'true');
        sep.innerHTML =
            '<span class="ac-separator__dot"></span>' +
            '<span class="ac-separator__dot"></span>';
        return sep;
    }

    // ==========================================================================
    // TIME CALCULATION
    // ==========================================================================
    /* years  : years, months, days (calendar), hours, minutes, seconds
       months : months (total whole calendar months), days (calendar), hours, minutes, seconds
       days   : days (total whole days), hours, minutes, seconds
       minutes: minutes (total whole minutes), seconds */
    function getTimeSinceAnniversary() {
        var now = new Date();
        var diff = now - ANNIVERSARY_DATE;
        var zero = { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };

        if (diff < 0) return zero;

        var id = currentFormat.id;

        if (id === 'minutes') {
            return {
                minutes: Math.floor(diff / 60000),
                seconds: Math.floor(diff / 1000) % 60
            };
        }

        if (id === 'days') {
            var rem = diff % 86400000;
            return {
                days: Math.floor(diff / 86400000),
                hours: Math.floor(rem / 3600000),
                minutes: Math.floor((rem % 3600000) / 60000),
                seconds: Math.floor((rem % 60000) / 1000)
            };
        }

        // years / months: calendar-based
        var years = 0, months = 0, days = 0, hours = 0, minutes = 0, seconds = 0;
        var tempDate = new Date(ANNIVERSARY_DATE);

        while (tempDate <= now) {
            tempDate.setFullYear(tempDate.getFullYear() + 1);
            if (tempDate <= now) years++;
        }

        tempDate = new Date(ANNIVERSARY_DATE);
        tempDate.setFullYear(tempDate.getFullYear() + years);
        while (tempDate <= now) {
            tempDate.setMonth(tempDate.getMonth() + 1);
            if (tempDate <= now) months++;
        }

        tempDate = new Date(ANNIVERSARY_DATE);
        tempDate.setFullYear(tempDate.getFullYear() + years);
        tempDate.setMonth(tempDate.getMonth() + months);
        while (true) {
            var nextDay = new Date(tempDate);
            nextDay.setDate(nextDay.getDate() + 1);
            if (nextDay > now) break;
            tempDate = nextDay;
            days++;
        }

        var remainingMs = now - tempDate;
        hours = Math.floor(remainingMs / 3600000);
        remainingMs -= hours * 3600000;
        minutes = Math.floor(remainingMs / 60000);
        remainingMs -= minutes * 60000;
        seconds = Math.floor(remainingMs / 1000);

        if (id === 'months') months += years * 12;

        return { years: years, months: months, days: days, hours: hours, minutes: minutes, seconds: seconds };
    }

    /* 2 -> "02", 1234 -> "1,234", 1234567 -> "1,234,567" */
    function formatNumber(value) {
        return String(value).padStart(2, '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    // ==========================================================================
    // RENDER / TICK
    // ==========================================================================
    function tick() {
        var time = getTimeSinceAnniversary();
        var currentSecond = time.seconds;

        if (currentSecond === lastSecond) return;
        lastSecond = currentSecond;

        currentFormat.units.forEach(function (unit) {
            var digit = digitElements[unit.key];
            var value = time[unit.key];
            if (!digit || value === digit.lastValue) return;

            var text = formatNumber(value);
            var first = digit.lastValue === -1;
            digit.lastValue = value;

            // Card grows with the text; a comma counts as half a digit
            var commas = (text.match(/,/g) || []).length;
            var digits = text.length - commas;
            digit.card.style.setProperty('--ac-n', Math.max(2, digits + commas * 0.5));

            if (first) setStatic(digit, text);   // first render: no animation
            else updateDigit(digit, text);
        });
    }

    function setStatic(digit, value) {
        digit.staticTop.textContent = value;
        digit.staticBottom.textContent = value;
        digit.flapTop.textContent = value;
        digit.flapBottom.textContent = value;
        digit.shown = value;
    }

    function updateDigit(digit, newValue) {
        // Finish any flip still in progress so the old value is correct
        clearTimeout(digit.timer);
        digit.card.classList.remove('is-flipping');

        if (prefersReducedMotion) {
            setStatic(digit, newValue);
            return;
        }

        var oldValue = digit.shown;
        digit.staticTop.textContent = newValue;      // revealed as the top flap falls away
        digit.staticBottom.textContent = oldValue;   // stays until the bottom flap lands
        digit.flapTop.textContent = oldValue;
        digit.flapBottom.textContent = newValue;

        void digit.card.offsetWidth;                 // restart the CSS animation
        digit.card.classList.add('is-flipping');

        digit.timer = setTimeout(function () {
            digit.staticBottom.textContent = newValue;
            digit.card.classList.remove('is-flipping');
            digit.shown = newValue;
        }, FLIP_MS);
        digit.shown = newValue;
    }

    // ==========================================================================
    // ANIMATION LOOP
    // ==========================================================================
    function loop() {
        tick();
        rafId = requestAnimationFrame(loop);
    }

    // ==========================================================================
    // CLEANUP
    // ==========================================================================
    function destroy() {
        if (rafId) cancelAnimationFrame(rafId);
        clearTimeout(tapTimer);
        Object.keys(digitElements).forEach(function (k) { clearTimeout(digitElements[k].timer); });

        if (window.matchMedia) {
            var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
            if (mq.removeEventListener) {
                mq.removeEventListener('change', onReducedMotionChange);
            } else if (mq.removeListener) {
                mq.removeListener(onReducedMotionChange);
            }
        }
    }

    /* ==========================================================================
   SHARED FLIP-CLOCK FACTORY (non-breaking, for milestones)
   ========================================================================== */
function createFlipClockUnit(key, label) {
    var wrapper = document.createElement('div');
    wrapper.className = 'ac-digit';
    wrapper.setAttribute('data-unit', key);

    var card = document.createElement('div');
    card.className = 'ac-card';

    var staticTop = createHalf('top', false);
    var staticBottom = createHalf('bottom', false);
    var flapTop = createHalf('top', true);
    var flapBottom = createHalf('bottom', true);

    card.appendChild(staticTop.el);
    card.appendChild(staticBottom.el);
    card.appendChild(flapTop.el);
    card.appendChild(flapBottom.el);

    var labelEl = document.createElement('div');
    labelEl.className = 'ac-label';
    labelEl.textContent = label;

    wrapper.appendChild(card);
    wrapper.appendChild(labelEl);

    return {
        wrapper: wrapper,
        card: card,
        staticTop: staticTop.span,
        staticBottom: staticBottom.span,
        flapTop: flapTop.span,
        flapBottom: flapBottom.span,
        lastValue: -1,
        shown: '00',
        timer: 0
    };
}

function updateFlipClockDigit(digit, newValue, prefersReducedMotion, FLIP_MS) {
    clearTimeout(digit.timer);
    digit.card.classList.remove('is-flipping');

    if (prefersReducedMotion) {
        digit.staticTop.textContent = newValue;
        digit.staticBottom.textContent = newValue;
        digit.flapTop.textContent = newValue;
        digit.flapBottom.textContent = newValue;
        digit.shown = newValue;
        return;
    }

    var oldValue = digit.shown;
    digit.staticTop.textContent = newValue;
    digit.staticBottom.textContent = oldValue;
    digit.flapTop.textContent = oldValue;
    digit.flapBottom.textContent = newValue;

    void digit.card.offsetWidth;
    digit.card.classList.add('is-flipping');

    digit.timer = setTimeout(function () {
        digit.staticBottom.textContent = newValue;
        digit.card.classList.remove('is-flipping');
        digit.shown = newValue;
    }, FLIP_MS);
    digit.shown = newValue;
}

function setFlipClockDigitStatic(digit, value) {
    digit.staticTop.textContent = value;
    digit.staticBottom.textContent = value;
    digit.flapTop.textContent = value;
    digit.flapBottom.textContent = value;
    digit.shown = value;
}

window.__createFlipClock = function (container, units, options) {
    var opts = options || {};
    var FLIP_MS = opts.flipMs || 600;
    var prefersReducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var digitElements = {};
    var lastSecond = -1;

    var timerRow = document.createElement('div');
    timerRow.className = 'ac-timer-row';
    container.appendChild(timerRow);

    units.forEach(function (unit) {
        var digit = createFlipClockUnit(unit.key, unit.label);
        digitElements[unit.key] = digit;
        timerRow.appendChild(digit.wrapper);
    });

    function formatNumber(value) {
        return String(value).padStart(2, '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    function tick(getTimeFn) {
        var time = getTimeFn();
        var currentSecond = time.seconds || 0;

        if (currentSecond === lastSecond) return;
        lastSecond = currentSecond;

        units.forEach(function (unit) {
            var digit = digitElements[unit.key];
            var value = time[unit.key];
            if (!digit || value === digit.lastValue) return;

            var text = formatNumber(value);
            var first = digit.lastValue === -1;
            digit.lastValue = value;

            var commas = (text.match(/,/g) || []).length;
            var digits = text.length - commas;
            digit.card.style.setProperty('--ac-n', Math.max(2, digits + commas * 0.5));

            if (first) setFlipClockDigitStatic(digit, text);
            else updateFlipClockDigit(digit, text, prefersReducedMotion, FLIP_MS);
        });
    }

    function destroy() {
        Object.keys(digitElements).forEach(function (k) { clearTimeout(digitElements[k].timer); });
    }

    return { tick: tick, destroy: destroy, timerRow: timerRow, digitElements: digitElements };
};

window.__anniversaryClockDestroy = destroy;

    // ==========================================================================
    // START
    // ==========================================================================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();