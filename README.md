<!-- SPDX-License-Identifier: Apache-2.0 -->

# RoboStew — Resilience

**The open control plane for robot fleets.**

> Observe failures. Preserve evidence. Verify recovery.

RoboStew v0.2.0 demonstrates **robotic stewardship**: five simulated robot clients
make real HTTP requests to a synthetic inspection service. The dashboard shows
measured task outcomes, affected clients, incident evidence and sustained recovery
instead of equating a running container with healthy work.

**v0.2.0 — Resilience.** See the [release notes](docs/RELEASE-NOTES-v0.2.0.md)
and [validation evidence](docs/V0.2.0-VALIDATION.md).

**Tutorial coming soon.** Meanwhile, the written quickstart and bounded scenarios
below walk through healthy operation, failure evidence and verified recovery.

Created and maintained by **Anatoli Fomenko** — [GitHub](https://github.com/afomenko) · [LinkedIn](https://www.linkedin.com/in/anatolifomenko)

![RoboStew fleet task outcomes](docs/assets/robostew-local-dashboard.jpg)

## Five-minute orientation

Prerequisites: an Apple Silicon Mac, Git, running Docker Desktop with Compose,
and a browser. No host Node.js, Python, database, cloud account, AI key, GPU or
second host is required. Installation targets 5-10 minutes with prerequisites
ready; downloads and network conditions can take longer.

```sh
git clone --branch v0.2.0 https://github.com/robostew-project/robostew.git
cd robostew
./robostew start
```

Open `http://127.0.0.1:8080`. Click any robot, the inspection service or an
incident to inspect evidence. Only one maintainer-owned Apple Silicon Mac has
been validated; portability is not a support guarantee.

Try one bounded scenario at a time:

```sh
./robostew scenario slow
./robostew scenario healthy
./robostew scenario errors
./robostew scenario healthy
./robostew scenario telemetry-loss
./robostew scenario healthy
```

Allow the measurement window and three new healthy evaluations to establish
performance recovery. Telemetry loss pauses delivery while tasks continue; it
does not prove a service stopped. Faults automatically expire after 90 seconds
by default. `./robostew demo` runs the sequence with recovery waits.

## What is real, simulated, and deliberately absent?

| Real | Simulated | Not included |
| --- | --- | --- |
| HTTP traffic, timing, errors/timeouts, collection, persistence and functional probes | Robot roles, inspection result semantics and scenario inputs | Physical motion, autonomous repair, failover, installed AI, GPU or Kubernetes |

Resilience here means bounded durable telemetry buffering, deduplication,
restart-aware truth, persistent incidents and recovery verification—not
self-healing robot control.

The five runtime services are control plane, Valkey, clients, inspection and
collector. A one-off bootstrap initializes private local credentials and volume
permissions. Only the dashboard is published, on host loopback.

![Service incident evidence](docs/assets/robostew-local-operations.jpg)

## Lifecycle

```sh
./robostew status
./robostew stop
./robostew start
./robostew uninstall
./robostew uninstall --purge
```

Uninstall preserves the selected instance's state, collector journal and
credentials. **Purge permanently removes those three volumes and its exact local
control-plane and state-store image tags.** Neither command deletes the checkout, Docker Desktop, shared base
images or unrelated projects. Choose a different port/instance if needed; see
the [quickstart](docs/QUICKSTART.md).

## Documentation

- [Quickstart and scenarios](docs/QUICKSTART.md)
- [Architecture and diagram](docs/ARCHITECTURE.md)
- [v0.2.0 scope](docs/V0.2.0-SCOPE.md) and [implementation specification](docs/V0.2.0-SPEC.md)
- [Capabilities](docs/CAPABILITY-MATRIX.md) and [platform validation](docs/PLATFORM-MATRIX.md)
- [Installation/removal/rollback contract](docs/INSTALLATION-CONTRACT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md) and [limitations](docs/LIMITATIONS.md)
- [Security boundaries](docs/SECURITY-BOUNDARIES.md) and [private reporting](SECURITY.md)
- [Validation evidence](docs/V0.2.0-VALIDATION.md) and [release checklist](docs/RELEASE-CHECKLIST.md)
- [Complete artifact index](docs/ARTIFACTS.md)
- [Dependencies/licenses](docs/THIRD-PARTY.md), [changelog](CHANGELOG.md), [contributing](CONTRIBUTING.md)

## Reference source, not laptop runtime

[reference/](reference/README.md) preserves tested, environment-independent
Azure/Dell/EVE, telemetry and advisory AI/OpenShell patterns. These are not
installed by the quickstart, a cloud installer, current provider-availability
evidence or expanded platform support. The [reference deployment](docs/REFERENCE-DEPLOYMENT.md)
documents its separate historical validation boundary.

## License

Apache License 2.0: [LICENSE](LICENSE), [NOTICE](NOTICE).
Third-party components retain their own licenses. No affiliation or endorsement
by referenced vendors is implied.
