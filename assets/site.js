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
    // keep the mobile browser bar in step with the page background (--bg)
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0b0d12" : "#ffffff");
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
