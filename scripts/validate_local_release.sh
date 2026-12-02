#!/bin/sh
# SPDX-License-Identifier: Apache-2.0
set -eu
ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"
node --test local/tests/*.test.mjs
node scripts/check_compose_isolation.mjs
node scripts/validate_v020_runtime.mjs
node scripts/check_markdown_links.mjs .
ROBOSTEW_ALLOW_PUBLIC_GIT=1 ./scripts/audit_public_snapshot.sh .
printf 'Local development checks passed; this is not publication approval.\n'
