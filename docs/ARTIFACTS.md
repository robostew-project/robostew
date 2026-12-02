<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 artifact index

This is the v0.2.0 source-release artifact index. See the GitHub release for
the downloadable source package, inventories, evidence and checksums.

| Artifact | Location / purpose |
| --- | --- |
| Entry point and install | README.md, [quickstart](QUICKSTART.md) |
| Contract | [scope](V0.2.0-SCOPE.md), [specification](V0.2.0-SPEC.md), [capabilities](CAPABILITY-MATRIX.md) |
| Runtime/lifecycle | compose.yaml, Dockerfile.local, Dockerfile.state-store, robostew and local/ at repository root |
| Architecture | [component/data flow](ARCHITECTURE.md), [editable SVG](assets/robostew-v020-architecture.svg) |
| Platforms and limitations | [platform matrix](PLATFORM-MATRIX.md), [limitations](LIMITATIONS.md) |
| Operation | [installation/removal/rollback](INSTALLATION-CONTRACT.md), [troubleshooting](TROUBLESHOOTING.md) |
| Security | SECURITY.md, [boundaries](SECURITY-BOUNDARIES.md), [scan report](SECURITY-SCAN.md), scripts/scan_release.sh |
| Licensing | LICENSE, NOTICE, source SPDX headers, [third-party inventory](THIRD-PARTY.md), [package licenses](sbom/PACKAGE-LICENSES.md) |
| SBOMs | [control plane](sbom/control-plane.cdx.json), [state store](sbom/state-store.cdx.json) |
| Validation | [results](V0.2.0-VALIDATION.md), [browser procedure](BROWSER-ACCEPTANCE.md), local/tests/ and scripts/ validators |
| Publication handoff | [release checklist](RELEASE-CHECKLIST.md), [release notes](RELEASE-NOTES-v0.2.0.md), CHANGELOG.md |
| Reference-only examples | reference/; not installed integrations or cloud reconstruction |

## Screenshots

These are reviewed viewport captures of the actual local candidate, not mockups
or full-page transcripts. Measurements are time-bound and may differ on another
machine. Robot identity/result semantics are explicitly simulated.

- [Healthy overview](assets/robostew-local-dashboard.jpg)
- [Robot detail](assets/robostew-v020-robot.jpg)
- [Service detail](assets/robostew-v020-service.jpg)
- [Open performance incident](assets/robostew-v020-incident-open.jpg)
- [Recovered incident](assets/robostew-local-operations.jpg)

Browser chrome/URLs, credentials, private addresses and host identities are absent.
No tutorial video is included.

## Source package and provenance

After the final commit is tested, prepare a Git source archive (tracked files
only), SHA-256 checksums, and a manifest naming the exact commit/tree and acceptance
evidence. Keep generated packages outside the checkout. Do not package runtime
volumes, scanner image archives, credentials, raw logs, private history or the
ignored internal implementation plan.

The Git source archive contains the public reference source as well as the
runnable local core; it is not just dashboard assets. It does not include the
historical private Azure/Dell deployment tree. Hosted CI and anonymous public-clone results belong to the release's publication
evidence; these are separate from the dated local acceptance record.
