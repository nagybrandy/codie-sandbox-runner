#!/usr/bin/env sh
# Telepíti a leggyakoribb futtatókat a Piston konténerben.
# Futtasd a repo gyökeréből: ./scripts/install-runtimes.sh

set -eu

COMPOSE="${COMPOSE:-docker compose}"
CLI='node /piston/cli/index.js'

echo "Installing Piston packages (python, javascript, csharp, php, c++)…"
$COMPOSE exec -T piston sh -lc "$CLI ppman install python" || true
$COMPOSE exec -T piston sh -lc "$CLI ppman install javascript" || true
$COMPOSE exec -T piston sh -lc "$CLI ppman install csharp" || true
$COMPOSE exec -T piston sh -lc "$CLI ppman install php" || true
$COMPOSE exec -T piston sh -lc "$CLI ppman install 'c++'" || true

echo "Installed runtimes (summary):"
$COMPOSE exec -T piston sh -lc "$CLI ppman list" || true
