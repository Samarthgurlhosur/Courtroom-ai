#!/bin/bash
set -e
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"
echo "Starting NYAYA AI Auth Portal on http://127.0.0.1:8001 ..."
python3 server.py
