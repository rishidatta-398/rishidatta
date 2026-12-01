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

/* Scroll reveal and number count-up. Skipped entirely for reduced motion. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;

  document.addEventListener("DOMContentLoaded", function () {
    var targets = document.querySelectorAll(
      ".head, .entry, .lrow, .fig, .plate, .duet > *, .trio > div, .close .shell, .port, .notes li"
    );
    var io = new IntersectionObserver(function (items) {
      items.forEach(function (it) {
        if (!it.isIntersecting) return;
        it.target.classList.add("is-in");
        io.unobserve(it.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    targets.forEach(function (el) {
      // stagger siblings slightly
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.transitionDelay = Math.min(i, 5) * 60 + "ms";
      el.classList.add("js-reveal");
      io.observe(el);
    });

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
