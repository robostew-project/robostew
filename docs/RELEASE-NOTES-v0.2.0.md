<!-- SPDX-License-Identifier: Apache-2.0 -->

# RoboStew v0.2.0 — Resilience

Observe failures. Preserve evidence. Verify recovery.

**Tutorial coming soon.** Start with the [written quickstart](QUICKSTART.md).

## Changed since v0.1.0

- Real HTTP task measurements replace heartbeat-only demonstration semantics.
- Five simulated clients depend on a synthetic inspection service; probe health
  is separate from measured task performance.
- Robot, service and incident detail navigation with bounded coherent evidence.
- Deterministic performance/telemetry-gap incidents, measured impact and sustained recovery.
- Durable bounded collector buffering, loss counts, replay deduplication and restart-aware freshness.
- Scoped non-root containers, private authenticated intake and instance-aware lifecycle commands.
- Controlled delay/error/telemetry-loss scenarios and expanded acceptance evidence.
- Updated architecture, scope, quickstart, security boundaries and dependency inventory.

Unused v0.1 runtime modules are removed from v0.2.0; v0.1.0 source remains
in its unchanged tag. There is no in-place volume migration.

## Deliberate boundaries

Apple Silicon macOS only, validated on one Mac. Simulated robots and synthetic
results; no physical control, automatic remediation, installed AI, GPU, Kubernetes
or cloud deployment. See [validation](V0.2.0-VALIDATION.md) and
[limitations](LIMITATIONS.md). A captioned tutorial is planned; no delivery date is promised.
