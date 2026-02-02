#!/bin/bash
set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

ACE_STEP_PORT=5002
BACKEND_PORT=3000

cleanup() {
  echo "Shutting down..."
  kill $ACE_PID $BACKEND_PID 2>/dev/null
  wait $ACE_PID $BACKEND_PID 2>/dev/null
  echo "All services stopped."
}
trap cleanup EXIT INT TERM

echo "Starting ACE-Step on port $ACE_STEP_PORT..."
(cd "$PROJECT_DIR/ACE-Step" && source venv/bin/activate && uvicorn serve:app --host 0.0.0.0 --port $ACE_STEP_PORT) &
ACE_PID=$!

echo "Starting Backend on port $BACKEND_PORT..."
cd "$PROJECT_DIR/backend"
node src/index.js &
BACKEND_PID=$!

echo ""
echo "Music Generation services running:"
echo "  ACE-Step : http://localhost:$ACE_STEP_PORT"
echo "  Backend  : http://localhost:$BACKEND_PORT"
echo ""
echo "Press Ctrl+C to stop all."

wait
