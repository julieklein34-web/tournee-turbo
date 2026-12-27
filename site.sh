#!/bin/bash
# Prépare la version web dans le dossier donné : liste des fichiers et numéro de version pour l'usage hors ligne
set -e
rm -rf "$1"; cp -R "$(dirname "$0")/www" "$1"; cd "$1"
L=$(find . -type f ! -name sw.js ! -name '*.txt' | sort | sed "s/.*/'&'/" | paste -sd, -)
H=$(find . -type f | sort | xargs cat | sha256sum | cut -c1-12)
sed -i "s#/\*__FICHIERS__\*/#$L#; s#__VERSION__#$H#" sw.js
sed -i "s#__DATE__#du $(date +%d/%m/%Y), ${H:0:4}#" index.html
