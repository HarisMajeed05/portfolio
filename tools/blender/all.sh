#!/usr/bin/env bash
# bakes rooms and copies the results into public/g. usage: GALLERY=folder BLENDER=blender.exe all.sh samples room...
set -e; cd "$(dirname "$0")/../.."; S=$1; shift
"$BLENDER" -b --factory-startup -P tools/blender/bake.py -- 2048 $S "$@" 2>&1 | grep -E "BAKED|Error|line [0-9]+"
"$GALLERY/venv/Scripts/python" tools/blender/maps.py public/g "$@"; for n in "$@"; do cp "$GALLERY/out/$n.bin.gz" public/g/; done
