(() => {
  // ---- Design picker: set SHOW_PICKER = false and DEFAULT_THEME once a design is chosen ----
  const SHOW_PICKER = true;
  const DEFAULT_THEME = "arcade";

  const API = window.RSVP_API;
  const ART = window.ART || {};
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const code = (params.get("c") || "").trim().toUpperCase();
  const preview = !code && SHOW_PICKER && params.get("view") !== "code";

  // ---- Per-theme wording ----
  const THEMES = {
    arcade: {
      label: "🕹️ Arcade",
      briefing: "MISSION BRIEFING",
      question: "Is {kid} ready to play?",
      yes: "▶ PLAYER JOINS",
      no: "✕ CAN'T PLAY",
      submit: "PRESS START",
      update: "SAVE GAME",
      enterMsg: "INSERT CODE TO CONTINUE",
      enterBtn: "START",
      joined: (k) => `PLAYER ${k.toUpperCase()} HAS JOINED!`,
      declined: "GAME OVER… we'll miss you!",
      labels: {},
    },
    blocks: {
      label: "🧊 Block World",
      briefing: "Game info",
      question: "Will {kid} join the game?",
      yes: "✔ Join game",
      no: "✕ Can't join",
      submit: "Join!",
      update: "Update RSVP",
      enterMsg: "Enter your join code from the card.",
      enterBtn: "Join",
      joined: (k) => `${k} joined the game!`,
      declined: "Aww, we'll miss you on the obby!",
      labels: { place: "Server" },
    },
    bricks: {
      label: "🧱 Brick Build",
      briefing: "Building instructions",
      question: "Can {kid} come build?",
      yes: "Count us in!",
      no: "Can't make it",
      submit: "Snap it in!",
      update: "Rebuild my RSVP",
      enterMsg: "Enter the code from your invite card.",
      enterBtn: "Open",
      joined: (k) => `${k} is on the build crew!`,
      declined: "Got it — we'll save you a brick next time!",
      labels: {},
    },
    hoops: {
      label: "🏀 Hoops",
      briefing: "Game day",
      question: "Is {kid} on the roster?",
      yes: "🏀 I'm in!",
      no: "Sitting this one out",
      submit: "Swish — send RSVP",
      update: "Update RSVP",
      enterMsg: "Enter the ticket code from your invite.",
      enterBtn: "Tip off",
      joined: (k) => `${k} made the roster!`,
      declined: "Got it — we'll miss you on the court!",
      labels: { date: "Game day", time: "Tip-off", place: "Arena" },
    },
    pokemon: {
      label: "⚡ Pokémon",
      briefing: "Party Pokédex",
      question: "Can Trainer {kid} join the party?",
      yes: "Count me in!",
      no: "Can't make it",
      submit: "Send RSVP",
      update: "Update RSVP",
      enterMsg: "Trainer, enter the code from your invite card.",
      enterBtn: "Go!",
      joined: (k) => `Trainer ${k} joined Hunter's team!`,
      declined: "We'll miss you, Trainer!",
      labels: { place: "Meet at" },
    },
  };

  let theme = THEMES[params.get("t")] ? params.get("t") : DEFAULT_THEME;
  let invite = null;
  let lastRsvp = null;
  let enterOverride = "";
  const T = () => THEMES[theme];
  const fill = (s) => s.replace(/\{kid\}/g, invite?.kid || "your kid");

  const states = ["loading", "enter", "invite"];
  const show = (id) => states.forEach((s) => ($(s).hidden = s !== id));

  // ---- Theme switching ----
  function applyTheme(name) {
    theme = name;
    document.body.dataset.theme = name;
    $("hero").replaceChildren($("hero-" + name).content.cloneNode(true));
    $("scene").replaceChildren($("scene-" + name).content.cloneNode(true));
    document.querySelectorAll("[data-art]").forEach((el) => {
      const draw = ART[el.dataset.art];
      if (draw) el.innerHTML = draw();
    });
    applyCopy();
    if (invite) renderDetails(invite.event);
    if (lastRsvp) showStatus(lastRsvp);
    document.querySelectorAll("#picker [data-theme]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.theme === name)));
    if (SHOW_PICKER) {
      $("picker").querySelector('[aria-pressed="true"]').scrollIntoView({ block: "nearest", inline: "nearest" });
      const u = new URL(location.href);
      u.searchParams.set("t", name);
      history.replaceState(null, "", u);
    }
  }

  function applyCopy() {
    document.querySelectorAll("[data-copy]").forEach((el) => {
      el.textContent = fill(T()[el.dataset.copy] || "");
    });
    document.querySelectorAll(".kid").forEach((el) => (el.textContent = invite?.kid || ""));
    $("submit-btn").textContent = lastRsvp ? T().update : T().submit;
    $("enter-msg").textContent = enterOverride || T().enterMsg;
  }

  function buildPicker() {
    if (!SHOW_PICKER) return;
    const nav = $("picker");
    const label = document.createElement("span");
    label.className = "picker-label";
    label.textContent = "Design:";
    nav.append(label);
    for (const [key, t] of Object.entries(THEMES)) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.theme = key;
      b.textContent = t.label;
      b.addEventListener("click", () => applyTheme(key));
      nav.append(b);
    }
    if (!code) {
      const views = document.createElement("span");
      views.className = "picker-views";
      for (const [view, text] of [["invite", "Invite"], ["code", "Code screen"]]) {
        const a = document.createElement("a");
        const u = new URL(location.href);
        u.searchParams.set("t", theme);
        if (view === "code") u.searchParams.set("view", "code"); else u.searchParams.delete("view");
        a.href = u.pathname + u.search;
        a.textContent = text;
        a.addEventListener("click", (e) => {
          e.preventDefault();
          const v = new URL(location.href);
          if (view === "code") v.searchParams.set("view", "code"); else v.searchParams.delete("view");
          location.href = v.pathname + v.search;
        });
        if ((view === "code") === !preview) a.setAttribute("aria-current", "page");
        views.append(a);
      }
      nav.append(views);
    }
    nav.hidden = false;
    document.body.classList.add("has-picker");
  }

  // ---- Code entry ----
  $("code-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const c = $("code-input").value.trim().toUpperCase();
    if (!c) return;
    const u = new URL(location.href);
    u.searchParams.set("c", c);
    u.searchParams.delete("view");
    location.href = u.pathname + u.search;
  });

  function askForCode(msg) {
    enterOverride = msg || "";
    applyCopy();
    show("enter");
  }

  // ---- Event details (from the API, so they aren't in the public page) ----
  const DETAIL_LABELS = [
    ["date", "When"], ["time", "Time"], ["place", "Where"], ["address", "Address"],
    ["dropoff", "Parents"], ["bring", "Bring"], ["rsvpBy", "RSVP by"], ["contact", "Questions"],
  ];
  function renderDetails(ev) {
    const dl = $("details");
    dl.replaceChildren();
    if (!ev) return;
    for (const [key, fallback] of DETAIL_LABELS) {
      if (!ev[key]) continue;
      const dt = document.createElement("dt");
      dt.textContent = T().labels[key] || fallback;
      const dd = document.createElement("dd");
      if (key === "address" && typeof ev.mapUrl === "string" && ev.mapUrl.startsWith("https://")) {
        const a = document.createElement("a");
        a.href = ev.mapUrl; a.target = "_blank"; a.rel = "noopener";
        a.textContent = ev[key];
        dd.append(a);
      } else {
        dd.textContent = ev[key];
      }
      dl.append(dt, dd);
    }
  }

  // ---- RSVP form ----
  const form = $("rsvp-form");
  const goingFields = $("going-fields");

  form.addEventListener("change", (e) => {
    if (e.target.name === "going") goingFields.hidden = e.target.value !== "yes";
  });

  function showStatus(r) {
    const el = $("status");
    el.hidden = false;
    el.classList.toggle("no", !r.going);
    const when = new Date(r.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    if (r.going) {
      const bits = [];
      if (r.adults) bits.push(`${r.adults} grown-up${r.adults > 1 ? "s" : ""}`);
      if (r.siblings) bits.push(`${r.siblings} sibling${r.siblings > 1 ? "s" : ""}`);
      el.textContent = `✅ ${T().joined(invite.kid)}${bits.length ? " (+ " + bits.join(", ") + ")" : ""} Updated ${when}. You can change it below anytime.`;
    } else {
      el.textContent = `${T().declined} Updated ${when}. If plans change, update it below.`;
    }
  }

  function prefill(r) {
    form.going.value = r.going ? "yes" : "no";
    goingFields.hidden = !r.going;
    form.adults.value = String(r.adults ?? 0);
    form.siblings.value = String(r.siblings ?? 0);
    for (const k of ["allergies", "parent", "phone", "note"]) form[k].value = r[k] || "";
    $("submit-btn").textContent = T().update;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("submit-btn"), err = $("form-error");
    err.hidden = true;
    btn.disabled = true;
    const going = form.going.value === "yes";
    const body = {
      c: code, going,
      adults: Number(form.adults.value),
      siblings: invite.siblingsOk ? Number(form.siblings.value) : 0,
      allergies: form.allergies.value,
      parent: form.parent.value,
      phone: form.phone.value,
      note: form.note.value,
    };
    try {
      let rsvp;
      if (preview) {
        // Preview never touches the real API.
        rsvp = { ...body, adults: going ? body.adults : 0, siblings: going ? body.siblings : 0, at: new Date().toISOString() };
        delete rsvp.c;
      } else {
        const res = await fetch(API, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(res.status);
        ({ rsvp } = await res.json());
      }
      lastRsvp = rsvp;
      showStatus(rsvp);
      prefill(rsvp);
      $("status").scrollIntoView({ behavior: "smooth", block: "center" });
    } catch {
      err.textContent = "Hmm, that didn't send. Please try again, or text us instead.";
      err.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  // ---- Boot ----
  function showInvite() {
    applyCopy();
    $("siblings-field").hidden = !invite.siblingsOk;
    renderDetails(invite.event);
    if (invite.rsvp) { lastRsvp = invite.rsvp; prefill(invite.rsvp); showStatus(invite.rsvp); }
    show("invite");
  }

  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = fail;
    document.head.append(s);
  });

  async function load() {
    if (preview) {
      try { await loadScript("preview.js"); } catch { return askForCode(); }
      invite = structuredClone(window.PREVIEW_INVITE);
      $("preview-flag").hidden = false;
      return showInvite();
    }
    if (!code) return askForCode();
    if (!API || API.includes("REPLACE_ME")) return askForCode("RSVPs aren't open yet — check back soon!");
    try {
      const res = await fetch(`${API}?c=${encodeURIComponent(code)}`);
      if (res.status === 404 || res.status === 400) return askForCode("We couldn't find that code — double-check your card.");
      if (!res.ok) throw new Error(res.status);
      invite = await res.json();
    } catch {
      return askForCode("Something went wrong loading your invite. Please try again in a bit.");
    }
    showInvite();
  }

  buildPicker();
  applyTheme(theme);
  load();
})();
