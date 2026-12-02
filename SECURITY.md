<!-- SPDX-License-Identifier: Apache-2.0 -->

# RoboStew security policy

Security fixes focus on the latest released version. v0.2.0 is currently a local
candidate; v0.1.0 remains the published historical release until approval.
No production, safety-critical or long-term-support guarantee is provided.

## Private reporting

Use GitHub private vulnerability reporting through the repository Security tab.
If unavailable, email `security@robostew.org`. Do not publish exploit details,
credentials, private endpoints, identities or raw operational data in issues.
Provide affected version/commit, component, bounded reproduction, impact and
suggested mitigation using non-sensitive test data.

Before publication, verify the repository's private-reporting workflow remains
enabled. This local candidate does not change hosted repository settings.

## Local boundaries

Loopback is not enterprise authentication. Runtime measurements are real but
robots/results are simulated. There is no automatic deployment, remediation or
physical actuation. AI reference source is not an installed advisor.

See [security boundaries](docs/SECURITY-BOUNDARIES.md),
[limitations](docs/LIMITATIONS.md) and [validation](docs/V0.2.0-VALIDATION.md).
