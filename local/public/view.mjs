// SPDX-License-Identifier: Apache-2.0
export const esc = value => String(value ?? "").replace(/[&<>'"]/g, x => ({
  "&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;",
})[x]);
export const pct = value => value === null || value === undefined ? "—" : (value * 100).toFixed(1) + "%";
export const ms = value => value === null || value === undefined ? "—" : value.toFixed(1) + " ms";
export const time = value => value ? new Date(value).toLocaleTimeString() : "Not yet observed";
const badge = value => '<span class="badge ' + esc(value) + '">' + esc(value) + "</span>";
export const link = (kind, id, label, context = "") => '<a class="evidence-link" href="#/' + kind + "/" + esc(id) + '"' +
  (context ? ' data-focus-key="' + esc(context + ":" + id) + '"' : "") + '>' + esc(label) + "</a>";
function tiles(entries) { return '<div class="summary-grid">' + entries.map(([label,value,note]) =>
  '<div class="metric"><span>' + esc(label) + "</span><strong>" + esc(value) + "</strong><small>" + esc(note) + "</small></div>").join("") + "</div>"; }
function freshness(view) {
  return '<p class="evidence-age">' + badge(view.freshness.state) + " " +
    (view.freshness.ageSeconds === null ? (view.observedAt ? "Observation timing cannot be validated." : "No observations yet.") : "Source age " + view.freshness.ageSeconds + "s.") +
    " Window: " + view.window.seconds + "s ending " + esc(time(view.window.endingAt)) +
    '. <span class="simulation-label">SIMULATED ROBOTS · REAL HTTP MEASUREMENTS</span></p>';
}
function stats(metrics, current = true) {
  return tiles([["Requests",metrics.count,"completed or failed in window"],
    ["Successful",metrics.successful,"synthetic tasks"],
    ["Errors / timeouts",metrics.errors + " / " + metrics.timeouts,"actual HTTP outcomes"],
    ["p95 latency",ms(metrics.p95Ms),"completed responses; excludes timeouts"]]) +
    '<p class="metric-note">Error ratio ' + esc(pct(metrics.errorRatio)) +
    (current ? " · Window result: " + badge(metrics.status) :
      " · Last-known window result: " + badge("last-known") + " (" + esc(metrics.status) + " at the displayed observation time; not current)") + "</p>";
}
function incidentLinks(view, ids) {
  const items = view.incidents.filter(x => ids.includes(x.id));
  return items.length ? '<ul class="linked-list">' + items.map(x => "<li>" +
    link("incidents",x.id,x.category + " · " + x.state) + "</li>").join("") + "</ul>" :
    '<p class="loading">No related retained incidents.</p>';
}
function robotLabel(view, id) { return view.robots.find(x => x.id === id)?.label || id; }
function robotLinks(view, ids, context = "") {
  return ids.length ? ids.map(id => link("robots",id,robotLabel(view,id),context)).join(" · ") :
    '<span class="loading">No affected clients established by current evidence.</span>';
}
export function overview(view) {
  const current = view.freshness.state === "fresh";
  return freshness(view) + tiles([
    ["Robot clients",5,"simulated units"],
    ["Healthy now",current ? view.summary.healthyRobots : "—","measured task outcomes"],
    ["Affected now",current ? view.summary.affectedRobots : "—","observed errors or delay"],
    ["Open incidents",view.summary.openIncidents,"select an incident below"],
  ]) + '<section class="panel"><div class="panel-heading"><div><p class="eyebrow">Fleet</p>' +
    '<h2>Robot task outcomes</h2></div><span class="muted">Select a robot to inspect</span></div><div class="fleet-grid">' +
    view.robots.map(robot => '<a class="robot-card" href="#/robots/' + robot.id + '" aria-label="Inspect ' + esc(robot.label) + '">' +
      '<div class="robot-top"><span class="robot-icon">RS</span>' + badge(robot.state) + '</div><h3>' + esc(robot.label) +
      '</h3><p class="robot-role">' + esc(robot.role) + '</p><div class="telemetry"><span>Tasks<strong>' +
      robot.metrics.successful + "/" + robot.metrics.count + '</strong></span><span>p95<strong>' +
      esc(ms(robot.metrics.p95Ms)) + '</strong></span></div><p class="robot-note">' +
      (current ? "Measured in current window" : "Last-known · " + esc(robot.freshness)) + "</p></a>").join("") +
    '</div></section><div class="workspace"><section class="panel"><p class="eyebrow">Dependency</p><h2>Inspection service</h2>' +
    '<p>' + link("services",view.service.id,"Inspect visual-inspection →") + " " + badge(view.service.state) + "</p>" +
    '<p class="muted">Five simulated clients → actual HTTP requests → synthetic inspection results</p>' +
    '<div class="service-signals"><div><span>Functional probe</span><strong>' + esc(view.service.functionalProbe.state) +
    '</strong></div><div><span>Task error ratio</span><strong>' + esc(pct(view.service.metrics.errorRatio)) +
    '</strong></div><div><span>Task p95</span><strong>' + esc(ms(view.service.metrics.p95Ms)) + '</strong></div></div>' +
    '<p class="muted">A passing probe does not prove task performance. ' + (current ? "" : "Values above are last-known, not current.") +
    '</p><p>Affected clients: ' + robotLinks(view,view.service.affectedRobots) + '</p></section>' +
    '<section class="panel"><p class="eyebrow">Observation</p><h2>Runtime evidence</h2><dl><dt>Collector</dt><dd>' +
    badge(view.collector.state) + '</dd><dt>State store</dt><dd>Read/write succeeded for this response</dd><dt>Dropped batches</dt><dd>' +
    view.collector.droppedBatches + '</dd><dt>Targets</dt><dd>p95 ≤ ' + view.targets.latencyMs +
    " ms · errors &lt; " + pct(view.targets.errorRatio) + '</dd></dl><p class="muted">No AI, host management, or physical robot control.</p></section></div>' +
    '<section class="panel"><div class="panel-heading"><div><p class="eyebrow">Evidence</p><h2>Incidents and recovery</h2></div>' +
    '<span class="muted">Observed facts, not an AI diagnosis</span></div>' +
    (view.incidents.length ? '<div class="incident-list">' + view.incidents.map(item =>
      '<a class="incident-row" href="#/incidents/' + item.id + '"><span>' + badge(item.state) + "</span><strong>" +
      esc(item.category) + '</strong><span>' + item.affected.length + " measured affected clients</span><time>" +
      esc(time(item.detectedAt)) + "</time></a>").join("") + "</div>" :
      '<p class="loading">No incidents yet. Use the local scenario command to exercise delay, errors, or telemetry loss.</p>') +
    "</section>";
}
export function detail(view, kind, id) {
  const item = kind === "robots" ? view.robots.find(x => x.id === id) :
    kind === "services" ? view.service : view.incidents.find(x => x.id === id);
  if (!item) return '<p role="status">This entity is no longer available in retained evidence.</p>';
  let html = '<a id="back-overview" class="evidence-link" href="#/">← Back to overview</a>' +
    '<section class="panel detail-panel"><p class="eyebrow">' + esc(kind === "robots" ? "Simulated robot" : kind === "services" ? "Synthetic inspection service" : "Incident evidence") +
    '</p><h2 id="detail-title" tabindex="-1">' + esc(item.label || item.category) + '</h2><p>' + badge(item.state) + "</p>" +
    freshness(view);
  if (kind === "robots") {
    html += '<p>' + esc(item.role) + " · Public alias " + esc(item.id) + "</p>" + stats(item.metrics,view.freshness.state==="fresh") +
      '<h3>Declared dependency</h3><p>' + link("services",item.service,"Visual inspection service") +
      '</p><p class="muted">Task measurements are specific to this robot. Related incidents reflect observed impact, not only this declared dependency.</p>' +
      "<h3>Related incidents</h3>" + incidentLinks(view,item.incidentIds);
  } else if (kind === "services") {
    html += stats(item.metrics,view.freshness.state==="fresh") + "<h3>Functional probe versus task outcome</h3><p>" +
      (view.freshness.state==="fresh" ? "Probe: " + badge(item.functionalProbe.state) :
        "Last-known probe: " + esc(item.functionalProbe.state) + " (not current)") + " · observed " + esc(time(item.functionalProbe.observedAt)) +
      " · " + esc(item.functionalProbe.freshness) + "</p><p>Targets: p95 ≤ " + view.targets.latencyMs +
      " ms; errors &lt; " + pct(view.targets.errorRatio) + ". Minimum " + view.targets.minSamples +
      " samples before a service result is established.</p><h3>Observed affected robots</h3><p>" +
      robotLinks(view,item.affectedRobots,"service-observed") + "</p><h3>Declared client dependencies</h3><p>" +
      robotLinks(view,item.declaredRobots,"service-declared") + "</p><h3>Related incidents</h3>" + incidentLinks(view,item.incidentIds);
  } else {
    html += '<dl><dt>Detected</dt><dd>' + esc(time(item.detectedAt)) + "</dd><dt>Updated</dt><dd>" +
      esc(time(item.updatedAt)) + "</dd><dt>Recovered</dt><dd>" + (item.recoveredAt ? esc(time(item.recoveredAt)) : "Not yet established") +
      "</dd></dl><h3>Measured impact</h3><p>" + robotLinks(view,item.affected) + "</p><p>" +
      link("services",item.service,"Inspect service measurements") + "</p>";
    for (const [label,key] of [["Observed facts","facts"],["Hypotheses, not confirmed causes","hypotheses"],
      ["Unknowns","unknowns"],["Next safe checks","nextChecks"]])
      html += "<h3>" + label + "</h3><ul>" + item[key].map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>";
    html += "<h3>Recovery criteria</h3><p>" + esc(item.recovery.rule) + " Progress: " + item.recovery.healthyEvaluations +
      "/" + item.recovery.requiredEvaluations + " evaluations.</p><p>Performance target: p95 ≤ " +
      ms(item.targets.latencyMs) + "; error ratio &lt; " + pct(item.targets.errorRatio) +
      '.</p><h3>Bounded evidence timeline</h3><div class="table-scroll"><table aria-label="Incident evidence measurements"><thead><tr><th scope="col">Evaluated</th><th scope="col">Source observed</th>' +
      '<th scope="col">Freshness</th><th scope="col">Requests</th><th scope="col">Error ratio</th><th scope="col">p95</th></tr></thead><tbody>' +
      item.evidence.map(row => "<tr><td>" + esc(time(row.at)) + "</td><td>" + esc(time(row.observedAt)) +
        "</td><td>" + esc(row.freshness) + "</td><td>" + row.measurements.count + "</td><td>" +
        pct(row.measurements.errorRatio) + "</td><td>" + esc(ms(row.measurements.p95Ms)) + "</td></tr>").join("") +
      "</tbody></table></div>";
  }
  return html + '<p class="boundary-note">Read-only evidence. No deployment, restart, fault injection, or robot-control action is available here.</p></section>';
}
