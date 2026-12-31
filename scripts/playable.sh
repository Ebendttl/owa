#!/bin/bash
# Copies old versions that need no server into public/play, so visitors can use them. Usage: scripts/playable.sh
LAB=${OWA_LAB:-$HOME/projects/owa-lab}; OUT=$PWD/public/play; rm -rf "$OUT"; mkdir -p "$OUT"
static() { d=$OUT/$1; mkdir -p "$d"; git -C "$2" archive "$3" $4 | tar -x -C "$d" ${5:+--strip-components=$5}; grep -rlE '(src|href)="/' "$d" --include=index.html | xargs -r sed -i -E 's#(src|href)="/([^/])#\1="./\2#g'; }
T=$HOME/portfolio-projects/trackr
for p in "trackr-1 a319027" "trackr-2 ba95e03" "trackr-3 7721abf"; do set -- $p; static $1 $T $2 "index.html trackr/styles.css trackr/scripts.js trackr/public"; done
static iq-1 $HOME/portfolio-projects/iq-gen 2bf1b2e2 "index.html app.js style.css"
static chain-1 $HOME/chain-reaction 31ae8f4 app 1
vite() { r=$LAB/pools/$2/w/$1-build; rm -rf $r; mkdir -p $r; git -C "$3" archive $4 | tar -x -C $r --exclude=node_modules --exclude=dist; (cd $r/$5 && node $LAB/pools/$2/node_modules/vite/bin/vite.js build --base ./ --outDir "$OUT/$1" --emptyOutDir > $r.log 2>&1 && echo "$1 built" || echo "$1 failed"); }
M=$HOME/portfolio-projects/mealmagic
vite meal-1 mealmagic $M b033f61 . & vite meal-2 mealmagic $M fe8f7dc . & vite meal-3 mealmagic $M 95abb14 . & vite meal-4 mealmagic $M d80bb3c . & wait
du -sh "$OUT"/* | sort -h
