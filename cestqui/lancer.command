#!/bin/bash
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  echo "Installation des dépendances..."
  npm install
fi
(sleep 2; open "http://localhost:3333/animateur"; open "http://localhost:3333/") &
node server.js
