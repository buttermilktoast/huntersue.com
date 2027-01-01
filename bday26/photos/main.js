// Hunter's party photos: picked in the MerryRoll app, kept in MerryRoll's private storage, shown here.
// Nothing about the album is in this public repo. The API hands it over once the code is right.
import { ALBUM, API } from "./config.js";
import { openLocked, reloadWhenStale } from "./code-entry.js";
import { createProject } from "./project.js";
import { showCards } from "./cards.js";

const panel = document.getElementById("status-panel");

/** Says something where the cards would be. The Poké Ball stops wobbling: nothing is loading any more. */
function say(text) {
  document.getElementById("page-status").textContent = text;
  document.getElementById("ball").classList.remove("wobble");
  panel.hidden = false;
}

async function loadAlbum() {
  const endpoint = `${API}/project-card/${ALBUM}`;
  const response = await fetch(endpoint);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not load the album (${response.status}).`);
  const data = await response.json();
  if (!data.locked) return data;
  const opened = await openLocked(endpoint, ALBUM);
  reloadWhenStale();
  return opened;
}

async function start() {
  // ?demo shows a painted party, for trying out changes without the code.
  const sample = new URLSearchParams(location.search).has("demo");
  if (!sample && !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(ALBUM)) { say("The photos aren’t up yet. Check back soon!"); return; }
  const data = sample ? await (await import("./demo.js")).demo() : await loadAlbum();
  if (!data) { say("This album isn’t available."); return; }
  const project = createProject(data, { historyKey: sample ? undefined : `merryroll-viewed:${ALBUM}` });
  if (!project.photos.length) { say("There are no photos yet."); return; }
  showCards(document.getElementById("dex"), project);
  panel.hidden = true;
}

start().catch((error) => {
  console.error("The page could not load.", error);
  say("The photos could not load. Refresh to try again.");
});
