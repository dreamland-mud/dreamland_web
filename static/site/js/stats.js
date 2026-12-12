/* World numbers on the homepage tiles and the about page.
   data/world.json (site.js/build-rooms.js, rebuilt every 30 min from the live
   area files) overrides the numbers written in the HTML, which stay as the
   fallback when the fetch fails.
   - .stat__num[data-stat] tiles get the exact count and animate from 0 to it
     when they scroll into view (final value at once under prefers-reduced-motion).
   - any other [data-stat] element gets the count as text, rounded down to
     data-round if set, written in its language's style (10,400 or 10 400). */
(function () {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function fmt(n) { return n.toLocaleString('en-US'); }

    function langOf(el) {
        var l = el.closest('[lang]');
        return l ? l.getAttribute('lang') : 'en';
    }

    function fill(world) {
        document.querySelectorAll('[data-stat]').forEach(function (el) {
            var n = world[el.getAttribute('data-stat')];
            if (typeof n !== 'number' || n <= 0) return;
            if (el.classList.contains('stat__num')) {
                el.setAttribute('data-count', String(n));
                el.textContent = fmt(n);
                return;
            }
            var step = parseInt(el.getAttribute('data-round'), 10) || 1;
            var v = fmt(Math.floor(n / step) * step);
            if (langOf(el) !== 'en') v = v.replace(/,/g, ' ');
            el.textContent = v;
        });
    }

    function animate(el) {
        function target() { return parseInt(el.getAttribute('data-count'), 10) || 0; }
        var prefix = /^\s*~/.test(el.textContent) ? '~' : '';
        var suffix = /\+\s*$/.test(el.textContent) ? '+' : '';
        if (reduce) { el.textContent = prefix + fmt(target()) + suffix; return; }
        var dur = 1100, start = null;
        function step(ts) {
            if (start === null) start = ts;
            var p = Math.min(1, (ts - start) / dur);
            var eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
            // read each frame: a late world.json may raise the target mid-way
            el.textContent = prefix + fmt(Math.round(target() * eased)) + suffix;
            if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    }

    function watch() {
        var nums = document.querySelectorAll('.stat__num[data-count]');
        if (!nums.length) return;
        if (!('IntersectionObserver' in window)) {
            nums.forEach(animate); return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (e.isIntersecting) { animate(e.target); io.unobserve(e.target); }
            });
        }, { threshold: 0.4 });
        nums.forEach(function (n) { io.observe(n); });
    }

    // Counts first, so a tile never animates to the stale number. A slow or
    // failed fetch falls back to the HTML numbers after 1.5 s.
    var started = false;
    function go() { if (!started) { started = true; watch(); } }
    var timer = setTimeout(go, 1500);
    fetch('data/world.json', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (w) { if (w) fill(w); })
        .catch(function () {})
        .then(function () { clearTimeout(timer); go(); });
})();
