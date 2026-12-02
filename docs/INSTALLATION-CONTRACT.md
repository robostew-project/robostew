<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 installation, recovery and removal contract

## Boundaries

Single-operator Apple Silicon macOS with Docker Desktop/Compose, Git and browser.
No host Node.js/database installation, system service, shell-profile edit,
firewall change, SSH setup, Docker socket mount or cloud account is required.
Source/base-image downloads require network access. Timing depends on prerequisites
and cache/network state; see the [quickstart](QUICKSTART.md).

Names derive from the actual Compose project (default robostew-v020).
There are five runtime services, two networks, three volumes and two local image
tags. Both images apply exact pinned OpenSSL security packages at build time. The one-off bootstrap initializes volume permissions and a scoped credential.

## Ownership and conflicts

The launcher checks project and RoboStew ownership labels before mutation.
An unrelated occupied port is refused before build/bootstrap when lsof is
available. This is best-effort preflight, not a race-free port reservation.
Keep instance/port settings consistent; status refuses an instance not running
on its selected port. Do not reuse project names for unrelated applications.

Only the dashboard is host-published and only to loopback. Changing a port is
not an invitation to expose it on a LAN.

## Stop and restore

Stop preserves volumes. Start rebuilds the local image if necessary, reuses
owned state/credentials and waits for fresh successful task measurements.
Container restart is not host cold-boot or Docker Desktop autostart validation.
After a telemetry gap, allow sustained fresh evidence to recover incidents.

Use `./robostew scenario healthy` to reset a fault. This resets local demo inputs,
not incident history. Do not edit Valkey/journal contents to make a test green.

## Uninstall and purge

- Uninstall removes selected containers/networks; state, credential and collector
  journal volumes remain for reinstall.
- Purge additionally destroys those three volumes and removes the exact selected
  control-plane and state-store image tags. Shared-image deletion is not forced. Generated test/demo data is
  not recoverable after purge unless separately backed up.
- Neither command deletes the checkout, Docker Desktop, shared base images,
  unrelated projects or all build caches. No global prune is performed.
- To remove source afterward, use normal file management on the specific clone.
  Do not remove a directory containing work you want to keep.

Live lifecycle checks use a separate, explicitly disposable acceptance instance
and verify an unrelated sentinel remains intact.

## v0.1.0 rollback

There is no in-place data migration or downgrade contract. Stop v0.2.0 without
purging if its evidence matters. Clone the public v0.1.0 tag into another directory,
then run its own documented launcher with separate resources and an unused port.
Do not point v0.1.0 at v0.2.0 volumes. Historical v0.1 source remains in that tag;
unused v0.1 simulator modules are not shipped in the v0.2 runtime.

No full physical-host reboot, disk-corruption recovery or private Azure/Dell
restore is established by these checks. See [limitations](LIMITATIONS.md).
