<!-- SPDX-License-Identifier: Apache-2.0 -->

# Third-party components — v0.2.0

RoboStew source is Apache-2.0. This does not relicense Node.js, Valkey, Alpine or
their bundled dependencies. The source release builds images locally; it does
not distribute runtime image archives.

| Component | Validated version / license |
| --- | --- |
| Node.js | 22.23.5; Node.js license (MIT plus bundled third-party terms) |
| Valkey | 8.1.12; BSD-3-Clause |
| Alpine Linux | 3.24.4; packages retain their individual licenses |
| OS libcrypto3 / libssl3 | 3.5.10-r0; Apache-2.0 |
| OS openssl executable in state store | 3.5.10-r0; Apache-2.0 |
| Node embedded OpenSSL | 3.5.9; Apache-2.0; QUIC disabled in this Node build |

No npm runtime dependencies are installed. Unused npm/Yarn/Corepack trees are
removed from the application image. Node built-ins and bundled native libraries
are still dependencies.

## Immutable inputs and patch packages

- Node base digest: sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a.
- Valkey base digest: sha256:9971099af41c36e887aabdfe22b80c0fe45df949163dfc9cb434febc57cfc3fc.
- Exact Alpine security package versions are in Dockerfile.local and
  Dockerfile.state-store. Builds fail if those versions are unavailable; there
  is no silent downgrade or unpinned upgrade.
- Official Alpine package repositories remain a build-time external dependency;
  base digests do not freeze repository availability indefinitely.

## Inventories and scope

[Control-plane SBOM](sbom/control-plane.cdx.json) and
[state-store SBOM](sbom/state-store.cdx.json) are CycloneDX package inventories
generated from the tested images using Trivy 0.77.0. Human-readable
[package licenses](sbom/PACKAGE-LICENSES.md) accompany them.

Trivy discovers OS packages; Node/Valkey binaries and Node's embedded OpenSSL
are supplemented from runtime version inspection and labeled as such.
This is not an exhaustive analysis of every statically linked bundled library
or license obligation. Consult upstream licenses before redistributing images.

- [Node.js versioned license inventory](https://github.com/nodejs/node/blob/v22.23.5/LICENSE)
- [Valkey versioned source/license](https://github.com/valkey-io/valkey/tree/8.1.12)
- [Official Valkey container source](https://github.com/valkey-io/valkey-container)
- [Alpine package/source portal](https://pkgs.alpinelinux.org/)
- [Security scan scope and results](SECURITY-SCAN.md)

Third-party names indicate reference integrations, not sponsorship. See NOTICE.
