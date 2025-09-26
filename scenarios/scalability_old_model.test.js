/**
 * SCALABILITY test for OLD monolithic chat model
 * Tests the specific issues mentioned in the case study:
 * - Document size limits with many participants
 * - Concurrent writes & hot-spotting
 * - Array/Map update overhead
 */

import { check, sleep } from 'k6';
import http from 'k6/http';
import { Rate, Counter, Trend } from 'k6/metrics';

// Custom metrics - Fixed to show actual success rates
const oldJoinSuccessRate = new Rate('old_join_success_rate'); // Shows actual success rate (0-1)
const oldJoinTotal = new Counter('old_join_total');
const oldReadUpdateSuccessRate = new Rate('old_read_update_success_rate'); // Shows actual success rate (0-1)
const oldReadUpdateTotal = new Counter('old_read_update_total');
const oldMessageSendSuccessRate = new Rate('old_message_send_success_rate'); // Shows actual success rate (0-1)
const oldMessageSendTotal = new Counter('old_message_send_total');
const oldModelLatency = new Trend('old_model_latency');
const contentionErrors = new Counter('contention_errors');

// Test configuration
const BASE_URL = __ENV.BASE_URL || 'https://us-central1-yizenotes.cloudfunctions.net';
const TARGET_CHAT_ID = 'scalability-test-chat-old';

// SCALABILITY test - focus on the specific issues from case study
export const options = {
    scenarios: {
        // Test 1: Many users joining the SAME chat (hot-spotting)
        join_contention: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '1m', target: 50 }, // Ramp to 50 users
                { duration: '3m', target: 50 }, // Hold at 50 users
                { duration: '1m', target: 0 }, // Ramp down
            ],
            exec: 'joinContentionTest',
        },
        // Test 2: Many users updating read status on SAME chat (array/map updates)
        read_contention: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '1m', target: 30 }, // Ramp to 30 users
                { duration: '3m', target: 30 }, // Hold at 30 users
                { duration: '1m', target: 0 }, // Ramp down
            ],
            exec: 'readContentionTest',
        },
        // Test 3: Message sending with many participants (document size)
        message_contention: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '1m', target: 20 }, // Ramp to 20 users
                { duration: '3m', target: 20 }, // Hold at 20 users
                { duration: '1m', target: 0 }, // Ramp down
            ],
            exec: 'messageContentionTest',
        },
    },
    thresholds: {
        http_req_duration: ['p(95)<1000'], // 1 second threshold
        http_req_failed: ['rate<0.10'], // 10% failure rate acceptable for scalability test
        old_join_success_rate: ['rate>0.80'], // 80% success rate (expecting some failures)
        old_read_update_success_rate: ['rate>0.70'], // 70% success rate (expecting contention)
        old_message_send_success_rate: ['rate>0.80'], // 80% success rate
    },
};

// Helper functions
function getTestUser(index) {
    return {
        userId: `scalability_user_${index}`,
        role: 'member'
    };
}

function createTestChat() {
    const payload = JSON.stringify({
        chatId: TARGET_CHAT_ID,
        title: 'Scalability Test Chat - Old Model',
        type: 'group',
        createdBy: 'load-test-user'
    });

    const response = http.post(`${BASE_URL}/oldCreateChat`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
    });

    if (response.status === 200) {
        console.log(`Test chat created: ${TARGET_CHAT_ID}`);
    } else {
        console.log(`Test chat creation failed: ${response.status} - ${response.body}`);
    }
}

function joinChat(user) {
    const payload = JSON.stringify({
        chatId: TARGET_CHAT_ID,
        userId: user.userId,
        role: user.role
    });

    const response = http.post(`${BASE_URL}/oldJoinChat`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
    });

    const success = response.status === 200;

    // Record metrics - success rate will show actual percentage (0-1)
    oldJoinSuccessRate.add(success ? 1 : 0);
    oldJoinTotal.add(1);

    if (!success) {
        // Check for contention errors
        if (response.status === 409 || response.body.includes('contention') || response.body.includes('conflict')) {
            contentionErrors.add(1);
        }
    }

    return { success, response };
}

function updateReadStatus(user) {
    const payload = JSON.stringify({
        chatId: TARGET_CHAT_ID,
        userId: user.userId
    });

    const response = http.post(`${BASE_URL}/oldUpdateRead`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
    });

    const success = response.status === 200;

    // Record metrics - success rate will show actual percentage (0-1)
    oldReadUpdateSuccessRate.add(success ? 1 : 0);
    oldReadUpdateTotal.add(1);

    if (!success) {
        // Check for contention errors
        if (response.status === 409 || response.body.includes('contention') || response.body.includes('conflict')) {
            contentionErrors.add(1);
        }
    }

    return { success, response };
}

function sendMessage(user) {
    const payload = JSON.stringify({
        chatId: TARGET_CHAT_ID,
        senderId: user.userId,  // Fixed: use senderId instead of userId
        text: `Scalability test message from ${user.userId} at ${new Date().toISOString()}`,  // Fixed: use text instead of content
        type: 'text'
    });

    const response = http.post(`${BASE_URL}/oldSendMessage`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
    });

    const success = response.status === 200;

    // Record metrics - success rate will show actual percentage (0-1)
    oldMessageSendSuccessRate.add(success ? 1 : 0);
    oldMessageSendTotal.add(1);

    if (!success) {
        // Check for contention errors
        if (response.status === 409 || response.body.includes('contention') || response.body.includes('conflict')) {
            contentionErrors.add(1);
        }
    }

    return { success, response };
}

// Setup function
export function setup() {
    console.log('Setting up SCALABILITY OLD model test...');
    console.log(`Base URL: ${BASE_URL}`);
    console.log(`Target Chat ID: ${TARGET_CHAT_ID}`);

    // Create the test chat
    createTestChat();

    return {};
}

// Teardown function
export function teardown(data) {
    console.log('Tearing down SCALABILITY OLD model test...');
}

// Test 1: Join contention - many users joining the same chat
export function joinContentionTest() {
    const userIndex = __VU * 1000 + __ITER; // Unique user per VU/iteration
    const user = getTestUser(userIndex);

    const startTime = Date.now();
    const joinResponse = joinChat(user);
    const joinLatency = Date.now() - startTime;

    if (joinResponse.success) {
        oldModelLatency.add(joinLatency);
    }

    // Small delay to simulate realistic join timing
    sleep(0.5 + Math.random() * 1);
}

// Test 2: Read contention - many users updating read status on same chat
export function readContentionTest() {
    const userIndex = __VU * 1000 + __ITER;
    const user = getTestUser(userIndex);

    // First join the chat
    const joinResponse = joinChat(user);
    if (!joinResponse.success) {
        return; // Skip if can't join
    }

    // Then continuously update read status (this causes contention)
    for (let i = 0; i < 10; i++) {
        const startTime = Date.now();
        updateReadStatus(user);
        const latency = Date.now() - startTime;
        oldModelLatency.add(latency);

        // Frequent updates to cause contention
        sleep(0.5 + Math.random() * 1);
    }
}

// Test 3: Message contention - sending messages with many participants
export function messageContentionTest() {
    const userIndex = __VU * 1000 + __ITER;
    const user = getTestUser(userIndex);

    // First join the chat
    const joinResponse = joinChat(user);
    if (!joinResponse.success) {
        return; // Skip if can't join
    }

    // Then send messages (this tests document size limits)
    for (let i = 0; i < 5; i++) {
        const startTime = Date.now();
        sendMessage(user);
        const latency = Date.now() - startTime;
        oldModelLatency.add(latency);

        // Realistic message timing
        sleep(2 + Math.random() * 3);
    }
}
