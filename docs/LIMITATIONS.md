<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 limitations

- Validated on one Apple Silicon Mac only; no Intel Mac/Linux/Windows support claim.
- Robots, roles and classification semantics are simulated. No kinetic control,
  ROS compatibility, real vision inference or safety-rated behavior is demonstrated.
- No automatic repair, failover, rescheduling, HA or arbitrary workload management.
- Fixed inventory and most timing/retention values; only documented settings are configurable.
- A missing collector makes evidence unavailable; it does not establish a service stop.
- Metrics can be last-known during gaps; consumers must check evidence freshness.
- Journal delivery is bounded and can drop old frames; no zero-loss/exactly-once promise.
- Local AOF/journal restart evidence is not host power-loss or disk-corruption recovery.
- Single-operator trust boundary; shared backend is not hostile-tenant isolation.
- AI/NemoClaw/OpenShell, cloud, GPUs and Kubernetes are not installed by the quickstart.
- Historical Azure/Dell/EVE evidence is not current provider availability or a deployable kit.
- Browser checks and controller tests are not every browser, screen reader or accessibility audit.
- Warm-cache installation timing is not a cold-download guarantee.
- v0.2.0 remains a local candidate until approved publication; hosted CI and anonymous
  GitHub cloning of the final tag cannot be proven before that tag is public.

See [validation](V0.2.0-VALIDATION.md) for exact results and
[scope](V0.2.0-SCOPE.md) for release boundaries.
