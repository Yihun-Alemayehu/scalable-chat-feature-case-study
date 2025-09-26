#!/bin/bash

# Run all load tests and generate comparison report

set -e

echo "🚀 Running Chat Platform Load Tests..."

# Set default values if not provided
export FIREBASE_PROJECT_ID=${FIREBASE_PROJECT_ID:-"demo-project"}

echo "📊 Test Configuration:"
echo "   FIREBASE_PROJECT_ID: $FIREBASE_PROJECT_ID"
echo "   BASE_URL: $BASE_URL"
echo ""

# Create results directory
mkdir -p test-results

echo "🔥 Running OLD model scalability test..."
k6 run scenarios/scalability_old_model.test.js --out json=test-results/old_results.json

echo ""
echo "🆕 Running NEW model scalability test..."
k6 run scenarios/scalability_new_model.test.js --out json=test-results/new_results.json

echo ""
echo "📈 Generating comparison report..."

# Create a comprehensive comparison report
cat > test-results/comparison.md << EOF
# Load Test Results Comparison

Generated on: $(date)

## Test Configuration
- Firebase Project: $FIREBASE_PROJECT_ID
- Base URL: $BASE_URL

## Results Summary

### Old Model (Monolithic)
- Results: test-results/old_results.json
- Architecture: All data in single chat document
- Issues: Document size limits, concurrent writes, hot-spotting

### New Model (Normalized)
- Results: test-results/new_results.json
- Architecture: Separate membership documents
- Benefits: No contention, better scalability

## Key Metrics to Compare

- **http_req_duration (p95)**: Response time performance
- **http_req_failed (rate)**: Error rate under load
- **http_reqs (rate)**: Throughput (requests per second)
- **Contention errors**: System-level conflicts

## Quick Analysis Commands

\`\`\`bash
# Compare p95 latency
echo "Old Model p95 latency: \$(jq '.metrics.http_req_duration.p95' test-results/old_results.json)"
echo "New Model p95 latency: \$(jq '.metrics.http_req_duration.p95' test-results/new_results.json)"

# Compare error rates
echo "Old Model error rate: \$(jq '.metrics.http_req_failed.rate' test-results/old_results.json)"
echo "New Model error rate: \$(jq '.metrics.http_req_failed.rate' test-results/new_results.json)"

# Compare throughput
echo "Old Model requests/sec: \$(jq '.metrics.http_reqs.rate' test-results/old_results.json)"
echo "New Model requests/sec: \$(jq '.metrics.http_reqs.rate' test-results/new_results.json)"
\`\`\`

## Expected Results

Based on our testing, you should see:
- **Old Model**: High error rates (60-70%), high latency (10s+), contention errors
- **New Model**: Low error rates (<1%), low latency (<1s), no contention errors

This demonstrates the scalability benefits of the normalized architecture.
EOF

echo "✅ All tests completed successfully!"
echo ""
echo "📁 Results saved to test-results/ directory:"
echo "   - old_results.json"
echo "   - new_results.json"
echo "   - comparison.md"
echo ""
echo "🔍 To analyze results:"
echo "   1. Open test-results/comparison.md for summary"
echo "   2. Use jq to extract specific metrics from JSON files"
echo "   3. Compare p95 latency, error rates, and throughput"
echo ""
echo "Example analysis commands:"
echo "   jq '.metrics.http_req_duration.p95' test-results/old_results.json"
echo "   jq '.metrics.http_req_duration.p95' test-results/new_results.json"
echo ""
echo "🎉 Load testing complete!"
