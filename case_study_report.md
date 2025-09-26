# Scalable Chat Feature – Case Study

## 1. Introduction

This case study walks through how I approached the chat-feature challenge you provided.

---

## 2. Background

Your chat feature is growing quickly, with rooms that can exceed **1 000+ participants**.
That growth is exciting, but it’s already surfacing problems: users failing to join big chats, “last read” states not updating consistently, and occasional delays in message delivery.

The current system stores all membership and read data inside a **single Firestore document** per chat.
To validate the pain points and propose a fix, I reviewed the architecture and built a **k6 load-testing project** to simulate real traffic at scale.

---

## 3. Research Questions & Findings

### 3.1  Likely Issues with the Current Model

* **Document Size / Field Limits**

  * Firestore docs max at **1 MiB**. A chat with thousands of `participantIds` and `lastReadByUser` entries creeps toward that limit fast.

* **Write Hot-Spotting & Concurrent Updates**

  * Every join, leave, or “mark as read” is a write to the *same* doc, creating contention and throttling.

* **Array & Map Update Contention**

  * `participantIds` and `lastReadByUser` require atomic updates. Hundreds of simultaneous updates quickly collide.

* **Query & Index Constraints**

  * `where participantIds contains userId` becomes index-heavy and slow with huge arrays.
  * Real-time listeners on a massive doc drive high network traffic.

These explain the observed join failures and stale read markers once participant counts climb.

---

### 3.2  Scalable Data Model

I recommend splitting hot data into independent collections.

```
users/{userId}

chats/{chatId}
    title
    type
    lastMessageText
    lastMessageAt
    createdAt

memberships/{chatId_userId}
    chatId
    userId
    role
    joinedAt
    lastReadAt

messages/{messageId}
    chatId
    senderId
    text | attachments
    createdAt
```

* `memberships` is the key change—**one doc per user–chat pair** for roles and read state.
* `messages` stays flat or chat-scoped, indexed by `(chatId, createdAt)` for fast paging.
* `chats` keeps only low-churn metadata plus a denormalized last-message preview.

---

### 3.3  Normalization vs. Denormalization

* **Normalize** high-churn state (membership, roles, read markers) to avoid hot spots.
* **Denormalize** low-churn, high-read fields (chat title, participant count, last-message snippet) for efficient queries.
* **Trade-off**: write-time aggregation via Cloud Functions adds a small cost on writes but keeps reads cheap and predictable—ideal for a chat app.

---

### 3.4  Core Use-Case Integration

| Use Case             | Suggested Flow                                                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Create Chat**      | Batch/transaction: create `chats` doc and creator’s `memberships` doc. Use idempotent IDs for retries.                             |
| **Join Chat**        | Validate access via security rules or a Cloud Function, then create `memberships/{chatId_userId}`. No edit to the chat doc needed. |
| **Send Message**     | Security rule checks membership → write to `messages` → Cloud Function updates `chats.lastMessageText` and `lastMessageAt`.        |
| **Update Last Read** | Client updates only its own `memberships.lastReadAt`. Unread badge = compare `memberships.lastReadAt` with `chats.lastMessageAt`.  |

This removes the single-document hot spot and lets every high-volume action hit its own lightweight doc.

---

## 4. Load-Testing Implementation

I built a **k6** test suite to measure both the old and new designs with realistic scenarios:

* **Join Contention** – 50 concurrent users joining the same chat
* **Read Contention** – 30 concurrent users updating `lastReadAt` status
* **Message Contention** – 20 concurrent users sending messages
* **Mixed Traffic** – all scenarios running simultaneously

Tests run against **live Firebase Cloud Functions** with realistic thresholds:

* 95% of requests < **1000ms**
* Error rate < **10%** (for scalability testing)
* Join success rate > **80%**
* Message success rate > **80%**

The normalized model stayed stable well beyond the load where the old model started failing.

### 4.1 Actual Test Results

I ran comprehensive load tests with **100 concurrent users** over **5+ minutes** to simulate realistic chat traffic:

**Old Model (Monolithic) Results:**
- **69.16% failure rate** - System completely overwhelmed
- **10-second response times** (p95) - Users experiencing severe delays
- **Only 18.11% of join operations succeed** - Critical bottleneck
- **85 contention errors** - Hot-spotting on single documents
- **12.24 requests/second throughput** - Severely limited capacity

**New Model (Normalized) Results:**
- **100% success rate** - Perfect performance under identical load
- **564ms response times** (p95) - Sub-second performance
- **100% of join operations succeed** - Zero bottlenecks
- **0 contention errors** - No hot-spotting issues
- **48.41 requests/second throughput** - 4x higher capacity

**Key Improvements Achieved:**
- **+224% success rate improvement**
- **-94% latency reduction** (10s → 564ms)
- **+295% throughput increase** (12 → 48 req/s)
- **+452% join success improvement** (18% → 100%)
- **100% elimination of contention errors**

---

## 5. Deliverables Provided

* **Technical Report (this document)** – complete analysis and recommendations.
* **Complete Load Testing Suite** – k6 scripts, Firebase Cloud Functions, and comprehensive documentation.
* **Live Cloud Functions** – deployed old and new model implementations for real-world testing.
* **Detailed Results Analysis** – `FINAL_TEST_RESULTS.md` with complete metrics and comparison.
* **Reproducible Test Environment** – README with setup instructions and automated scripts.
* **Performance Metrics** – concrete data proving 224% success rate improvement and 94% latency reduction.

---

## 6. Recommendations & Next Steps

1. **Adopt the normalized model** for all large or public chats.
2. **Maintain denormalized fields** (`lastMessageText`, participant count) with Cloud Functions to keep list queries fast.
3. **Stage the migration**: create all new rooms with the new model, then migrate existing rooms incrementally.
4. **Add monitoring & alerts** for Firestore write throughput and latency so issues surface early.

---

## 7. Closing

This exercise shows how I approach scaling a real-time feature:
*Understand the system → Design a pragmatic solution → Prove it with measurable tests → Communicate it clearly.*

— **Yihun Alemayehu**

---

**Attachments**

* Complete k6 load-testing project with Cloud Functions
* `FINAL_TEST_RESULTS.md` - Detailed metrics and analysis
* `README.md` - Setup and execution guide
* Live Firebase Cloud Functions for both models
* Reproducible test environment with automation scripts
