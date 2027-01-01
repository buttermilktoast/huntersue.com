// A private site's front door. The short code goes to the API in the request body, never in the address, so
// it stays out of history, logs and anything copied from the address bar. This browser remembers a code that
// worked, so guests type it once; a reset code fails and is forgotten.
const element = (id) => document.getElementById(id);
const store = {
  get: (key) => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } },
  set: (key, value) => { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* private window: asked again next visit */ } },
};

/** Resolves the album's `{ card, photos }` once a code opens it. */
export async function openLocked(endpoint, album) {
  const key = `merryroll-code:${album}`;
  const form = element("code-entry"), input = element("code-input"), problem = element("code-error"), button = element("code-submit");

  async function attempt(code) {
    const response = await fetch(endpoint, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }),
    });
    if (response.ok) { store.set(key, code); return { data: await response.json() }; }
    if (response.status === 401) { store.set(key, ""); return { error: "That code didn’t work. Check it and try again." }; }
    if (response.status === 429) return { error: "Too many tries on this album. Wait 15 minutes, then try again." };
    if (response.status === 404) return { error: "This album isn’t available any more." };
    return { error: "The album could not open. Try again in a moment." };
  }

  const saved = store.get(key);
  let first = saved ? await attempt(saved).catch(() => ({ error: "You seem to be offline. Try again." })) : {};
  if (first.data) return first.data;

  element("status-panel").hidden = true;
  form.hidden = false;
  problem.textContent = saved ? first.error.replace("That code didn’t work.", "The code for this album has changed.").replace("Check it and try again.", "Ask for the new one.") : "";
  input.focus();
  return new Promise((resolve) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      const code = input.value.toLowerCase().replace(/[\s-]/g, "");
      // Invite codes are five characters, so say which code this page wants.
      if (/^[a-z2-9]{5}$/.test(code)) { problem.textContent = "That looks like your invite code. The photos have their own code."; input.select(); return; }
      if (!/^[a-z0-9]{6,12}$/.test(code)) { problem.textContent = "Codes are 6 to 12 letters and numbers."; input.focus(); return; }
      button.disabled = true; problem.textContent = "";
      const { data, error } = await attempt(code).catch(() => ({ error: "You seem to be offline. Try again." }));
      button.disabled = false;
      if (error) { problem.textContent = error; input.select(); return; }
      input.blur();
      form.hidden = true;
      element("status-panel").hidden = false;
      resolve(data);
    });
  });
}

/** Private photo links last an hour. Coming back to a page left open longer loads fresh ones. */
export function reloadWhenStale(now = Date.now) {
  const loaded = now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && now() - loaded > 50 * 60 * 1000) location.reload();
  });
}
