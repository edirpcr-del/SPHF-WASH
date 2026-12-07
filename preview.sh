#!/usr/bin/env bash
# Preview the dashboard on this computer before publishing (needs Python 3)
cd "$(dirname "$0")"
( sleep 1; (xdg-open http://localhost:8000 || open http://localhost:8000) >/dev/null 2>&1 ) &
python3 -m http.server 8000
