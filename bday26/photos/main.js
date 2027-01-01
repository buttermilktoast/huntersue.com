// Hunter's party photos: picked in the MerryRoll app, kept in MerryRoll's private storage, shown here.
// Nothing about the album is in this public repo. The API hands it over once the code is right.
import { ALBUM, API } from "./config.js";
import { openLocked, reloadWhenStale } from "./code-entry.js";
import { createProject } from "./project.js";
import { mount } from "./balloons/index.js";

const scene = document.getElementById("scene-root");
const status = document.getElementById("page-status");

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
  if (!sample && !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(ALBUM)) { status.textContent = "The photos aren’t up yet. Check back soon!"; return; }
  const data = sample ? await (await import("./demo.js")).demo() : await loadAlbum();
  if (!data) { status.textContent = "This album isn’t available."; return; }
  const project = createProject(data, { sample, historyKey: sample ? undefined : `merryroll-viewed:${ALBUM}` });
  document.title = project.title;
  if (!project.photos.length && !project.card.front && !project.card.back) { status.textContent = "There are no photos yet."; return; }
  scene.hidden = false;
  mount(scene, project);
  status.hidden = true;
}

start().catch((error) => {
  console.error("The page could not load.", error);
  scene.hidden = true;
  status.hidden = false;
  status.textContent = "The photos could not load. Refresh to try again.";
});
