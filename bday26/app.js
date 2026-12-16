(() => {
  const API = window.RSVP_API;
  const $ = (id) => document.getElementById(id);
  const states = ["loading", "enter", "invite"];
  const show = (id) => states.forEach((s) => ($(s).hidden = s !== id));

  const params = new URLSearchParams(location.search);
  const code = (params.get("c") || "").trim().toUpperCase();
  let invite = null;

  // ---- Code entry (no code in the link, or a bad one) ----
  $("code-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const c = $("code-input").value.trim().toUpperCase();
    if (c) location.search = "?c=" + encodeURIComponent(c);
  });

  function askForCode(msg) {
    if (msg) $("enter-msg").textContent = msg;
    show("enter");
    $("code-input").focus();
  }

  // ---- Event details (from the API, so they aren't in the public page) ----
  const DETAIL_LABELS = [
    ["date", "When"], ["time", "Time"], ["place", "Where"], ["address", "Address"],
    ["bring", "Bring"], ["rsvpBy", "RSVP by"], ["contact", "Questions"],
  ];
  function renderDetails(ev) {
    const dl = $("details");
    dl.replaceChildren();
    if (!ev) return;
    for (const [key, label] of DETAIL_LABELS) {
      if (!ev[key]) continue;
      const dt = document.createElement("dt");
      dt.textContent = label;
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
      el.textContent = `✅ You're on the list! ${invite.kid}${bits.length ? " + " + bits.join(", ") : ""}. (Updated ${when} — change it below anytime.)`;
    } else {
      el.textContent = `Got it — sorry you can't make it! (Updated ${when} — change it below if plans change.)`;
    }
  }

  function prefill(r) {
    form.going.value = r.going ? "yes" : "no";
    goingFields.hidden = !r.going;
    form.adults.value = String(r.adults ?? 1);
    form.siblings.value = String(r.siblings ?? 0);
    for (const k of ["allergies", "parent", "phone", "note"]) form[k].value = r[k] || "";
    $("submit-btn").textContent = "Update RSVP";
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
      const res = await fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(res.status);
      const { rsvp } = await res.json();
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
  async function load() {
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
    $("kid-name").textContent = invite.kid;
    document.querySelectorAll(".kid").forEach((el) => (el.textContent = invite.kid));
    $("siblings-field").hidden = !invite.siblingsOk;
    renderDetails(invite.event);
    if (invite.rsvp) { prefill(invite.rsvp); showStatus(invite.rsvp); }
    show("invite");
  }

  load();
})();
