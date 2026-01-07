#!/bin/bash

# Health check script for deployment verification
# Usage: ./health-check.sh [URL]

URL=${1:-http://localhost:5000}

echo "🔍 Checking health of: $URL"
echo ""

# Check API endpoint
echo "📡 Testing API endpoint..."
response=$(curl -s -o /dev/null -w "%{http_code}" "$URL/api/stores")

if [ "$response" = "200" ]; then
    echo "✅ API is healthy (Status: $response)"
else
    echo "❌ API check failed (Status: $response)"
    exit 1
fi

echo ""
echo "✅ All health checks passed!"
exit 0
