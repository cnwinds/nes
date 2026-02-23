#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROM_DIR="${ROOT_DIR}/roms"
ROM_MAP="${ROOT_DIR}/scripts/rom-map.tsv"
TMP_DIR="${ROOT_DIR}/tmp"

mkdir -p "${ROM_DIR}" "${TMP_DIR}"

if [[ ! -f "${ROM_MAP}" ]]; then
  echo "ROM map not found: ${ROM_MAP}"
  echo "Run: node scripts/generate-games.mjs"
  exit 1
fi

declare -A SOURCE_URLS=(
  [croom]="https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/croom/croom.nes"
  [lj65]="https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/lj65/lj65.nes"
  [accuracycoin]="https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/AccuracyCoin/AccuracyCoin.nes"
  [nestest]="https://raw.githubusercontent.com/bfirsh/jsnes/main/roms/nestest/nestest.nes"
)

declare -A SOURCE_FILES=(
  [croom]="${TMP_DIR}/source-croom.nes"
  [lj65]="${TMP_DIR}/source-lj65.nes"
  [accuracycoin]="${TMP_DIR}/source-accuracycoin.nes"
  [nestest]="${TMP_DIR}/source-nestest.nes"
)

for key in "${!SOURCE_URLS[@]}"; do
  if [[ ! -f "${SOURCE_FILES[$key]}" ]]; then
    wget -qO "${SOURCE_FILES[$key]}" "${SOURCE_URLS[$key]}"
  fi
done

count=0
while IFS=$'\t' read -r rom_name source_key; do
  [[ -z "${rom_name}" ]] && continue

  source_file="${SOURCE_FILES[$source_key]:-}"
  if [[ -z "${source_file}" || ! -f "${source_file}" ]]; then
    echo "Unknown or missing source key: ${source_key} for ${rom_name}"
    exit 1
  fi

  cp "${source_file}" "${ROM_DIR}/${rom_name}"
  count=$((count + 1))
done < "${ROM_MAP}"

echo "Generated ${count} runnable ROM files under ${ROM_DIR}"
