<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 security boundaries

This is a trusted single-operator local engineering lab, not enterprise
authentication, a hostile multi-tenant service or safety-rated robot control.

## Implemented controls

- Loopback-only dashboard publication; no host-published store/intake/workload ports.
- Separate authenticated intake listener, fixed known aliases and server-side
  allowlisted projection before persistence and query output.
- Generated 256-bit collector credential; restrictive permissions; read-only
  runtime mounts only in control plane and collector.
- JSON/type/size/time/cardinality/rate bounds, duplicate/old-frame handling.
- Read-only browser API; Host/Origin/fetch-metadata protections and security headers.
- Five non-root runtime services, read-only root filesystems, capabilities removed,
  no-new-privileges and narrowly scoped volumes.
- No host-control mounts, Docker socket, remote shell, deployment authority or actuation.
- Bounded journal/history, generic errors and no credential printing.
- Dependency images pinned by digest; source/image/secret scans recorded at validation.

Bootstrap is a short-lived root task with limited capabilities for owned-volume
initialization. It is not evidence that every process always runs non-root.

## Residual trust and limitations

The internal backend is a shared trust zone. Store, measurement source and probe
endpoints do not have separate per-service authentication. Container-loopback
lab control relies on the operator's Docker access, not an enterprise role model.
A host/Docker administrator can access local data and secrets.

The dashboard-facing network is not an outbound-denial guarantee. Loopback is
not an authorization boundary against other trusted local users. Do not publish
these ports through a proxy/tunnel/LAN or treat this as a supported remote service.

Dependency/secret scanners find known patterns, not every vulnerability.
Scan results are time-bound, architecture-specific and not a security certification.
Provider examples under reference/ are not live runtime security controls.

Report vulnerabilities privately using [SECURITY.md](../SECURITY.md).
See [validation](V0.2.0-VALIDATION.md) and [limitations](LIMITATIONS.md).
