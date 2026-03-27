#!/bin/bash
# ============================================
# SaloniG Manual Deploy Script
# Usage: bash deploy.sh [frontend|backend|all]
# ============================================

set -e

NETLIFY_QA_SITE_ID="773d2c84-6120-45b7-82fc-4767c8fa3572"
NETLIFY_DEV_SITE_ID="99783706-ee3c-4262-a59d-551478fc55b2"
AZURE_QA_APP="salonig-qa-api"
AZURE_DEV_APP="salonig-dev-api"

deploy_frontend() {
  echo "🔨 Building frontend..."
  npx vite build

  # Write redirects for QA
  cat > dist/client/_redirects << REDIRECTS
/api/*  https://${AZURE_QA_APP}.azurewebsites.net/api/:splat  200
/uploads/*  https://${AZURE_QA_APP}.azurewebsites.net/uploads/:splat  200
/*  /index.html  200
REDIRECTS

  echo "🚀 Deploying frontend to Netlify (QA)..."
  npx netlify deploy --prod --dir=dist/client --site=$NETLIFY_QA_SITE_ID

  echo ""
  echo "✅ Frontend deployed to: https://salonig-qa.netlify.app"
}

deploy_backend() {
  echo "🔨 Building backend..."
  npx tsc -p tsconfig.server.json

  echo "🚀 Deploying backend to Azure (QA)..."
  # Method 1: ZIP deploy (recommended)
  # Create deployment package
  mkdir -p .deploy-temp
  cp -r dist/server .deploy-temp/
  cp package.json .deploy-temp/
  cp package-lock.json .deploy-temp/

  # Install production deps only
  cd .deploy-temp
  npm ci --production 2>/dev/null || npm install --production

  # ZIP and deploy
  zip -r ../deploy.zip . -x "node_modules/.cache/*"
  cd ..

  az webapp deploy --resource-group SaloniG --name $AZURE_QA_APP --src-path deploy.zip --type zip

  # Cleanup
  rm -rf .deploy-temp deploy.zip

  echo ""
  echo "✅ Backend deployed to: https://${AZURE_QA_APP}.azurewebsites.net"
}

# Parse argument
case "${1:-all}" in
  frontend|fe|f)
    deploy_frontend
    ;;
  backend|be|b)
    deploy_backend
    ;;
  all|both)
    deploy_frontend
    echo ""
    deploy_backend
    ;;
  *)
    echo "Usage: bash deploy.sh [frontend|backend|all]"
    echo ""
    echo "  frontend (fe, f) - Build & deploy frontend to Netlify"
    echo "  backend  (be, b) - Build & deploy backend to Azure"
    echo "  all      (both)  - Deploy both (default)"
    ;;
esac
