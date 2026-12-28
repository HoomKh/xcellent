#!/bin/zsh
cd "$(dirname "$0")"
node --disable-warning=ExperimentalWarning src/server.ts
