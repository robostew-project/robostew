// SPDX-License-Identifier: Apache-2.0
// Invoked only by the host launcher inside the selected inspection/collector container.
const mode = process.argv[2], seconds = Number(process.argv[3] || 90);
if (!["healthy", "slow", "errors", "telemetry-loss"].includes(mode) ||
    !Number.isInteger(seconds) || seconds < 1 || seconds > 120) throw new Error("invalid_scenario");
const response = await fetch("http://127.0.0.1:8111/scenario", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ mode, seconds }), signal: AbortSignal.timeout(3000),
});
if (!response.ok) throw new Error("scenario_refused");
console.log(JSON.stringify(await response.json()));
