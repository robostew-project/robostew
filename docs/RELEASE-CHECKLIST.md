<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 release checklist

The maintainer authorized v0.2.0 publication on 2026-12-02. This checklist
separates local acceptance from hosted publication checks.

## Technical acceptance

- Component/controller, reference, intake, runtime and full fault/recovery checks.
- Repeated start, occupied-port refusal, stop/start, store reload, collector restart,
  uninstall/reinstall persistence and scoped purge.
- Browser robot/service/incident links; keyboard/skip/focus; empty/loading/unknown,
  stale/expired and induced API-error states.
- Current source and image vulnerability/configuration/secret scans.
- Dependency/license inventory, architecture diagram, screenshots and reconciled docs.
- Exact local candidate commit; fresh local clone with no credentials/private inputs;
  clean build/start/scenarios/lifecycle and measured timing.
- Final source archive, checksums and evidence tied to the candidate.

The [validation record](V0.2.0-VALIDATION.md) supplies actual results, not this list.

## Publication checks

1. Confirm the validated source and release notes; preserve the v0.1.0 tag.
2. Push only approved changes; preserve main history and the v0.1.0 tag.
3. Verify hosted CI on the exact commit and GitHub private vulnerability reporting.
4. Create the signed v0.2.0 tag and GitHub release; attach approved artifacts.
5. Perform an anonymous GitHub clone/tag quickstart check and verify public links.

A local clone closes local reconstruction acceptance; it cannot prove a future
GitHub-hosted tag or hosted CI run. No video is required.
