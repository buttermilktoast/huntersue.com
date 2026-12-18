(() => {
  const SHOW_PREVIEW = true;
  const API = window.RSVP_API;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const code = (params.get("c") || "").trim().toUpperCase();
  const preview = SHOW_PREVIEW && !code && params.get("view") !== "code";
  let invite = null;

  const states = ["loading", "enter", "invite"];
  const show = (id) => states.forEach((s) => ($(s).hidden = s !== id));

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
    $("enter-msg").textContent = msg || "Trainer, enter the code from your invite card.";
    $("back-to-preview").hidden = !SHOW_PREVIEW;
    show("enter");
  }

  // ---- Event details ----
  const DETAIL_LABELS = [
    ["date", "When"], ["time", "Time"], ["place", "Meet at"], ["address", "Address"],
    ["dropoff", "Parents"], ["bring", "Bring"], ["rsvpBy", "RSVP by"], ["contact", "Questions"],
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
      const sms = key === "contact" && /^Text .+ @ (\d{3}\.\d{3}\.\d{4})$/.exec(ev.contact);
      if (sms) {
        const a = document.createElement("a");
        a.href = "sms:+1" + sms[1].replaceAll(".", "");
        a.textContent = ev.contact;
        dd.append(a);
      } else if (key === "address" && typeof ev.mapUrl === "string" && ev.mapUrl.startsWith("https://")) {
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

  function syncEmail() {
    const saved = !!invite.hasEmail;
    $("saved-email").hidden = !saved;
    form.email.disabled = saved && form.useSavedEmail.checked;
    $("email-field").hidden = form.email.disabled;
    $("email-hint").textContent = saved
      ? "Enter a new address or leave blank to remove the saved address when you update."
      : preview ? "Preview only. No email will be sent."
      : "We’ll save this address to confirm your RSVP and any changes.";
  }

  form.addEventListener("change", (e) => {
    if (e.target.name === "going") goingFields.hidden = e.target.value !== "yes";
    if (e.target.name === "useSavedEmail") syncEmail();
  });

  function showStatus(r, confirmation) {
    const el = $("status");
    el.hidden = false;
    el.classList.toggle("no", !r.going);
    const when = new Date(r.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    if (r.going) {
      const bits = [];
      if (r.adults) bits.push(`${r.adults} grown-up${r.adults > 1 ? "s" : ""}`);
      if (r.siblings) bits.push(`${r.siblings} sibling${r.siblings > 1 ? "s" : ""}`);
      el.textContent = `✅ Trainer ${invite.kid} joined Hunter's team!${bits.length ? " (+ " + bits.join(", ") + ")" : ""} Updated ${when}. You can change it below anytime.`;
    } else {
      el.textContent = `We'll miss you, Trainer! Updated ${when}. If plans change, update it below.`;
    }
    if (confirmation === "sent") el.textContent += " Check your inbox for a confirmation.";
    if (confirmation === "limited") el.textContent += " Your RSVP is saved. We skipped a repeat email.";
    if (confirmation === "failed") el.textContent += " Your RSVP is saved, but we couldn't send the confirmation email.";
  }

  function prefill(r) {
    form.going.value = r.going ? "yes" : "no";
    goingFields.hidden = !r.going;
    form.adults.value = String(r.adults ?? 0);
    form.siblings.value = String(r.siblings ?? 0);
    for (const k of ["parent", "phone", "note"]) form[k].value = r[k] || "";
    $("submit-btn").textContent = "Update RSVP";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (preview) {
      $("preview-status").hidden = false;
      $("preview-status").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const btn = $("submit-btn"), err = $("form-error");
    err.hidden = true;
    btn.disabled = true;
    const going = form.going.value === "yes";
    const body = {
      c: code, going,
      adults: Number(form.adults.value),
      siblings: invite.siblingsOk ? Number(form.siblings.value) : 0,
      parent: form.parent.value,
      phone: form.phone.value,
      email: form.email.disabled ? "" : form.email.value.trim(),
      clearEmail: !!invite.hasEmail && !form.useSavedEmail.checked && !form.email.value.trim(),
      note: form.note.value,
    };
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const { rsvp, hasEmail, confirmation, error } = await res.json();
      if (error === "bad_email") {
        err.hidden = false;
        err.textContent = "Check your email address or leave it blank to RSVP without a confirmation.";
        form.email.focus();
        return;
      }
      if (!res.ok || !rsvp) throw new Error(res.status);
      invite.hasEmail = hasEmail;
      form.email.value = "";
      form.useSavedEmail.checked = true;
      syncEmail();
      showStatus(rsvp, confirmation);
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
    document.querySelectorAll(".kid").forEach((el) => (el.textContent = invite.kid));
    $("siblings-field").hidden = !invite.siblingsOk;
    syncEmail();
    renderDetails(invite.event);
    if (invite.rsvp) { prefill(invite.rsvp); showStatus(invite.rsvp); }
    show("invite");
  }

  async function load() {
    if (preview) {
      try {
        invite = (await import("./preview.js")).default;
      } catch {
        return askForCode();
      }
      $("preview-flag").hidden = false;
      $("submit-btn").textContent = "Preview RSVP";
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

  load();
})();
