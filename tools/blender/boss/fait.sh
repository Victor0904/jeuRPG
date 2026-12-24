#!/bin/sh
# Raccourci d'atelier : fabrique, compresse, photographie.  sh tools/blender/boss/fait.sh grolk "forme peint res=1024" "vue=angles" "vue=tete" …
export MSYS_NO_PATHCONV=1; cd "$(dirname "$0")/../../.."; b=$1; o=$2; shift 2; BL="C:/Users/rescue123/AppData/Local/Programs/Blender/blender-5.2.4-windows-x64/blender.exe"
[ -n "$o" ] && { "$BL" -b --factory-startup -P tools/blender/boss/boss.py -- $b $o 2>&1 > captures/boss_modeles/$b.log; grep -E "Error|error|Traceback|line [0-9]|total|dépliage|texels|peint|écrit|fini|vide" captures/boss_modeles/$b.log ; node tools/blender/boss/boss.mjs $b || exit 1; }
[ $# -gt 0 ] && node tools/blender/boss/photo.mjs $b "$@"
