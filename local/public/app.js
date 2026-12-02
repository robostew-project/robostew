// SPDX-License-Identifier: Apache-2.0
import { overview, detail } from "./view.mjs";
const content = document.getElementById("content");
const status = document.getElementById("overall-state");
let generation = 0, hasRendered = false, overviewY = 0, returnHref = null;
function route() {
  const match = location.hash.match(/^#\/(robots|services|incidents)\/([a-z0-9-]{1,50})$/);
  return match ? { kind: match[1], id: match[2], endpoint: "/api/" + match[1] + "/" + match[2] } :
    location.hash && !["#/","#content"].includes(location.hash) ? { invalid: true } : { endpoint: "/api/snapshot" };
}
function focusKey() {
  const active = document.activeElement;
  if (!content.contains(active)) return null;
  return active.id ? { id: active.id } : active.getAttribute("data-focus-key") ?
    { key: active.getAttribute("data-focus-key") } : active.getAttribute("href") ? { href: active.getAttribute("href") } : null;
}
function restoreFocus(key) {
  if (!key) return;
  const element = key.id ? document.getElementById(key.id) :
    [...content.querySelectorAll("a")].find(x => key.key ? x.getAttribute("data-focus-key") === key.key : x.getAttribute("href") === key.href);
  element?.focus({ preventScroll: true });
}
function renderMessage(html, navigation = false) {
  const focused = focusKey();
  if (content.innerHTML !== html) content.innerHTML = html;
  hasRendered = true;
  if (navigation) document.getElementById("detail-title")?.focus({ preventScroll: true });
  else restoreFocus(focused);
}
async function refresh(navigation = false) {
  const currentRoute = route(), request = ++generation;
  if (currentRoute.invalid) {
    status.textContent = "Evidence unavailable";
    document.getElementById("overall-orb").classList.add("degraded");
    document.getElementById("last-updated").textContent = "Unknown view; no current evidence displayed";
    renderMessage('<section class="panel"><h2 tabindex="-1" id="detail-title">Evidence not available</h2><p>Unknown local view.</p><a href="#/">Back to overview</a></section>', navigation);
    return;
  }
  if (navigation || !hasRendered) renderMessage('<section class="panel" role="status"><a href="#/">Back to overview</a><p>Loading evidence…</p></section>');
  try {
    const response = await fetch(currentRoute.endpoint, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(2200) });
    if (request !== generation) return;
    if (response.status === 404) {
      renderMessage('<section class="panel" role="status"><h2 tabindex="-1" id="detail-title">Evidence no longer available</h2><p>This item is unknown or has expired from retained history.</p><a href="#/">Back to overview</a></section>', navigation);
      status.textContent = "Evidence unavailable";
      document.getElementById("overall-orb").classList.add("degraded");
      document.getElementById("last-updated").textContent = "Entity evidence is unavailable";
      return;
    }
    if (!response.ok) throw new Error("unavailable");
    const view = await response.json();
    if (request !== generation) return;
    const focused = focusKey();
    const next = currentRoute.kind ? detail(view,currentRoute.kind,currentRoute.id) : overview(view);
    if (next !== content.innerHTML) content.innerHTML = next;
    hasRendered = true;
    status.textContent = view.state;
    document.getElementById("overall-orb").classList.toggle("degraded",view.state !== "running");
    document.getElementById("last-updated").textContent = "Observed " + (view.freshness.ageSeconds ?? "—") + "s ago";
    if (navigation && currentRoute.kind) document.getElementById("detail-title")?.focus({ preventScroll: true });
    else if (navigation) { restoreFocus(returnHref ? { href: returnHref } : null); window.scrollTo(0,overviewY); }
    else restoreFocus(focused);
  } catch {
    if (request !== generation) return;
    status.textContent = "unreachable";
    document.getElementById("overall-orb").classList.add("degraded");
    document.getElementById("last-updated").textContent = "Current observation unavailable; retrying";
    renderMessage('<section class="panel" role="alert"><h2 tabindex="-1" id="detail-title">Current evidence unavailable</h2><p>The API or state store could not be reached. No current healthy state is established. Retrying automatically.</p><a href="#/">Back to overview</a></section>', navigation);
  }
}
document.addEventListener("click",event => {
  const anchor = event.target.closest("a");
  if (anchor?.classList.contains("skip-link")) {
    event.preventDefault();
    content.focus(); content.scrollIntoView({block:"start"});
    return;
  }
  if (anchor && !route().kind && anchor.hash && anchor.hash !== "#/") {
    overviewY = window.scrollY; returnHref = anchor.getAttribute("href");
  }
});
window.addEventListener("hashchange",() => {
  if (location.hash === "#content") { content.focus(); return; }
  refresh(true);
});
refresh();
setInterval(() => refresh(),2500);
