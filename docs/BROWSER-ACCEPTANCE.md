<!-- SPDX-License-Identifier: Apache-2.0 -->

# Browser acceptance procedure

Use the actual local dashboard and one disposable or approved demo instance.
Browser-engine checks complement, not replace, the automated controller tests
in local/tests/browser-controller.test.mjs, which use a small DOM double.

1. Open overview; verify simulation label, fresh measurements and five robot links.
2. Open all five robots; confirm robot-specific metrics and dependency links.
3. Open service and related incident; follow affected robot links and return.
4. Tab/Enter through native links; use Skip to evidence without changing the
   selected entity; keep focus through at least two automatic refreshes.
5. Click noninteractive main content; verify no large yellow outline.
6. Run bounded slow/errors scenarios; see passing probe but degraded measured
   outcomes; inspect incident opening targets and affected aliases.
7. Restore healthy inputs; verify sustained recovery, not immediate closure.
8. Pause delivery; inspect stale and expired last-known evidence without current
   healthy counts or a false stopped-service claim.
9. Temporarily stop only the selected instance's state store; verify explicit
   unavailable state/age, stable return-link focus across polls and recovery
   after store restart. Restore the store even if the check fails.
10. Visit an unknown route and missing entity; verify unavailable presentation and
    stable keyboard return navigation. Check empty/insufficient/loading states.
11. Inspect desktop and narrow responsive layouts for page-level horizontal
    overflow, readable evidence and keyboard focus. Tables may scroll locally.
12. Capture content-only screenshots; exclude browser chrome/URLs and private data.

Record actual results and limits in [validation](V0.2.0-VALIDATION.md). This is
not certification for every browser, assistive technology or contrast mode.
