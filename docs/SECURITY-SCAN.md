<!-- SPDX-License-Identifier: Apache-2.0 -->

# v0.2.0 security validation

Date: 2026-12-02 America/Los_Angeles (scanner JSON timestamps use UTC).

## Recorded gates

- Gitleaks v8.30.1: redacted source-tree and candidate reachable-history scans, no findings.
  The initial candidate history scan covered three commits.
- Trivy v0.77.0: source secrets/configuration/vulnerability checks and both
  built-image vulnerability/secret checks, zero HIGH/CRITICAL findings.
- No suppression/ignore list was added to hide these findings.
- Compose ownership, port exposure and runtime permissions are validated
  separately; the Trivy configuration scan recognized the two Dockerfiles.
- These results are time-bound and do not mean zero vulnerabilities.

The initial pinned bases reported CVE-2026-107494 and CVE-2026-124709 against
OS OpenSSL 3.5.9 packages. Exact 3.5.10-r0 packages now patch both built images;
the original unpatched vendor bases are not the runtime images.

Publication-time hosted scanning also found CVE-2026-140044 in the base BusyBox
packages. Both Dockerfiles now pin busybox, busybox-binsh and ssl_client to
1.37.0-r32. Fresh local scans of both patched images passed the same gates;
the inventories have been regenerated. Hosted Trivy is explicitly v0.77.0.

Node separately embeds OpenSSL 3.5.9. Runtime inspection reports
openssl_quic=false and no built-in QUIC module, and the runtime validator asserts
that build setting. We therefore assess the specific QUIC paths in these two
advisories as not exposed by this Node build or RoboStew's HTTP/TCP application.
That is a bounded reachability assessment, not a claim that every embedded-library
CVE is fixed. See the upstream [November 17 advisory](https://openssl-library.org/news/secadv/20261117.txt)
and [November 24 advisory](https://openssl-library.org/news/secadv/20261124.txt).

## Reproduce locally

After building the selected instance, create a local report directory and run:

```sh
./scripts/scan_release.sh /tmp/robostew-security-reports
```

The destination must already exist. Do not point it at valuable files: generated
reports/image archives use fixed filenames. Set ROBOSTEW_INSTANCE consistently
for a non-default instance. The script uses Docker, not a host scanner install.

Pinned scanner images:

- Trivy: aquasec/trivy@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36.
- Gitleaks: ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f.

Source mounts are read-only. No Docker socket or runtime credential volume is
mounted into scanners. Source is scanned locally, not uploaded; scanner
database/package downloads require network access. Reports stay local. Do not
publish raw findings without review. SBOM generation is inventory, not a
substitute for the separate vulnerability scan.

The [validation record](V0.2.0-VALIDATION.md) identifies candidate provenance;
[security boundaries](SECURITY-BOUNDARIES.md) describe residual trust.
Hosted GitHub CI is not claimed to have run before the candidate is pushed.
