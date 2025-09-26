#!/bin/bash

# Chat Platform Load Testing Setup Script
# This script helps set up the load testing environment

set -e

echo "🚀 Setting up Chat Platform Load Testing Suite..."

# Check if k6 is installed
if ! command -v k6 &> /dev/null; then
    echo "❌ k6 is not installed. Please install k6 first:"
    echo "   https://k6.io/docs/getting-started/installation/"
    exit 1
fi

echo "✅ k6 is installed: $(k6 version)"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first:"
    echo "   https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js is installed: $(node --version)"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Install Cloud Functions dependencies
echo "📦 Installing Cloud Functions dependencies..."
cd cloud-functions && npm install && cd ..

# Check environment variables
echo "🔧 Checking environment variables..."

if [ -z "$FIREBASE_PROJECT_ID" ]; then
    echo "⚠️  FIREBASE_PROJECT_ID not set."
    echo "   Set it with: export FIREBASE_PROJECT_ID='your-project-id'"
    echo "   Or copy env.example to .env and configure there"
fi

if [ -z "$SERVICE_ACCOUNT_KEY_JSON" ]; then
    echo "⚠️  SERVICE_ACCOUNT_KEY_JSON not set."
    echo "   Set it with: export SERVICE_ACCOUNT_KEY_JSON='{\"type\":\"service_account\",...}'"
    echo "   Or copy env.example to .env and configure there"
fi

# Check if Firebase CLI is installed (optional)
if command -v firebase &> /dev/null; then
    echo "✅ Firebase CLI is installed: $(firebase --version)"
else
    echo "⚠️  Firebase CLI not installed. Install it for deployment:"
    echo "   npm install -g firebase-tools"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Set your environment variables:"
echo "   cp env.example .env"
echo "   # Edit .env with your Firebase project details"
echo ""
echo "2. Deploy Cloud Functions:"
echo "   firebase login"
echo "   firebase use your-project-id"
echo "   npm run deploy"
echo ""
echo "3. Run the load tests:"
echo "   npm run test:old    # Test old model"
echo "   npm run test:new    # Test new model"
echo "   npm run test:all    # Run both tests"
echo ""
echo "Happy load testing! 🚀"
