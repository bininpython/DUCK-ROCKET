#!/bin/sh
# Instala a curva de empuxo KNSU 38 mm (H200) no OpenRocket (Linux / macOS)
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ "$(uname)" = "Darwin" ]; then DEST="$HOME/Library/Application Support/OpenRocket/ThrustCurves"; else DEST="$HOME/.openrocket/ThrustCurves"; fi
mkdir -p "$DEST" && cp "$DIR"/motores/*.eng "$DEST"/ && echo "Motores instalados em: $DEST (reabra o OpenRocket)"
