<!-- SPDX-License-Identifier: Apache-2.0 -->

# Platform validation

| Configuration | v0.2.0 status |
| --- | --- |
| Apple Silicon Mac + Docker Desktop, single host | Validated on one maintainer-owned Mac; exact versions/results in validation record |
| Other Apple Silicon Macs/macOS releases | Not independently validated |
| Intel Mac | Untested; no support claim |
| Ubuntu/Linux standalone | Not supported/validated in v0.2.0; planned v0.3.0 work |
| Windows/WSL | Untested; no support claim |
| Mac + Ubuntu distributed | Not implemented; planned v0.4.0 work |
| Cloud, physical robots, Jetson/GPU | Outside this release |

Linux GitHub CI validates source and containers; it does **not** establish a
supported Ubuntu desktop/server installation. One successful host result is not
family-wide compatibility. Community reports should identify exact commit,
architecture, OS, Docker/Compose versions, timings and lifecycle results.

See [validation](V0.2.0-VALIDATION.md). There are no promised dates for future platforms.
