<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 capability matrix

| Capability | Status / evidence boundary |
| --- | --- |
| Five robot identities and roles | Simulated fixed inventory, not live robots |
| Inspection requests, latency, errors and timeouts | Actual local HTTP measurements |
| Classification results | Deterministic synthetic values, no vision/model inference |
| Robot/service/incident details | Read-only native links, coherent snapshots |
| Fleet impact | Robot-specific measured task outcomes, not dependency annotations alone |
| Probe health | Actual request, separate from task performance |
| Incident detection/recovery | Deterministic hysteresis and stored opening targets |
| Missing telemetry | Source/receipt freshness, stale/expired/unknown handling |
| Collector buffering/restart | Bounded durable journal and deduplicated replay |
| State persistence | Local Valkey AOF; not replicated or power-loss certified |
| Failure scenarios | Bounded operator-invoked delay/errors/delivery pause |
| Metrics | Loopback Prometheus-compatible window gauges; check freshness |
| Automatic repair/failover | Not implemented |
| Kinetic control, ROS, safety certification | Not implemented or claimed |
| AI/OpenShell, Kubernetes, GPU, Azure/Dell/EVE | Reference source only or absent; not installed |

See [scope](V0.2.0-SCOPE.md), [platforms](PLATFORM-MATRIX.md),
[limitations](LIMITATIONS.md) and [acceptance evidence](V0.2.0-VALIDATION.md).
