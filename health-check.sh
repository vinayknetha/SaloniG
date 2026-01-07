#!/bin/bash
set -euo pipefail

# Health check script for deployment verification
# Usage: ./health-check.sh [URL]

URL=${1:-http://localhost:5000}

echo "🔍 Checking health of: $URL"
echo ""

# Check health endpoint
echo "📡 Testing health endpoint..."
if ! response=$(curl -s -o /dev/null -w "%{http_code}" "$URL/health" 2>&1); then
    echo "❌ Failed to connect to health endpoint"
    exit 1
fi

if [ "$response" = "200" ]; then
    echo "✅ Health check passed (Status: $response)"
else
    echo "❌ Health check failed (Status: $response)"
    exit 1
fi

# Check API endpoint (optional - requires database)
echo "📡 Testing API endpoint..."
if ! api_response=$(curl -s -o /dev/null -w "%{http_code}" "$URL/api/stores" 2>&1); then
    echo "⚠️  Warning: Could not connect to API endpoint"
else
    if [ "$api_response" = "200" ]; then
        echo "✅ API is healthy (Status: $api_response)"
    else
        echo "⚠️  Warning: API check returned status $api_response"
    fi
fi

echo ""
echo "✅ All health checks passed!"
exit 0
