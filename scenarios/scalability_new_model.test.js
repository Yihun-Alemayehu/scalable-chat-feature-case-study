/**
 * SCALABILITY test for NEW normalized chat model
 * Tests the same scenarios as old model to compare performance
 */

import { check, sleep } from 'k6';
import http from 'k6/http';
import { Rate, Counter, Trend } from 'k6/metrics';

// Custom metrics - Fixed to show actual success rates
const newJoinSuccessRate = new Rate('new_join_success_rate'); // Shows actual success rate (0-1)
const newJoinTotal = new Counter('new_join_total');
const newReadUpdateSuccessRate = new Rate('new_read_update_success_rate'); // Shows actual success rate (0-1)
const newReadUpdateTotal = new Counter('new_read_update_total');
const newMessageSendSuccessRate = new Rate('new_message_send_success_rate'); // Shows actual success rate (0-1)
const newMessageSendTotal = new Counter('new_message_send_total');
const newModelLatency = new Trend('new_model_latency');
const contentionErrors = new Counter('contention_errors');

// Test configuration
const BASE_URL = __ENV.BASE_URL || 'https://us-central1-yizenotes.cloudfunctions.net';
const TARGET_CHAT_ID = 'scalability-test-chat-new';

// SCALABILITY test - same scenarios as old model
export const options = {
    scenarios: {
        // Test 1: Many users joining the SAME chat (should be better with new model)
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
        // Test 2: Many users updating read status on SAME chat (should be better with new model)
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
        // Test 3: Message sending with many participants (should be better with new model)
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
        new_join_success_rate: ['rate>0.90'], // 90% success rate (should be better than old)
        new_read_update_success_rate: ['rate>0.90'], // 90% success rate (should be better than old)
        new_message_send_success_rate: ['rate>0.90'], // 90% success rate (should be better than old)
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
        title: 'Scalability Test Chat - New Model',
        type: 'group',
        createdBy: 'load-test-user'
    });

    const response = http.post(`${BASE_URL}/newCreateChat`, payload, {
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

    const response = http.post(`${BASE_URL}/newJoinChat`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
    });

    const success = response.status === 200;

    // Record metrics - success rate will show actual percentage (0-1)
    newJoinSuccessRate.add(success ? 1 : 0);
    newJoinTotal.add(1);

    if (!success) {
        // Check for contention errors (should be fewer with new model)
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

    const response = http.post(`${BASE_URL}/newUpdateRead`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
    });

    const success = response.status === 200;

    // Record metrics - success rate will show actual percentage (0-1)
    newReadUpdateSuccessRate.add(success ? 1 : 0);
    newReadUpdateTotal.add(1);

    if (!success) {
        // Check for contention errors (should be fewer with new model)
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

    const response = http.post(`${BASE_URL}/newSendMessage`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
    });

    const success = response.status === 200;

    // Record metrics - success rate will show actual percentage (0-1)
    newMessageSendSuccessRate.add(success ? 1 : 0);
    newMessageSendTotal.add(1);

    if (!success) {
        // Check for contention errors (should be fewer with new model)
        if (response.status === 409 || response.body.includes('contention') || response.body.includes('conflict')) {
            contentionErrors.add(1);
        }
    }

    return { success, response };
}

// Setup function
export function setup() {
    console.log('Setting up SCALABILITY NEW model test...');
    console.log(`Base URL: ${BASE_URL}`);
    console.log(`Target Chat ID: ${TARGET_CHAT_ID}`);

    // Create the test chat
    createTestChat();

    return {};
}

// Teardown function
export function teardown(data) {
    console.log('Tearing down SCALABILITY NEW model test...');
}

// Test 1: Join contention - many users joining the same chat
export function joinContentionTest() {
    const userIndex = __VU * 1000 + __ITER; // Unique user per VU/iteration
    const user = getTestUser(userIndex);

    const startTime = Date.now();
    const joinResponse = joinChat(user);
    const joinLatency = Date.now() - startTime;

    if (joinResponse.success) {
        newModelLatency.add(joinLatency);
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

    // Then continuously update read status (should be better with new model)
    for (let i = 0; i < 10; i++) {
        const startTime = Date.now();
        updateReadStatus(user);
        const latency = Date.now() - startTime;
        newModelLatency.add(latency);

        // Frequent updates to test contention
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

    // Then send messages (should be better with new model)
    for (let i = 0; i < 5; i++) {
        const startTime = Date.now();
        sendMessage(user);
        const latency = Date.now() - startTime;
        newModelLatency.add(latency);

        // Realistic message timing
        sleep(2 + Math.random() * 3);
    }
}
