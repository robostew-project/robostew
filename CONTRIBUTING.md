<!-- SPDX-License-Identifier: Apache-2.0 -->

# Contributing

Focused contributions to truthful task visibility, bounded collection, reproducible
operation, tests, security and documentation are welcome.

Discuss architecture/platform expansions first. Do not add static healthy claims,
autonomous physical control, private configuration, credentials or raw telemetry.
Reference AI examples remain advisory/non-deploying; do not imply installed support.

## Checks

Developer tests require Node.js; runtime installation does not.

```sh
node --test local/tests/*.test.mjs
find reference -name '*.test.mjs' -exec node --test {} +
ROBOSTEW_PORT=8082 ./scripts/validate_local_release.sh
```

The runtime check expects that selected instance already running. The complete
lifecycle suite intentionally creates, alters and purges only a fresh disposable
test instance. Do not point it at an instance containing valuable evidence:

```sh
ROBOSTEW_INSTANCE=robostew-acceptance-lifecycle ROBOSTEW_PORT=8084 node scripts/validate_v020_lifecycle.mjs
```

It refuses pre-existing instance resources. Keep screenshots free of URLs and
private identifiers. Include purpose, tests, docs and exact platform evidence in
changes. Linux CI is not Ubuntu support. Community test reports should include
OS/architecture, Docker/Compose versions, commit, timing and lifecycle outcomes.

Contributions are under Apache License 2.0, Section 5. Report sensitive findings
through [private reporting](SECURITY.md), not public issues.
