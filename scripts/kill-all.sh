#!/bin/bash
for port in 3000 5001 5002 5003; do
  pid=$(lsof -ti:$port 2>/dev/null)
  if [ -n "$pid" ]; then
    kill $pid 2>/dev/null
    echo "Killed port $port (PID $pid)"
  fi
done
echo "Done."
