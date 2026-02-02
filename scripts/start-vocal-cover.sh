#!/bin/bash
set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

DEMUCS_PORT=5001
SEED_VC_PORT=5003
BACKEND_PORT=3000

cleanup() {
  echo "Shutting down..."
  kill $DEMUCS_PID $SEED_VC_PID $BACKEND_PID 2>/dev/null
  wait $DEMUCS_PID $SEED_VC_PID $BACKEND_PID 2>/dev/null
  echo "All services stopped."
}
trap cleanup EXIT INT TERM

echo "Starting Demucs on port $DEMUCS_PORT..."
(cd "$PROJECT_DIR/demucs" && source venv/bin/activate && uvicorn serve:app --host 0.0.0.0 --port $DEMUCS_PORT) &
DEMUCS_PID=$!

echo "Starting Seed-VC on port $SEED_VC_PORT..."
(cd "$PROJECT_DIR/seed-vc" && source venv/bin/activate && uvicorn serve:app --host 0.0.0.0 --port $SEED_VC_PORT) &
SEED_VC_PID=$!

echo "Starting Backend on port $BACKEND_PORT..."
cd "$PROJECT_DIR/backend"
node src/index.js &
BACKEND_PID=$!

echo ""
echo "Vocal Cover services running:"
echo "  Demucs   : http://localhost:$DEMUCS_PORT"
echo "  Seed-VC  : http://localhost:$SEED_VC_PORT"
echo "  Backend  : http://localhost:$BACKEND_PORT"
echo ""
echo "Press Ctrl+C to stop all."

wait
