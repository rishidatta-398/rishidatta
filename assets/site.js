/* Theme toggle. Remembers the choice, falls back to the OS setting. */
(function () {
  var KEY = "rd-theme";
  var root = document.documentElement;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function label(theme) {
    return theme === "dark" ? "Light" : "Dark";
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var btn = document.querySelector(".themer");
    if (btn) {
      btn.textContent = label(theme);
      btn.setAttribute("aria-label", "Switch to " + label(theme).toLowerCase() + " mode");
    }
  }

  var initial = stored();
  if (!initial) {
    initial = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  apply(initial);

  document.addEventListener("DOMContentLoaded", function () {
    apply(root.getAttribute("data-theme") || "light");
    var btn = document.querySelector(".themer");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  });
})();

/* Motion: headline words, scroll reveals, parallax, progress line, count-up.
   Skipped entirely for reduced motion; without JS everything just shows. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;

  // hides reveal targets before first paint (this script runs in <head>)
  document.documentElement.classList.add("motion");

  // wrap each word of a headline so the words can rise one after another
  function splitWords(el) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            var w = document.createElement("span");
            w.className = "w"; w.style.setProperty("--i", i++); w.textContent = p;
            frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName.toLowerCase() !== "svg") {
          walk(child);
        }
      });
    })(el);
    el.classList.add("split");
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".hero h1, .opener h1").forEach(splitWords);

    // scroll reveals, staggered among siblings
    var io = new IntersectionObserver(function (items) {
      items.forEach(function (it) {
        if (!it.isIntersecting) return;
        it.target.classList.add("in");
        io.unobserve(it.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });

    document.querySelectorAll(
      ".head, .entry, .lrow, .fig, .plate, .port, .duet > *, .trio > div, .close .shell, .notes li, .keys"
    ).forEach(function (el) {
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty("--d", Math.min(i, 6) * 70 + "ms");
      el.classList.add("rv");
      io.observe(el);
    });

    // parallax on wide photos and the blue block behind the portrait,
    // plus the reading-progress line under the header
    var plates = document.querySelectorAll(".plate .duo img, .port .duo img");
    var figure = document.querySelector(".hero-figure");
    var root = document.documentElement, ticking = false;
    function frame() {
      ticking = false;
      var vh = window.innerHeight, max = root.scrollHeight - vh;
      root.style.setProperty("--sp", max > 0 ? (window.scrollY / max).toFixed(4) : 0);
      plates.forEach(function (img) {
        var r = img.parentNode.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var p = (r.top + r.height / 2 - vh / 2) / vh;   // -1 .. 1 across the screen
        img.style.setProperty("--py", (p * -34).toFixed(1) + "px");
      });
      if (figure) figure.style.setProperty("--hy", Math.min(window.scrollY * 0.08, 40).toFixed(1) + "px");
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    frame();

    // count up plain numbers in the figure strip ("130", "2,000"; not "1st")
    var nums = document.querySelectorAll(".fig .n");
    var co = new IntersectionObserver(function (items) {
      items.forEach(function (it) {
        if (!it.isIntersecting) return;
        co.unobserve(it.target);
        var el = it.target, text = el.textContent.trim();
        var end = parseInt(text.replace(/,/g, ""), 10);
        var start = performance.now(), dur = 1100;
        function tick(now) {
          var t = Math.min(1, (now - start) / dur);
          var v = Math.round(end * (1 - Math.pow(1 - t, 3)));
          el.textContent = text.indexOf(",") > -1 ? v.toLocaleString("en-US") : String(v);
          if (t < 1) requestAnimationFrame(tick); else el.textContent = text;
        }
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    nums.forEach(function (el) {
      if (/^[\d,]+$/.test(el.textContent.trim())) co.observe(el);
    });
  });
})();

/* Hero dot grid that reacts to the cursor: nearby dots push away, grow and
   turn cobalt, then spring back. Replaces the static CSS dot pattern when
   motion is allowed; with reduced motion or no JS the static pattern stays. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  document.addEventListener("DOMContentLoaded", function () {
    var hero = document.querySelector(".hero");
    if (!hero) return;
    var canvas = document.createElement("canvas");
    canvas.className = "dots";
    canvas.setAttribute("aria-hidden", "true");
    hero.insertBefore(canvas, hero.firstChild);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    hero.classList.add("has-dots");

    var GAP = 22, R = 150, PUSH = 16;
    var dpr = 1, w = 0, h = 0, dots = [];
    var mouse = { x: -9999, y: -9999, on: 0, target: 0 };
    var colors = {}, running = false, visible = true;

    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      colors.line = cs.getPropertyValue("--line").trim() || "#d5d8e0";
      colors.accent = cs.getPropertyValue("--accent").trim() || "#2445f5";
    }

    function layout() {
      var r = hero.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      dots = [];
      for (var y = GAP / 2; y < h; y += GAP) {
        for (var x = GAP / 2; x < w; x += GAP) {
          // same soft fade as the old CSS mask: strongest top-left, gone by the right edge
          var ex = (x - w * 0.25) / (w * 0.7), ey = (y - h * 0.4) / (h * 0.8);
          var base = Math.max(0, 1 - Math.sqrt(ex * ex + ey * ey) / 0.75);
          dots.push({ x: x, y: y, ox: 0, oy: 0, base: base });
        }
      }
      draw();
    }

    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var moving = false, m = mouse.on;
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i], tx = 0, ty = 0, near = 0;
        if (m > 0.001) {
          var dx = d.x - mouse.x, dy = d.y - mouse.y, dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < R) {
            near = (1 - dist / R); near = near * near * m;
            var k = near * PUSH / (dist || 1);
            tx = dx * k; ty = dy * k;
          }
        }
        d.ox += (tx - d.ox) * 0.18; d.oy += (ty - d.oy) * 0.18;
        if (Math.abs(d.ox - tx) > 0.05 || Math.abs(d.oy - ty) > 0.05) moving = true;
        var a = Math.max(d.base, near * 1.4);
        if (a < 0.02) continue;
        ctx.globalAlpha = Math.min(1, a);
        ctx.fillStyle = near > 0.08 ? colors.accent : colors.line;
        ctx.beginPath();
        ctx.arc(d.x + d.ox, d.y + d.oy, 1.15 + near * 1.6, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return moving;
    }

    function loop() {
      mouse.on += (mouse.target - mouse.on) * 0.12;
      var moving = draw();
      if (visible && (moving || Math.abs(mouse.target - mouse.on) > 0.002)) {
        requestAnimationFrame(loop);
      } else {
        running = false;
      }
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }

    window.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      mouse.target = (mouse.y > -40 && mouse.y < h + 40) ? 1 : 0;
      kick();
    }, { passive: true });
    document.addEventListener("pointerleave", function () { mouse.target = 0; kick(); });
    window.addEventListener("blur", function () { mouse.target = 0; kick(); });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (items) {
        visible = items[0].isIntersecting;
        if (visible) kick();
      }).observe(hero);
    }
    if ("ResizeObserver" in window) new ResizeObserver(layout).observe(hero);
    else window.addEventListener("resize", layout);

    // repaint in the right colours when the theme changes
    new MutationObserver(function () { readColors(); draw(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    readColors();
    layout();
  });
})();
