#!/bin/bash
export DATABASE_URL="file:./dev.db"
export PORT=3001
export NODE_ENV=development
export CLIENT_URL=http://localhost:5173
export SESSION_SECRET="dev-secret-change-in-production-use-64-chars-min"

node dist/server/index.js
