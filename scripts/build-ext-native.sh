#!/usr/bin/env bash
# ============================================================================
# TiicoHome - CrowdSec EXT - Native Linux ARM64 Build
# ============================================================================
#
# File          : build-ext-native.sh
# Location      : scripts/
# Version       : 0.1.0
# Date          : 2026-11-29
# Author        : tiico0
#
# Component     : CrowdSec Web UI - EXT integration
# Target        : EXT GUI V0.1.0
# Upstream      : CrowdSec Web UI 2026.11.12
#
# DESCRIPTION
# ----------------------------------------------------------------------------
# Build and package the native Linux ARM64 application.
#
# OBJECTIVES
# ----------------------------------------------------------------------------
# - Validate build environment and metadata.
# - Verify native SQLite support.
# - Build frontend and backend.
# - Prepare immutable GeoNames data.
# - Remove development dependencies.
# - Create a relocatable native runtime archive.
# - Verify the extracted runtime archive.
# - Generate a build manifest and SHA-256 checksum.
#
# DEPENDENCIES
# ----------------------------------------------------------------------------
# Debian 13 Trixie, Linux ARM64.
# Node.js 24.22.2, pnpm 12.16.1.
# Standard Linux utilities and upstream build scripts.
#
# EXECUTION
# ----------------------------------------------------------------------------
# Invoked by Dockerfile.ext-native.
# Working directory: /app.
# Output directory: /output.
#
# SUPERVISION
# ----------------------------------------------------------------------------
# Non-zero exit status on any build or qualification failure.
#
# SECURITY
# ----------------------------------------------------------------------------
# Explicit runtime file allowlist.
# No production configuration or database.
# No credentials or deployment operations.
# Reject absolute or escaping symbolic links.
# Do not execute the application against production data.
#
# MAINTENANCE
# ----------------------------------------------------------------------------
# Keep runtime packaging aligned with upstream dependencies.
# Review the archive allowlist when upstream changes.
#
# HISTORY
# ----------------------------------------------------------------------------
# 0.1.0 - 2026-11-29
# Initial native Linux ARM64 build and packaging.
#
# SPDX-License-Identifier: AGPL-3.0-only
# ============================================================================

set -Eeuo pipefail

umask 022

readonly OUTPUT_DIR="/output"
readonly APP_DIR="/app"

log() {
    printf '[EXT-NATIVE] %s\n' "$*"
}

fail() {
    log "ERROR: $*" >&2
    exit 1
}

cd "$APP_DIR"

log "===== BUILD ENVIRONMENT ====="

[[ "$(uname -s)" == "Linux" ]] \
    || fail "Linux required"

[[ "$(uname -m)" == "aarch64" ]] \
    || fail "ARM64 required"

[[ "$(node --version)" == "v24.22.2" ]] \
    || fail "Unexpected Node.js version"

[[ "$(pnpm --version)" == "12.16.1" ]] \
    || fail "Unexpected pnpm version"

[[ "$(node -p 'process.arch')" == "arm64" ]] \
    || fail "Unexpected Node.js architecture"

source /etc/os-release

[[ "$ID" == "debian" ]] \
    || fail "Debian required"

[[ "$VERSION_CODENAME" == "trixie" ]] \
    || fail "Debian Trixie required"

: "${EXT_VERSION:?Missing EXT_VERSION}"
: "${SOURCE_COMMIT:?Missing SOURCE_COMMIT}"
: "${VITE_VERSION:?Missing VITE_VERSION}"
: "${VITE_COMMIT_HASH:?Missing VITE_COMMIT_HASH}"
: "${VITE_BUILD_DATE:?Missing VITE_BUILD_DATE}"
: "${VITE_REPO_URL:?Missing VITE_REPO_URL}"
: "${VITE_BRANCH:?Missing VITE_BRANCH}"

[[ "$EXT_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] \
    || fail "Invalid EXT version"

[[ "$SOURCE_COMMIT" =~ ^[a-f0-9]{40}$ ]] \
    || fail "Invalid source commit"

readonly PACKAGE_NAME="crowdsec-web-ui-ext-v${EXT_VERSION}-linux-arm64"
readonly ARCHIVE="${PACKAGE_NAME}.tar.gz"

WORK_DIR="$(mktemp -d)"

trap 'rm -rf -- "$WORK_DIR"' EXIT

readonly STAGING="$WORK_DIR/staging/$PACKAGE_NAME"
readonly EXTRACTION="$WORK_DIR/extracted"

mkdir -p \
    "$OUTPUT_DIR" \
    "$STAGING" \
    "$EXTRACTION"

log "===== NATIVE DEPENDENCIES ====="

pnpm run ensure:native-deps

log "===== GEONAMES ====="

pnpm run geocoder:data

test -d geonames

test -n "$(find geonames -type f -print -quit)"

log "===== APPLICATION BUILD ====="

export NODE_ENV=production

pnpm run build

test -f dist/server/index.js
test -f dist/server/query-worker.js
test -f dist/server/sync-worker.js
test -f dist/server/statistics-worker.js
test -f dist/client/index.html

log "===== PRODUCTION DEPENDENCIES ====="

pnpm prune --prod

pnpm run ensure:native-deps

log "===== RUNTIME STAGING ====="

cp -a \
    dist \
    node_modules \
    geonames \
    package.json \
    pnpm-workspace.yaml \
    pnpm-lock.yaml \
    "$STAGING/"

mkdir -p "$STAGING/scripts"

cp -a \
    scripts/ensure-native-deps.mjs \
    scripts/download-geonames-data.mjs \
    scripts/geonames-snapshot.mjs \
    "$STAGING/scripts/"

cp -a LICENSE* "$STAGING/"

log "===== BUILD MANIFEST ====="

export EXT_VERSION SOURCE_COMMIT
export VITE_VERSION VITE_COMMIT_HASH
export VITE_BUILD_DATE VITE_REPO_URL VITE_BRANCH

export BUILD_PNPM_VERSION
BUILD_PNPM_VERSION="$(pnpm --version)"

node --input-type=module - "$STAGING" <<'JS'
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];

const manifest = {
  manifest_schema: 1,
  component: 'crowdsec-web-ui-ext',
  ext_version: process.env.EXT_VERSION,
  application_version: process.env.VITE_VERSION,
  source_commit: process.env.SOURCE_COMMIT,
  source_repository: process.env.VITE_REPO_URL,
  source_branch: process.env.VITE_BRANCH,
  build_date: process.env.VITE_BUILD_DATE,
  architecture: process.arch,
  platform: process.platform,
  distribution: 'Debian 13 Trixie',
  node_version: process.version,
  node_abi: process.versions.modules,
  pnpm_version: process.env.BUILD_PNPM_VERSION,
  deployment_mode: 'native',
  snapshot_schema: 1,
};

fs.writeFileSync(
  path.join(root, 'BUILD-MANIFEST.json'),
  JSON.stringify(manifest, null, 2) + '\n',
);

console.log(JSON.stringify(manifest, null, 2));
JS

log "===== SYMBOLIC LINK QUALIFICATION ====="

python3 - "$STAGING" <<'PY'
import os
import sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()

count = 0

for directory, subdirectories, files in os.walk(
    root,
    followlinks=False,
):
    for name in subdirectories + files:
        item = Path(directory) / name

        if not item.is_symlink():
            continue

        count += 1

        target = os.readlink(item)

        if os.path.isabs(target):
            raise SystemExit(
                f"Absolute symbolic link: {item}"
            )

        resolved = item.resolve()

        if not resolved.is_relative_to(root):
            raise SystemExit(
                f"Escaping symbolic link: {item}"
            )

        if not resolved.exists():
            raise SystemExit(
                f"Broken symbolic link: {item}"
            )

print(f"Qualified symbolic links: {count}")
PY

log "===== CREATE NATIVE ARCHIVE ====="

tar \
    --sort=name \
    --numeric-owner \
    --owner=0 \
    --group=0 \
    -C "$WORK_DIR/staging" \
    -czf "$OUTPUT_DIR/$ARCHIVE" \
    "$PACKAGE_NAME"

log "===== RELOCATABLE ARCHIVE QUALIFICATION ====="

tar \
    -xzf "$OUTPUT_DIR/$ARCHIVE" \
    -C "$EXTRACTION"

cd "$EXTRACTION/$PACKAGE_NAME"

node --input-type=module <<'JS'
import fs from 'node:fs';
import Database from 'better-sqlite3';

if (process.platform !== 'linux') {
  throw new Error('Unexpected runtime platform');
}

if (process.arch !== 'arm64') {
  throw new Error('Unexpected runtime architecture');
}

const database = new Database(':memory:');

try {
  database.exec(
    'CREATE TABLE qualification (value INTEGER NOT NULL)',
  );

  database.prepare(
    'INSERT INTO qualification VALUES (?)',
  ).run(42);

  const result = database.prepare(
    'SELECT value FROM qualification',
  ).get();

  if (result.value !== 42) {
    throw new Error('SQLite qualification failed');
  }

  const integrity = database.pragma(
    'integrity_check',
    { simple: true },
  );

  if (integrity !== 'ok') {
    throw new Error('SQLite integrity check failed');
  }

  console.log('SQLite read/write/integrity: PASS');
} finally {
  database.close();
}

for (const file of [
  'dist/server/index.js',
  'dist/server/query-worker.js',
  'dist/server/sync-worker.js',
  'dist/server/statistics-worker.js',
  'dist/client/index.html',
  'BUILD-MANIFEST.json',
]) {
  if (!fs.statSync(file).isFile()) {
    throw new Error(`Missing runtime file: ${file}`);
  }
}

console.log('Runtime files: PASS');
JS

log "===== BACKEND SYNTAX QUALIFICATION ====="

for file in dist/server/*.js
do
    node --check "$file"
done

log "===== SQLITE ARM64 BINARY ====="

find node_modules \
    -type f \
    -name 'linux-arm64.node' \
    -exec file {} \;

log "===== ARCHIVE CHECKSUM ====="

cd "$OUTPUT_DIR"

sha256sum "$ARCHIVE" > "$ARCHIVE.sha256"

sha256sum -c "$ARCHIVE.sha256"

ls -lh \
    "$ARCHIVE" \
    "$ARCHIVE.sha256"

log "===== NATIVE ARM64 BUILD COMPLETE ====="
