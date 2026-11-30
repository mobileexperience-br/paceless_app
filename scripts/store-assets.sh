#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/store/google-play"
bold="$(ls "$root"/node_modules/@expo-google-fonts/inter/700Bold/*.ttf | head -1)"
regular="$(ls "$root"/node_modules/@expo-google-fonts/inter/400Regular/*.ttf | head -1)"
title="${STORE_TITLE:-Corra no seu ritmo.}"
subtitle="${STORE_SUBTITLE:-Planos de corrida, GPS e evolução semanal}"

mkdir -p "$out"

magick -size 2048x2048 xc:'#111111' xc:'#BCD243' \
  \( "$root/assets/icon.png" -fuzz 10% -trim +repage -resize 1480x -colorspace gray -level 20%,60% \
  -morphology Dilate Disk:7 -background black -gravity center -extent 2048x2048 \) \
  -compose over -composite -resize 512x512 -alpha off -strip PNG24:"$out/icon-512.png"

magick -size 1024x500 xc:'#111111' \
  \( "$root/assets/hero-welcome.jpg" -resize 1024x -crop 1024x500+0+520 +repage -fill black -colorize 50% \) \
  -compose over -composite \
  \( -size 500x620 gradient:'rgba(0,0,0,0.75)-rgba(0,0,0,0)' -rotate -90 \) -geometry +0+0 -compose over -composite \
  \( "$root/assets/logo-mark.png" -resize 230x230 \) -geometry +72+40 -compose over -composite \
  -font "$bold" -pointsize 52 -fill white -annotate +80+330 "$title" \
  -font "$regular" -pointsize 28 -fill '#BCD243' -annotate +82+378 "$subtitle" \
  -depth 8 -alpha off -strip PNG24:"$out/feature-1024x500.png"

echo "Gerado em $out"
