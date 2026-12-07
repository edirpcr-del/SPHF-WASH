#!/usr/bin/env bash
# Publish the latest Excel data to the SPHF WASH dashboard (macOS / Linux)
cd "$(dirname "$0")"
git add -A
git commit -m "Data update $(date '+%Y-%m-%d %H:%M')" || echo "Nothing new to publish."
git push
echo "Done. Vercel will publish the update in about a minute."
