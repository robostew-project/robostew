<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 architecture

![Single-Mac architecture](assets/robostew-v020-architecture.svg)

Five services run in Docker Desktop on one Apple Silicon Mac:

| Component | Responsibility / boundary |
| --- | --- |
| clients | Five simulated robot loops; real HTTP requests; bounded task measurements |
| inspection | Synthetic classifications; healthy, slow and error scenarios |
| collector | Fixed source/probe reads; projected journal; authenticated delivery |
| control-plane | Validation, freshness, incidents, public projection, dashboard and metrics |
| state-store | Valkey append-only persistence for one bounded reliability-state document |

```mermaid
flowchart LR
    B[Operator browser] -->|Loopback GET| C[Control plane]
    R[Five simulated clients] -->|Real HTTP tasks| I[Synthetic inspection service]
    R -->|Task measurements| T[Collector]
    I -->|Functional probe| T
    T -->|Scoped authenticated intake| C
    C --> V[Valkey state]
```

The backend network is internal; only the control plane also joins a
dashboard-facing network. Only dashboard port 8080 is published to host loopback.
Private intake uses container port 8091. Source, inspection, probe and health
ports are not host-published. Lab administration binds only to each target
container's loopback and is invoked through the local launcher.

## Measurement versus availability

Requests aim for a one-second cadence per robot; collection/evaluation is every
five seconds. The 30-second completion-time window requires 20 samples per
service or four per robot. p95 excludes timeouts; error ratio includes errors
and timeouts. Probe success is not task success.

Freshness uses source and receipt time. Stale/expired data cannot count as current
health. Post-restart saved data needs a newly observed and received frame.
Performance incidents need three new failing evaluations to open and three new
healthy ones against their stored opening targets to recover. Telemetry gaps
open when prior evidence loses freshness; three new fresh evaluations recover
the gap, independently of task performance.

## Persistence and resilience

The collector journal retains at most 12 projected frames for 60 seconds and is
limited to 1 MiB. Atomic synced replacement supports replay after restart;
duplicates do not advance incidents. Dropped frames are counted, not hidden.

Valkey uses append-only persistence, bounded application history, a memory
ceiling and bounded AOF rewrite settings. These are local persistence mechanisms,
not replication, high availability, exactly-once delivery or power-loss guarantees.

Runtime containers run non-root, read-only, with capabilities removed. A one-off
root bootstrap initializes three owned volumes and a random private credential.
Only control plane and collector mount the credential at runtime.

See [specification](V0.2.0-SPEC.md), [security boundaries](SECURITY-BOUNDARIES.md)
and [reference deployment](REFERENCE-DEPLOYMENT.md). The latter is not this runtime.
