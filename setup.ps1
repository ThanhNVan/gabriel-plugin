# Setup for Windows. All the work is in src/setup.ts; this file only passes the flags on.
node "$PSScriptRoot/src/setup.ts" @args
exit $LASTEXITCODE
