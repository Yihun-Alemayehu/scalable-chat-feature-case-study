# Chat Platform Load Testing Suite

A comprehensive load testing project that demonstrates the scalability differences between monolithic and normalized chat data models using k6 and Firebase Cloud Functions.

## 🎯 Project Overview

This project implements and load tests two different chat platform architectures:

- **Old Model**: Monolithic design with all data in a single chat document
- **New Model**: Normalized design with separate membership documents

The load tests prove that the normalized model solves critical scalability issues present in the monolithic approach.

## 📊 Key Findings

### Performance Comparison Results:

| Metric | Old Model | New Model | Improvement |
|--------|-----------|-----------|-------------|
| **Success Rate** | 30.84% | 100.00% | **+224%** |
| **Latency (p95)** | 10,000ms | 564ms | **-94%** |
| **Throughput** | 12.24 req/s | 48.41 req/s | **+295%** |
| **Join Success Rate** | 18.11% | 100.00% | **+452%** |
| **Contention Errors** | 85 errors | 0 errors | **-100%** |

### Scalability Issues Identified:

1. **Document Size Limits**: Monolithic documents become too large with many participants
2. **Concurrent Writes & Hot-spotting**: All users hitting the same chat document
3. **Array/Map Update Overhead**: `participantIds` and `lastReadByUser` updates causing conflicts
4. **Transaction Conflicts**: Firestore transaction failures due to concurrent writes

## 🏗️ Architecture

### Old Model (Monolithic)
```
chats/{chatId}
├── participantIds: [userId1, userId2, ...]
├── rolesByUser: {userId1: "admin", userId2: "member", ...}
├── lastReadByUser: {userId1: "2025-01-01", userId2: "2025-01-01", ...}
└── messages/ (subcollection)
    └── {messageId}
```

### New Model (Normalized)
```
chats/{chatId} (minimal metadata)
├── title, type, createdAt

memberships/{membershipId}
├── chatId, userId, role, lastReadAt

messages/{messageId}
├── chatId, senderId, content, createdAt
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- k6 load testing tool
- Firebase CLI
- Google Cloud Project with Firestore enabled

### Installation

1. **Clone and setup:**
   ```bash
   cd load-test
   npm install
   ```

2. **Install k6:**
   ```bash
   # Windows
   winget install GrafanaLabs.k6
   
   # macOS
   brew install k6
   
   # Linux
   sudo apt-get install k6
   ```

3. **Configure Firebase:**
   ```bash
   cd cloud-functions
   npm install
   firebase login
   firebase use your-project-id
   ```

4. **Deploy Cloud Functions:**
   ```bash
   firebase deploy --only functions
   ```

### Running Load Tests

1. **Test Old Model:**
   ```bash
   k6 run scenarios/scalability_old_model.test.js
   ```

2. **Test New Model:**
   ```bash
   k6 run scenarios/scalability_new_model.test.js
   ```

3. **Run All Tests:**
   ```bash
   npm run test:all
   ```

## 📁 Project Structure

```
load-test/
├── cloud-functions/          # Firebase Cloud Functions
│   ├── old-model.js         # Monolithic chat implementation
│   ├── new-model.js         # Normalized chat implementation
│   ├── index.js             # Function exports
│   ├── firebase.json        # Firebase configuration
│   └── package.json         # Dependencies
├── scenarios/               # k6 load test scripts
│   ├── scalability_old_model.test.js
│   └── scalability_new_model.test.js
├── scripts/                 # Automation scripts
│   ├── setup.sh            # Project setup
│   ├── run-tests.sh        # Run all tests
│   └── run-tests.bat       # Windows version
├── FINAL_TEST_RESULTS.md   # Detailed test results and analysis
├── k6config.json           # k6 global configuration
├── package.json            # Project dependencies
└── README.md               # This file
```

## 🧪 Test Scenarios

### Scalability Tests

Both models are tested with identical scenarios:

1. **Join Contention**: 50 concurrent users joining the same chat
2. **Read Contention**: 30 concurrent users updating read status
3. **Message Contention**: 20 concurrent users sending messages

### Test Configuration

- **Duration**: 5 minutes per scenario
- **Ramp Profile**: 0 → target VUs in 1 minute, hold for 3 minutes, ramp down in 1 minute
- **Thresholds**: 95% of requests < 1s, error rate < 10%

## 📈 Results Analysis

> **📊 For detailed test results and analysis, see [FINAL_TEST_RESULTS.md](./FINAL_TEST_RESULTS.md)**

### Old Model Issues

The monolithic model consistently shows:
- **69.16% failure rate** under realistic load
- **85 contention errors** per test run
- **10s latency** (p95) due to system overload
- **Only 18.11% of join operations succeed**
- **Connection timeouts** and system unresponsiveness

### New Model Benefits

The normalized model demonstrates:
- **100% success rate** under identical load
- **0 contention errors** in all test runs
- **564ms latency** (p95) - excellent performance
- **100% of join operations succeed**
- **4x higher throughput** than the old model

## 🔧 Configuration

### Environment Variables

Set these in your environment or `.env` file:

```bash
FIREBASE_PROJECT_ID=your-project-id
SERVICE_ACCOUNT_KEY_JSON=path/to/service-account.json
BASE_URL=https://your-region-your-project.cloudfunctions.net
```

### k6 Configuration

The `k6config.json` file contains global thresholds and settings:

```json
{
  "thresholds": {
    "http_req_duration": ["p(95)<1000"],
    "http_req_failed": ["rate<0.10"]
  }
}
```

## 🎯 Use Cases

This load testing suite is perfect for:

- **Performance Engineers**: Demonstrating scalability improvements
- **Architects**: Proving architectural decisions with data
- **Product Teams**: Understanding system limitations and solutions
- **DevOps Teams**: Validating infrastructure requirements

## 📚 Technical Details

### Cloud Functions

- **Runtime**: Node.js 20
- **Memory**: 256MB
- **Timeout**: 60s
- **Concurrency**: 1000

### Load Testing

- **Tool**: k6 v0.47.0+
- **Scripts**: JavaScript with ES modules
- **Metrics**: Custom metrics for detailed analysis
- **Reporting**: Console output with detailed statistics

## 🙏 Acknowledgments

- Built with [k6](https://k6.io/) for load testing
- Powered by [Firebase Cloud Functions](https://firebase.google.com/products/functions)
- Uses [Firestore](https://firebase.google.com/products/firestore) for data storage

---

**Proven Results: 224% success rate improvement, 94% latency reduction, 100% elimination of contention errors!** 🚀