<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 troubleshooting

## Docker or port unavailable

Start Docker Desktop and check `docker compose version`. For an occupied port,
use `ROBOSTEW_PORT=8082 ./robostew start` and the same port for status.
Do not delete unrelated containers or use global prune. A resource-name collision
means ownership could not be verified; choose a new documented instance name
rather than relabeling someone else's resources.

## Startup or task readiness fails

Run `./robostew logs`. Initial task samples take several seconds.
A healthy container does not guarantee enough successful tasks.
Reset demo inputs with `./robostew scenario healthy`; wait for the window and
sustained healthy observations. Do not expose credentials in an issue/log excerpt.

## Stale/expired evidence

Telemetry-loss intentionally pauses delivery while tasks continue. It expires
automatically; `./robostew scenario healthy` resets it early.
Last-known values do not establish current health. A dropped-batch count can
increase when buffered frames expire. Inspect collector and service details
rather than diagnosing a stopped service from a missing signal.

## API/state store unavailable

The dashboard reports current evidence unavailable rather than preserving green
status. Check the selected instance and Docker health. Start it again with the
same instance/port settings; owned volumes preserve state. Do not purge as the
first troubleshooting step: purge destroys evidence and credentials.

## Missing incident or unknown route

Return to overview. Closed incidents expire under bounded retention; unknown
aliases are rejected. A bookmarked expired incident is not reconstructed from
fabricated evidence.

## Recovery is not immediate

Performance incidents require three new healthy evaluations against their original
opening thresholds. Clearing a fault or relaxing current settings does not
instantly recover one. A telemetry gap can recover while task performance
remains degraded; these are separate incident categories.

## Removal/rollback

See [installation contract](INSTALLATION-CONTRACT.md).
When reporting a problem, include version/commit, platform/Docker versions,
scenario and bounded non-sensitive symptoms—not raw telemetry, host identities,
private endpoints or credentials. Security reports belong in [private reporting](../SECURITY.md).
