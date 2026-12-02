#!/bin/sh
# SPDX-License-Identifier: Apache-2.0
set -eu
ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
REPORT_DIR=${1:-$(mktemp -d "${TMPDIR:-/tmp}/robostew-security.XXXXXX")}
[ -d "$REPORT_DIR" ] || { printf 'Create the report directory first.\n' >&2; exit 1; }
REPORT_DIR=$(CDPATH= cd -- "$REPORT_DIR" && pwd)
PROJECT_NAME=${ROBOSTEW_INSTANCE:-robostew-v020}
case "$PROJECT_NAME" in robostew-*) ;; *) exit 1;; esac
case "$PROJECT_NAME" in *[!a-z0-9-]*|*-|?????????????????????????????????????????????????*) exit 1;; esac
TRIVY=aquasec/trivy@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
GITLEAKS=ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
scan() { docker run --rm --mount "type=bind,source=$REPORT_DIR,target=/reports" "$TRIVY" "$@"; }
docker run --rm --network none --mount "type=bind,source=$ROOT_DIR,target=/source,readonly" --mount "type=bind,source=$REPORT_DIR,target=/reports" "$GITLEAKS" dir /source --redact --report-format json --report-path /reports/gitleaks.json
docker run --rm --mount "type=bind,source=$ROOT_DIR,target=/source,readonly" --mount "type=bind,source=$REPORT_DIR,target=/reports" "$TRIVY" fs --cache-dir /reports/cache --skip-dirs /source/.git --scanners vuln,secret,misconfig --severity HIGH,CRITICAL --format json --output /reports/source-scan.json --exit-code 1 /source
for component in control-plane state-store; do
  docker save --output "$REPORT_DIR/$component.tar" "$PROJECT_NAME/$component:0.2.0"
  scan image --cache-dir /reports/cache --input "/reports/$component.tar" --scanners vuln,secret --severity HIGH,CRITICAL --format json --output "/reports/$component-scan.json" --exit-code 1
  scan image --cache-dir /reports/cache --input "/reports/$component.tar" --format cyclonedx --output "/reports/$component.cdx.json"
done
printf 'PASS: source/configuration, redacted secrets and both local image gates. Reports stay local.\n'
