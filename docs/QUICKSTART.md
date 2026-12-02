<!-- SPDX-License-Identifier: Apache-2.0 -->

# macOS quickstart — v0.2.0

This document describes the local v0.2.0 candidate. The v0.2.0 GitHub tag is not
published yet; do not expect current public main to contain these changes.

## Prerequisites and installation

Validated on one Apple Silicon Mac only. Install Git and Docker Desktop with
Compose, start Docker Desktop, and use a modern browser. No host Node.js or
database is needed. Network access is needed to clone and obtain base images.

After the tag is published:

```sh
git clone --branch v0.2.0 https://github.com/robostew-project/robostew.git
cd robostew
./robostew start
```

In the existing approved candidate checkout, just run `./robostew start`.
Open the printed loopback URL (default `http://127.0.0.1:8080`).
The development preview uses `ROBOSTEW_PORT=8082 ./robostew start`.

The launcher builds locally, initializes owned volumes/credential, starts five
services and waits for fresh successful task evidence. Initial measurement
collection takes several seconds; downloading Docker/base images is additional.
The target is 5-10 minutes with prerequisites ready, not a cold-download guarantee.

## Inspect and exercise

Click a robot for its measurements, the service for probe-versus-task performance,
or an incident for facts, hypotheses, affected aliases and recovery criteria.

```sh
./robostew scenario slow
./robostew scenario healthy
./robostew scenario errors
./robostew scenario healthy
./robostew scenario telemetry-loss
./robostew scenario healthy
```

Run scenarios separately. Slow/errors leave the probe running but degrade real
requests. Telemetry loss pauses collector delivery while tasks continue; evidence
becomes stale above 20 seconds and expired above 60. Resetting a scenario does not
instantly close an incident: recovery requires new evidence. Faults default to
90 seconds and accept an optional duration of 1-120 seconds.

`./robostew demo` runs the sequence over several minutes and restores normal mode
on normal exit/interruption. Expiry is an additional safeguard.

## Configuration

| Variable | Default | Supported values |
| --- | --- | --- |
| ROBOSTEW_INSTANCE | robostew-v020 | robostew- prefix; lowercase letters, digits and hyphens; maximum 48 characters |
| ROBOSTEW_PORT | 8080 | 1024-65535; an unused local port |
| ROBOSTEW_LATENCY_MS | 500 | 100-1500 ms |
| ROBOSTEW_ERROR_RATIO | 0.1 | 0.01-0.5 |

Use the same instance and port settings for subsequent commands. Targets apply
on start; other timing/identity/retention values are fixed. For example:

```sh
ROBOSTEW_PORT=8082 ./robostew start
ROBOSTEW_PORT=8082 ./robostew status
./robostew stop
```

## Stop, restart and remove

```sh
./robostew stop
./robostew start
./robostew uninstall
./robostew uninstall --purge
```

Retain a non-default port on start. Stop/removal select resources by instance.
Uninstall preserves state, journal and credential volumes; purge permanently
removes those volumes and the two exact instance image tags. The checkout and shared
base/build caches remain. There is no macOS background service or shell-profile
modification.

See [installation/rollback](INSTALLATION-CONTRACT.md),
[troubleshooting](TROUBLESHOOTING.md) and [validation](V0.2.0-VALIDATION.md).
