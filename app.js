/* ==========================================================================
   IRONWOOD — interaction layer
   Everything here is functional: no placeholders, no simulated results.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function toast(message) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("is-show"); }, 3400);
  }

  function scrollToEl(el, block) {
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: block || "start" });
  }

  /* ---------------------------------------------------------------- header */
  var header = $("#site-header");
  var progress = $("#progress");
  var clock = $("#clock");

  function tickClock() {
    if (!clock) return;
    try {
      clock.textContent = new Intl.DateTimeFormat("en-US", {
        hour: "2-digit", minute: "2-digit", timeZone: "America/New_York"
      }).format(new Date()) + " ET";
    } catch (e) {
      clock.textContent = "ET";
    }
  }
  tickClock();
  setInterval(tickClock, 30000);

  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (progress) progress.style.transform = "scaleX(" + pct + ")";
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    spy();
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  /* scroll spy */
  var navLinks = $$(".nav a[href^='#']");
  var sections = navLinks
    .map(function (a) { return document.querySelector(a.getAttribute("href")); })
    .filter(Boolean);

  function spy() {
    var pos = window.scrollY + 180;
    var current = null;
    sections.forEach(function (sec) {
      if (sec.offsetTop <= pos) current = sec;
    });
    navLinks.forEach(function (a) {
      a.classList.toggle("is-active", current && a.getAttribute("href") === "#" + current.id);
    });
  }

  /* reveal on scroll */
  var revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !prefersReduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
    // Safety net: anything already in view on load gets revealed.
    setTimeout(function () {
      revealEls.forEach(function (el) {
        if (!el.classList.contains("in") && el.getBoundingClientRect().top < window.innerHeight * 1.4) {
          el.classList.add("in");
        }
      });
    }, 2500);
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------------------------------------------------------------- mobile menu */
  var menuBtn = $("#menu-btn");
  var mobileMenu = $("#mobile-menu");

  function setMenu(open) {
    if (!menuBtn || !mobileMenu) return;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    mobileMenu.hidden = !open;
    document.body.classList.toggle("lock", open);
  }
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener("click", function () {
      setMenu(menuBtn.getAttribute("aria-expanded") !== "true");
    });
    $$("a", mobileMenu).forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        menuBtn.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) setMenu(false);
    });
  }

  /* ---------------------------------------------------------------- system map */
  var LAYERS = [
    {
      id: "experience", num: "01", name: "Experience", tag: "Portals · workflows",
      kicker: "Layer 01 — Experience",
      title: "Start with the workflow, not the model.",
      text: "If the people doing the job won't change how they work, nothing downstream survives. We design around the actual task and the actual person.",
      tagline: "Typical work: usability review, workflow redesign, adoption measurement"
    },
    {
      id: "application", num: "02", name: "Application", tag: "APIs · integrations",
      kicker: "Layer 02 — Application",
      title: "Most systems need plumbing, not a rewrite.",
      text: "Clear API boundaries, sane authentication, and integrations that fail loudly instead of silently. The unglamorous layer is usually where the money is.",
      tagline: "Typical work: API design, integration contracts, reliability hardening"
    },
    {
      id: "data", num: "03", name: "Data", tag: "Sources · quality · access",
      kicker: "Layer 03 — Data",
      title: "AI is only as good as the retrieval underneath it.",
      text: "Map the sources, fix the gaps, and define what \"good\" means before a model is chosen. Otherwise you are guessing with extra cost attached.",
      tagline: "Typical work: data mapping, quality checks, access and lineage"
    },
    {
      id: "ai", num: "04", name: "AI", tag: "Retrieval · agents · evaluation",
      kicker: "Layer 04 — AI",
      title: "Small, shipped models with guards around them.",
      text: "Retrieval, evaluation, and a defined human decision point. We build the narrow thing that works, prove it on real cases, then widen it only if the evidence holds.",
      tagline: "Typical work: RAG, assistants, agent workflows, evaluation sets"
    },
    {
      id: "operations", num: "05", name: "Operations", tag: "Observability · cost · on-call",
      kicker: "Layer 05 — Operations",
      title: "What isn't monitored breaks quietly.",
      text: "Instrument the system, price it, and keep it running after the demo ends — with an owner, an alert path, and a rollback that actually works.",
      tagline: "Typical work: observability, FinOps, on-call, runbooks"
    }
  ];

  var mapLayers = $("#map-layers");
  var mapDetail = $("#map-detail");
  var activeLayer = null;

  function renderMapDetail(id) {
    var l = LAYERS.filter(function (x) { return x.id === id; })[0];
    if (!l || !mapDetail) return;
    mapDetail.innerHTML =
      '<p class="md-kicker">' + esc(l.kicker) + "</p>" +
      "<h4>" + esc(l.title) + "</h4>" +
      "<p>" + esc(l.text) + "</p>" +
      '<p class="md-tag">' + esc(l.tagline) + "</p>";
  }

  function selectLayer(id) {
    activeLayer = id;
    if (mapLayers) {
      $$(".map-layer", mapLayers).forEach(function (b) {
        var on = b.getAttribute("data-layer") === id;
        b.classList.toggle("is-active", on);
        if (on) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      });
    }
    renderMapDetail(id);
  }

  if (mapLayers) {
    mapLayers.innerHTML = LAYERS.map(function (l) {
      return '<button type="button" class="map-layer' + (l.id === "ai" ? " is-active" : "") + '" data-layer="' + l.id + '" aria-current="' + (l.id === "ai" ? "true" : "false") + '">' +
        '<span class="ml-num">' + l.num + "</span>" +
        '<span class="ml-main"><span class="ml-name">' + esc(l.name) + '</span><span class="ml-tag">' + esc(l.tag) + "</span></span>" +
        '<span class="ml-arrow" aria-hidden="true">→</span></button>';
    }).join("");
    $$(".map-layer", mapLayers).forEach(function (b) {
      b.addEventListener("click", function () { selectLayer(b.getAttribute("data-layer")); });
    });
    selectLayer("ai");
  }

  /* ---------------------------------------------------------------- services */
  var svcButtons = $$(".svc-head");

  function setService(open, btn) {
    if (!btn) return;
    var panel = document.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) return;
    var isOpen = btn.getAttribute("aria-expanded") === "true";

    if (open && !isOpen) {
      svcButtons.forEach(function (b) {
        if (b === btn) return;
        var p = document.getElementById(b.getAttribute("aria-controls"));
        if (p) p.classList.remove("is-open");
        b.setAttribute("aria-expanded", "false");
        if (p) p.inert = true;
      });
    }
    btn.setAttribute("aria-expanded", String(open));
    panel.classList.toggle("is-open", open);
    panel.inert = !open;
  }

  $$(".svc-panel").forEach(function (p) { p.inert = true; });

  svcButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setService(btn.getAttribute("aria-expanded") !== "true", btn);
    });
  });

  function openService(id) {
    var btn = document.querySelector('.svc-head[data-svc="' + id + '"]') ||
      document.getElementById("svc-" + id + "-head") ||
      $$(".svc-head").filter(function (b) {
        return (b.closest(".svc") || {}).id === "svc-" + id;
      })[0];
    if (!btn) return;
    setService(true, btn);
    scrollToEl(btn);
    var art = btn.closest(".svc");
    if (art) {
      art.classList.add("is-hit");
      setTimeout(function () { art.classList.remove("is-hit"); }, 2600);
    }
  }

  $$(".svc-head").forEach(function (btn, i) {
    btn.setAttribute("data-svc", "0" + (i + 1));
  });

  /* problem chips -> route to service */
  var chips = $$(".chip");
  var problemNote = $("#problem-note");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      chip.setAttribute("aria-pressed", "true");
      if (problemNote) problemNote.textContent = chip.getAttribute("data-note") || "";
      var target = chip.getAttribute("data-target");
      if (target) {
        openService(target.replace("svc-", ""));
        setTimeout(function () {
          var art = document.getElementById(target);
          if (art) art.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
        }, 320);
      }
    });
  });

  /* intake prefill */
  var SERVICE_BY_NUM = {
    "01": "AI strategy & readiness",
    "02": "Cloud architecture & migration",
    "03": "AI application build",
    "04": "Data & integration modernization",
    "05": "Managed cloud & AI operations"
  };
  var serviceSelect = $("#f-service");

  $$("[data-intake]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var num = btn.getAttribute("data-intake");
      if (serviceSelect && SERVICE_BY_NUM[num]) {
        serviceSelect.value = SERVICE_BY_NUM[num];
      }
      scrollToEl($("#contact"));
      setTimeout(function () {
        if (serviceSelect) {
          serviceSelect.focus({ preventScroll: true });
          serviceSelect.scrollIntoView({ block: "center", behavior: prefersReduced ? "auto" : "smooth" });
        }
      }, 600);
      toast("Intake set — tell me a little more below.");
    });
  });

  /* ---------------------------------------------------------------- FAQ */
  var faqItems = $$(".faq-item");
  faqItems.forEach(function (item) {
    var btn = $(".faq-q", item);
    var panel = document.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) return;
    btn.addEventListener("click", function () {
      var isOpen = item.classList.contains("is-open");
      faqItems.forEach(function (other) {
        if (other === item) return;
        other.classList.remove("is-open");
        var b = $(".faq-q", other);
        if (b) b.setAttribute("aria-expanded", "false");
      });
      if (isOpen) {
        item.classList.remove("is-open");
        btn.setAttribute("aria-expanded", "false");
      } else {
        item.classList.add("is-open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  });

  /* ---------------------------------------------------------------- diagnostic */
  var DIMS = {
    data: { label: "Data & foundations", short: "Data" },
    arch: { label: "Architecture & integration", short: "Architecture" },
    ops: { label: "Operations & cost", short: "Operations" },
    gov: { label: "Governance & adoption", short: "Governance" }
  };

  var QUESTIONS = [
    {
      dim: "data",
      q: "How well do you know the data an AI answer would be based on?",
      options: [
        "Not much — we'd be starting from scratch",
        "Somewhere. We know it exists, not how clean it is",
        "Reasonably well: sources are mapped and mostly consistent",
        "Well: quality is measured, owned, and fixed when it drifts"
      ]
    },
    {
      dim: "data",
      q: "When someone asks for a number, how many systems do you check?",
      options: [
        "Usually several, and they disagree",
        "Two or three, and it takes a while",
        "One system of record, with exceptions",
        "One, and the exceptions are documented"
      ]
    },
    {
      dim: "arch",
      q: "How are your core systems connected today?",
      options: [
        "Largely manual — exports, emails, someone in the middle",
        "Point-to-point scripts and spreadsheets",
        "APIs, with some orchestration and documentation",
        "Event-driven, documented, and tested end to end"
      ]
    },
    {
      dim: "arch",
      q: "When an integration breaks, what happens?",
      options: [
        "Usually someone notices by accident",
        "It's noticed, then fixed by hand",
        "Alerts fire and someone owns the fix",
        "It fails loudly, is queued or retried, and the log shows why"
      ]
    },
    {
      dim: "ops",
      q: "Who owns cloud and AI spend today?",
      options: [
        "Nobody in particular",
        "Finance sees the bill; no one owns the decisions",
        "A platform or engineering team owns it",
        "Owners, budgets, and alerts are defined per system"
      ]
    },
    {
      dim: "ops",
      q: "How quickly can you tell whether a system is healthy at 2am?",
      options: [
        "We'd find out from a customer",
        "From an alert, if it was configured",
        "From dashboards, if someone is looking",
        "From automated checks that page the right person"
      ]
    },
    {
      dim: "gov",
      q: "What happens when an AI answer is wrong?",
      options: [
        "Nothing systematic — it depends who notices",
        "Someone complains, and it gets looked at",
        "There are review steps for higher-stakes outputs",
        "Owners, logs, and a rollback path exist before launch"
      ]
    },
    {
      dim: "gov",
      q: "How are AI tools currently approved for business use?",
      options: [
        "There's no process — people use whatever works",
        "Ad hoc, usually decided by the team",
        "A review process exists for new tools",
        "Approved use cases, data rules, and named owners"
      ]
    }
  ];

  var BANDS = [
    {
      min: 0,
      name: "Foundations",
      blurb: "The constraint is probably underneath the AI — data access, integration, or ownership. Fixing that layer first makes everything downstream cheaper and faster."
    },
    {
      min: 40,
      name: "Instrumented",
      blurb: "You have pieces working. The gap is usually connecting them reliably, and knowing what they cost and who owns them."
    },
    {
      min: 70,
      name: "Production",
      blurb: "The hard parts are already in place. Your next work is scope and speed — deciding what to build next, not whether the foundations hold."
    }
  ];

  var DIM_SERVICE = {
    data: ["04", "Data & integration modernization", "Fix the data and integration layer first — it is usually what makes answers unreliable."],
    arch: ["02", "Cloud architecture & migration", "The architecture is the constraint; get a target state and a migration sequence before adding work on top."],
    ops: ["05", "Managed cloud & AI operations", "Ownership and visibility are missing — nothing is measured or costed, so problems surface late."],
    gov: ["01", "AI strategy & readiness", "Approval and review paths are undefined, which is what stalls pilots after they demo well."]
  };

  var diag = {
    index: 0,
    answers: new Array(QUESTIONS.length).fill(null),
    started: false
  };

  var diagIntro = $("#diag-intro");
  var diagQuiz = $("#diag-quiz");
  var diagResult = $("#diag-result");

  function showState(which) {
    if (diagIntro) diagIntro.hidden = which !== "intro";
    if (diagQuiz) diagQuiz.hidden = which !== "quiz";
    if (diagResult) diagResult.hidden = which !== "result";
  }

  function buildOptions() {
    var wrap = $("#diag-options");
    var q = QUESTIONS[diag.index];
    if (!wrap || !q) return;
    wrap.innerHTML = q.options.map(function (opt, i) {
      var id = "dq-" + diag.index + "-" + i;
      return '<label class="opt" for="' + id + '">' +
        '<input type="radio" name="diag-q" id="' + id + '" value="' + i + '"' +
        (diag.answers[diag.index] === i ? " checked" : "") + ">" +
        '<span class="opt-mark" aria-hidden="true"></span>' +
        '<span>' + esc(opt) + "</span></label>";
    }).join("");
  }

  function renderQuestion() {
    var q = QUESTIONS[diag.index];
    if (!q) return;
    var count = $("#diag-count");
    var dim = $("#diag-dim");
    var bar = $("#diag-bar");
    var question = $("#diag-question");
    var back = $("#diag-back");
    var next = $("#diag-next");

    if (count) count.textContent = "Question " + (diag.index + 1) + " of " + QUESTIONS.length;
    if (dim) dim.textContent = DIMS[q.dim].label;
    if (bar) bar.style.width = Math.round((diag.index / QUESTIONS.length) * 100) + "%";
    if (question) question.textContent = q.q;
    if (back) back.disabled = diag.index === 0;
    if (next) next.disabled = diag.answers[diag.index] === null;
    if (next) next.textContent = diag.index === QUESTIONS.length - 1 ? "See my result" : "Next";

    buildOptions();
  }

  function answer(i) {
    diag.answers[diag.index] = i;
    var next = $("#diag-next");
    if (next) next.disabled = false;
    if ($("#diag-bar")) {
      $("#diag-bar").style.width = Math.round(((diag.index + 1) / QUESTIONS.length) * 100) + "%";
    }
  }

  function submitDiag() {
    var score = 0;
    var totals = { data: 0, arch: 0, ops: 0, gov: 0 };
    diag.answers.forEach(function (a, i) {
      if (typeof a === "number") {
        score += a;
        totals[QUESTIONS[i].dim] += a;
      }
    });
    var pct = Math.round((score / (QUESTIONS.length * 3)) * 100);
    var band = BANDS.filter(function (b) { return pct >= b.min; }).pop();

    var dims = Object.keys(DIMS).map(function (key) {
      return { key: key, label: DIMS[key].label, score: totals[key], max: 6 };
    });

    var ranked = dims.slice().sort(function (a, b) { return a.score - b.score; });
    var picks = ranked.slice(0, 2).map(function (d) {
      return { id: DIM_SERVICE[d.key][0], name: DIM_SERVICE[d.key][1], why: DIM_SERVICE[d.key][2] };
    });
    if (pct >= 70) {
      picks.push({ id: "03", name: "AI application build", why: "You have a working base — now pick one specific task and prove it on real examples." });
    }

    var result = {
      score: pct,
      band: band.name,
      blurb: band.blurb,
      dims: dims,
      picks: picks
    };

    try {
      localStorage.setItem("ironwood.diagnostic.v1", JSON.stringify(Object.assign({ date: new Date().toISOString() }, result)));
    } catch (e) { /* storage unavailable — result still works */ }

    showResult(result);
  }

  function showResult(result) {
    showState("result");

    var scoreEl = $("#result-score");
    if (scoreEl) scoreEl.textContent = result.score;
    var bandEl = $("#result-band-label");
    if (bandEl) bandEl.textContent = "Your result · " + result.band;
    if ($("#result-score-label")) $("#result-score-label").textContent = result.score + "/100";
    $("#result-band").textContent = result.band;
    $("#result-blurb").textContent = result.blurb;

    var dimsWrap = $("#result-dims");
    if (dimsWrap) {
      dimsWrap.innerHTML = result.dims.map(function (d) {
        var pct = Math.round((d.score / d.max) * 100);
        return '<div class="dim-row">' +
          '<span class="dim-name">' + esc(DIMS[d.key].short) + "</span>" +
          '<span class="dim-track"><span class="dim-fill" data-w="' + pct + '%"></span></span>' +
          '<span class="dim-val">' + d.score + "/6</span>" +
          "</div>";
      }).join("");
      requestAnimationFrame(function () {
        $$(".dim-fill", dimsWrap).forEach(function (fill) {
          fill.style.width = fill.getAttribute("data-w");
        });
      });
    }

    var picksWrap = $("#result-next-list");
    if (picksWrap) {
      picksWrap.innerHTML = result.picks.map(function (p) {
        return "<li><b>" + esc(p.name) + "</b> — " + esc(p.why) + "</li>";
      }).join("");
    }

    var saved = $("#diag-saved");
    if (saved) saved.hidden = true;
  }

  if ($("#diag-start")) {
    $("#diag-start").addEventListener("click", function () {
      diag.index = 0;
      diag.answers = new Array(QUESTIONS.length).fill(null);
      showState("quiz");
      renderQuestion();
      var first = $(".opt input", diagQuiz);
      if (first && first.focus) first.focus({ preventScroll: true });
    });
  }

  $("#diag-back") && $("#diag-back").addEventListener("click", function () {
    if (diag.index === 0) return;
    diag.index -= 1;
    renderQuestion();
  });

  $("#diag-next") && $("#diag-next").addEventListener("click", function () {
    if (diag.index >= QUESTIONS.length - 1) {
      submitDiag();
      return;
    }
    diag.index += 1;
    renderQuestion();
  });

  if ($("#diag-options")) {
    $("#diag-options").addEventListener("change", function (e) {
      if (e.target && e.target.name === "diag-q") answer(Number(e.target.value));
    });
  }

  if ($("#result-again")) {
    $("#result-again").addEventListener("click", function () {
      diag.index = 0;
      showState("quiz");
      renderQuestion();
      var first = $(".opt input", diagQuiz);
      if (first && first.focus) first.focus({ preventScroll: true });
    });
  }

  function diagnosticText() {
    var last = null;
    try { last = JSON.parse(localStorage.getItem("ironwood.diagnostic.v1") || "null"); } catch (e) { last = null; }
    if (!last) return "";
    var lines = last.dims.map(function (d) {
      return "  " + DIMS[d.key].short + ": " + d.score + "/6";
    });
    return "Ironwood diagnostic — " + last.score + "/100 (" + last.band + ")\n" +
      lines.join("\n") + "\n\nStart with:\n" +
      last.picks.map(function (p, i) { return "  " + (i + 1) + ". " + p.name; }).join("\n") +
      "\n\nSelf-assessment only — not an audit.";
  }

  if ($("#result-email")) {
    $("#result-email").addEventListener("click", function () {
      var text = diagnosticText();
      if (!text) { toast("Run the diagnostic first to build a result."); return; }
      window.location.href = "mailto:henrimetty@yahoo.com?subject=" + encodeURIComponent("My Ironwood diagnostic") +
        "&body=" + encodeURIComponent(text);
    });
  }

  if ($("#result-discuss")) {
    $("#result-discuss").addEventListener("click", function () {
      var last = null;
      try { last = JSON.parse(localStorage.getItem("ironwood.diagnostic.v1") || "null"); } catch (e) { last = null; }
      if (!last || !last.picks || !last.picks.length) { toast("Run the diagnostic first."); return; }

      var first = last.picks[0].name;
      if (serviceSelect) {
        var opt = Array.prototype.slice.call(serviceSelect.options).filter(function (o) {
          return o.value === first;
        })[0];
        if (opt) serviceSelect.value = first;
      }

      var dims = last.dims.map(function (d) { return DIMS[d.key].short + " " + d.score + "/6"; }).join(" · ");
      $("#f-message").value =
        "Hi — I just ran your diagnostic and scored " + last.score + "/100 (" + last.band + ").\n" +
        "Dimensions: " + dims + ".\n\nStart with: " + last.picks.map(function (p) { return p.name; }).join(", ") + ".\n\n" +
        last.blurb + "\n\nA few questions: what does your current stack look like, and what would you like to be true in six months?";
      scrollToEl($("#contact"));
      setTimeout(function () { $("#f-message").focus({ preventScroll: true }); }, 700);
      toast("Draft ready — add a sentence or two and send.");
    });
  }

  /* restore last result, if any */
  (function restore() {
    var saved = $("#diag-saved");
    if (!saved) return;
    var last = null;
    try { last = JSON.parse(localStorage.getItem("ironwood.diagnostic.v1") || "null"); } catch (e) { last = null; }
    if (!last || !last.score) return;
    var d = new Date(last.date || Date.now());
    var when = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    saved.innerHTML = "Your last result: <strong>" + last.score + "/100 (" + esc(last.band) + ")</strong> · " + when +
      ' <button type="button" class="text-btn" id="view-last" style="margin-top:10px">View result</button>';
    var btn = $("#view-last");
    if (btn) btn.addEventListener("click", function () { showResult(last); });
    saved.hidden = false;
  })();

  /* ---------------------------------------------------------------- cost calculator */
  var cWorkloads = $("#c-workloads");
  var cIdle = $("#c-idle");
  var cRegion = $("#c-region");
  var cAI = $("#c-ai");

  var money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  function calcCost() {
    if (!cWorkloads) return;
    var workloads = Number(cWorkloads.value);
    var idle = Number(cIdle.value);
    var region = Number(cRegion.value);
    var aiSpend = Number(cAI.value);

    var runRate = workloads * 380;
    var idleWaste = runRate * (idle / 100);
    var regionPremium = runRate * 0.1 * (region / 100);
    var aiOpt = aiSpend * 0.2;
    var headroom = idleWaste + regionPremium + aiOpt;
    var total = runRate + aiSpend;
    var pct = total > 0 ? (headroom / total) * 100 : 0;

    $("#c-workloads-out").textContent = workloads;
    $("#c-idle-out").textContent = idle + "%";
    $("#c-region-out").textContent = region + "%";
    $("#c-ai-out").textContent = money.format(aiSpend);

    [cWorkloads, cIdle, cRegion, cAI].forEach(function (el) {
      var min = Number(el.min), max = Number(el.max), val = Number(el.value);
      var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
      el.style.setProperty("--p", pct + "%");
    });

    $("#o-runrate").textContent = money.format(runRate);
    $("#o-ai").textContent = money.format(aiSpend);
    $("#o-total").textContent = money.format(total);
    $("#o-headroom").textContent = money.format(headroom);
    $("#o-headroom-pct").textContent = pct.toFixed(1) + "% of total";

    $("#calc-break").innerHTML =
      '<div class="break-line"><span>Idle waste — <b>' + idle + '%</b> of run-rate</span><span>' + money.format(idleWaste) + "</span></div>" +
      '<div class="break-line"><span>Region concentration — <b>' + region + '%</b> × 10%</span><span>' + money.format(regionPremium) + "</span></div>" +
      '<div class="break-line"><span>AI optimization — <b>20%</b> of AI spend</span><span>' + money.format(aiOpt) + "</span></div>";
  }

  [cWorkloads, cIdle, cRegion, cAI].forEach(function (el) {
    if (el) el.addEventListener("input", calcCost);
  });
  calcCost();

  function costSummary() {
    var workloads = Number(cWorkloads.value);
    var idle = Number(cIdle.value);
    var region = Number(cRegion.value);
    var aiSpend = Number(cAI.value);
    var runRate = workloads * 380;
    var headroom = runRate * (idle / 100) + runRate * 0.1 * (region / 100) + aiSpend * 0.2;
    return [
      "Ironwood cost scenario",
      "Workloads: " + workloads,
      "Idle share: " + idle + "%",
      "Single-region concentration: " + region + "%",
      "AI spend per month: " + money.format(aiSpend),
      "Indicative run-rate: " + money.format(runRate),
      "Indicative total: " + money.format(runRate + aiSpend),
      "Indicative headroom: " + money.format(headroom) + " (" + (runRate + aiSpend > 0 ? ((headroom / (runRate + aiSpend)) * 100).toFixed(1) : "0.0") + "%)",
      "",
      "Illustrative arithmetic only — not a quote. Run-rate assumes a $380/month blended figure per workload."
    ].join("\n");
  }

  if ($("#copy-cost")) {
    $("#copy-cost").addEventListener("click", function () {
      var text = costSummary();
      var done = function () { toast("Scenario copied to your clipboard."); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      } else {
        fallbackCopy(text);
        done();
      }
    });
  }

  if ($("#email-cost")) {
    $("#email-cost").addEventListener("click", function () {
      window.location.href = "mailto:henrimetty@yahoo.com?subject=" + encodeURIComponent("Cost scenario") +
        "&body=" + encodeURIComponent(costSummary());
    });
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* noop */ }
    document.body.removeChild(ta);
  }

  /* ---------------------------------------------------------------- contact form */
  var form = $("#contact-form");
  var success = $("#form-success");
  var summary = $("#success-summary");
  var lastData = null;

  function setErr(input, message) {
    var err = document.getElementById(input.id + "-err");
    if (err) err.textContent = message;
    if (message) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
  }

  function validateField(input, test, message) {
    var value = (input.value || "").trim();
    var ok = test(value);
    setErr(input, ok ? "" : message);
    return ok;
  }

  if (form) {
    var fields = [
      { input: $("#f-name"), test: function (v) { return v.length >= 2; }, msg: "Please enter your name." },
      { input: $("#f-email"), test: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }, msg: "Enter a valid email address." },
      { input: $("#f-message"), test: function (v) { return v.length >= 20; }, msg: "A little more detail helps — at least 20 characters." }
    ];

    fields.forEach(function (f) {
      if (!f.input) return;
      f.input.addEventListener("blur", function () {
        if (f.input.value.trim() !== "") validateField(f.input, f.test, f.msg);
      });
      f.input.addEventListener("input", function () {
        if (f.input.getAttribute("aria-invalid") === "true") validateField(f.input, f.test, f.msg);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true;
      fields.forEach(function (f) {
        if (!validateField(f.input, f.test, f.msg)) ok = false;
      });
      if (!ok) {
        var first = fields.filter(function (f) { return f.input && f.input.getAttribute("aria-invalid") === "true"; })[0];
        if (first && first.input) first.input.focus();
        toast("A couple of fields need attention.");
        return;
      }

      lastData = {
        name: $("#f-name").value.trim(),
        email: $("#f-email").value.trim(),
        company: $("#f-company").value.trim(),
        service: $("#f-service").value,
        timeline: $("#f-timeline").value,
        budget: $("#f-budget").value,
        message: $("#f-message").value.trim()
      };

      if (summary) {
        var rows = [
          ["Name", lastData.name],
          ["Email", lastData.email],
          ["Company", lastData.company || "—"],
          ["Service", lastData.service || "—"],
          ["Timing", lastData.timeline],
          ["Budget", lastData.budget],
          ["Message", lastData.message]
        ];
        summary.innerHTML = rows.map(function (r) {
          return '<div class="sum-row"><span>' + esc(r[0]) + "</span><p>" + esc(r[1]) + "</p></div>";
        }).join("");
      }

      form.hidden = true;
      if (success) success.hidden = false;
      if (success) success.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "center" });
    });

    $("#open-email") && $("#open-email").addEventListener("click", function () {
      if (!lastData) return;
      var body = [
        "Name: " + lastData.name,
        "Email: " + lastData.email,
        "Company: " + (lastData.company || "—"),
        "Service: " + (lastData.service || "—"),
        "Timing: " + lastData.timeline,
        "Budget: " + lastData.budget,
        "",
        lastData.message
      ].join("\n");
      window.location.href = "mailto:henrimetty@yahoo.com?subject=" + encodeURIComponent("Website enquiry — " + lastData.name) +
        "&body=" + encodeURIComponent(body);
    });

    $("#copy-summary") && $("#copy-summary").addEventListener("click", function () {
      if (!lastData) return;
      var text = Object.keys(lastData).map(function (k) { return k + ": " + lastData[k]; }).join("\n");
      var done = function () { toast("Summary copied to your clipboard."); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      } else {
        fallbackCopy(text);
        done();
      }
    });

    $("#edit-form") && $("#edit-form").addEventListener("click", function () {
      if (success) success.hidden = true;
      if (form) form.hidden = false;
      var name = $("#f-name");
      if (name) name.focus();
    });
  }

  /* ---------------------------------------------------------------- chat assistant */
  var chatPanel = $("#chat-panel");
  var chatFab = $("#chat-fab");
  var chatLog = $("#chat-log");
  var chatForm = $("#chat-form");
  var chatInput = $("#chat-input");
  var chatOpen = false;

  var ACTIONS = {
    services: { fn: function () { scrollToEl($("#services")); } },
    diagnostic: { fn: function () { scrollToEl($("#diagnostic")); } },
    costs: { fn: function () { scrollToEl($("#costs")); } },
    approach: { fn: function () { scrollToEl($("#approach")); } },
    about: { fn: function () { scrollToEl($("#about")); } },
    contact: { fn: function () { scrollToEl($("#contact")); } },
    pricing: { fn: function () { scrollToEl($("#costs")); } }
  };

  function openServiceAndScroll(num) {
    var btn = document.querySelector('.svc-head[data-svc="' + num + '"]');
    if (!btn) return;
    setService(true, btn);
    scrollToEl(btn);
  }

  var INTENTS = [
    {
      re: /what do you do|what do you offer|services|what can you do|offerings|what do you help/i,
      text: "I'm an AI and cloud consulting practice for mid-market companies. Five areas: strategy and readiness, cloud architecture and migration, AI application build, data and integration work, and managed operations. Each one lists scope, deliverables, and a typical timeline.",
      qr: [
        { label: "See all services", action: "services" },
        { label: "Run the diagnostic", action: "diagnostic" }
      ]
    },
    {
      re: /\bai\b|artificial intelligence|llm|agent|rag|prompt|model|chatbot/i,
      text: "AI work usually starts narrow: one task, a way to tell whether the answer is right, and a human decision point where it matters. I'd start with a readiness review, then build the smallest end-to-end version and evaluate it on real examples before it reaches customers.",
      qr: [
        { label: "AI application build", action: "svc:03" },
        { label: "Readiness review", action: "svc:01" },
        { label: "Run the diagnostic", action: "diagnostic" }
      ]
    },
    {
      re: /cloud|\baws\b|\bazure\b|migrat|infrastructure|hosting|landing zone/i,
      text: "That's the architecture and migration work: target architecture, landing zone and guardrails, and a migration sequenced in reversible waves. If the bill is the problem, the cost scenario is a quick way to frame the arithmetic before you bring real billing data.",
      qr: [
        { label: "Cloud & migration", action: "svc:02" },
        { label: "Cost scenario", action: "costs" }
      ]
    },
    {
      re: /integrat|\bapi\b|legacy|data|mainframe|\bsql\b|\berp\b|system/i,
      text: "Most mid-market integration problems are plumbing, not strategy. I map how data actually moves, separate the irreplaceable from the accidental, and replace fragile paths one at a time with a contract and a test.",
      qr: [
        { label: "Data & integration", action: "svc:04" },
        { label: "Run the diagnostic", action: "diagnostic" }
      ]
    },
    {
      re: /price|pricing|cost|how much|quote|\bfee\b|\brate|charges?\b/i,
      text: "Pricing follows scope: a fixed-fee diagnostic (2–3 weeks), capped builds (6–12 weeks), or a monthly operating retainer. I don't quote before I understand the problem — that's how you get a number that means something. The cost scenario is illustrative arithmetic, not a quote.",
      qr: [
        { label: "Cost scenario", action: "costs" },
        { label: "Talk to me", action: "contact" }
      ]
    },
    {
      re: /how do you start|how (do|can) you (begin|start)|process|first step|engage|onboard|how would you/i,
      text: "Start with the diagnostic, or a short call if you already know the problem. Either way you leave with a scope in writing: the problem, the boundary, what success measures, and what we're deliberately not doing.",
      qr: [
        { label: "Open the diagnostic", action: "diagnostic" },
        { label: "How we work", action: "approach" }
      ]
    },
    {
      re: /how long|timeline|weeks|months|duration/i,
      text: "Typical ranges: a diagnostic takes 2–3 weeks, a build 4–12 weeks depending on scope, and operations run monthly. A real schedule comes from the written scope, not from a general answer.",
      qr: [
        { label: "How we work", action: "approach" },
        { label: "Talk to me", action: "contact" }
      ]
    },
    {
      re: /security|compliance|hipaa|pci|gdpr|soc 2|cyber|data protection|privacy/i,
      text: "Security and compliance are design constraints from the first session — identity, network, data handling, and logging. If you work to a framework like SOC 2, HIPAA, or PCI, we build to it and say plainly where we can't.",
      qr: [
        { label: "Talk to me", action: "contact" },
        { label: "How we work", action: "approach" }
      ]
    },
    {
      re: /manage|maintain|retainer|support|monitor|operate|running|on-?call/i,
      text: "That's the managed operations piece: monitoring with a real escalation path, cost and reliability review, runbooks, and a named point of contact. Month to month, scoped in writing.",
      qr: [
        { label: "Managed operations", action: "svc:05" },
        { label: "Talk to me", action: "contact" }
      ]
    },
    {
      re: /assessment|diagnostic|readiness|audit/i,
      text: "The diagnostic is eight questions across data, architecture, operations, and governance — about three minutes, entirely in your browser. It gives you a score, which layer is holding you back, and two places to start.",
      qr: [
        { label: "Open the diagnostic", action: "diagnostic" },
        { label: "What you get", action: "approach" }
      ]
    },
    {
      re: /contact|human|person|call|email|hire|representative|talk to someone|speak to/i,
      text: "You can reach me directly at henrimetty@yahoo.com or (404) 989-3336, Monday to Friday, 9–5 ET. Or use the form and I'll reply there — it opens your mail app with the details ready.",
      qr: [
        { label: "Open the contact form", action: "contact" },
        { label: "Copy my email", action: "copyemail" }
      ]
    },
    {
      re: /thank|thanks|appreciate/i,
      text: "Glad to help. When you're ready, the diagnostic is the fastest next step — about three minutes.",
      qr: [
        { label: "Run the diagnostic", action: "diagnostic" }
      ]
    },
    {
      re: /^(bye|goodbye|see you|night)\b/i,
      text: "Good luck with it — and reach out if the scope gets clearer.",
      qr: []
    }
  ];

  function addMessage(who, text, qr) {
    if (!chatLog) return;
    var row = document.createElement("div");
    row.className = "msg " + (who === "me" ? "me" : "cc");

    var bubble = document.createElement("div");
    bubble.textContent = text;
    row.appendChild(bubble);

    if (qr && qr.length) {
      var qrWrap = document.createElement("div");
      qrWrap.className = "qrrow";
      qr.forEach(function (q) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "qr";
        b.textContent = q.label;
        b.addEventListener("click", function () {
          if (q.action) handleAction(q.action);
          else send(q.label);
        });
        qrWrap.appendChild(b);
      });
      row.appendChild(qrWrap);
    }

    chatLog.appendChild(row);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function typing() {
    var row = document.createElement("div");
    row.className = "msg cc";
    row.setAttribute("aria-hidden", "true");
    row.innerHTML = '<div class="typing"><i></i><i></i><i></i></div>';
    chatLog.appendChild(row);
    chatLog.scrollTop = chatLog.scrollHeight;
    return row;
  }

  function handleAction(action) {
    if (action.indexOf("svc:") === 0) {
      openServiceAndScroll(action.slice(4));
    } else if (ACTIONS[action]) {
      ACTIONS[action].fn();
    } else if (action === "copyemail") {
      var email = "henrimetty@yahoo.com";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(function () { toast("Email address copied."); });
      } else {
        toast(email);
      }
    }
  }

  function send(text) {
    var value = (text !== undefined ? text : (chatInput ? chatInput.value : "")).trim();
    if (!value) return;
    if (chatInput) chatInput.value = "";
    addMessage("me", value);
    var t = typing();

    var lower = value.toLowerCase();
    var hit = null;
    for (var i = 0; i < INTENTS.length; i++) {
      if (INTENTS[i].re.test(lower)) { hit = INTENTS[i]; break; }
    }
    var reply = hit || {
      text: "I can help with services, how we start, pricing shape, security, or operations — or point you to the diagnostic, which takes about three minutes. What's closest?",
      qr: [
        { label: "Services", action: "services" },
        { label: "Diagnostic", action: "diagnostic" },
        { label: "Talk to me", action: "contact" }
      ]
    };

    setTimeout(function () {
      if (t && t.parentNode) t.parentNode.removeChild(t);
      addMessage("cc", reply.text, reply.qr);
    }, prefersReduced ? 60 : 650 + Math.min(450, reply.text.length * 4));
  }

  function openChat() {
    if (!chatPanel) return;
    chatOpen = true;
    chatPanel.classList.add("is-open");
    chatPanel.setAttribute("aria-hidden", "false");
    if (chatFab) chatFab.classList.add("is-open");
    if (chatFab) chatFab.setAttribute("aria-expanded", "true");
    if (chatLog && chatLog.children.length === 0) {
      addMessage("cc", "Hi — I can point you to the right part of the site, or help you get started. I don't quote or diagnose; the three-minute diagnostic is better for that.", [
        { label: "What do you do?", action: "services" },
        { label: "How do you start?", action: "approach" },
        { label: "Pricing", action: "pricing" },
        { label: "Talk to a human", action: "contact" }
      ]);
    }
    setTimeout(function () { if (chatInput) chatInput.focus({ preventScroll: true }); }, 120);
  }

  function closeChat() {
    if (!chatPanel) return;
    chatOpen = false;
    chatPanel.classList.remove("is-open");
    chatPanel.setAttribute("aria-hidden", "true");
    if (chatFab) chatFab.classList.remove("is-open");
    if (chatFab) chatFab.setAttribute("aria-expanded", "false");
    if (chatFab) chatFab.focus({ preventScroll: true });
  }

  if (chatFab && chatPanel) {
    chatFab.addEventListener("click", function () { chatOpen ? closeChat() : openChat(); });
    $("#chat-close") && $("#chat-close").addEventListener("click", closeChat);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && chatOpen) closeChat();
    });
  }

  if (chatForm) {
    chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      send();
    });
  }

  /* ---------------------------------------------------------------- init */
  var year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  onScroll();
})();