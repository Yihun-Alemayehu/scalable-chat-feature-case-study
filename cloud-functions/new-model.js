/**
 * NEW MODEL Cloud Functions
 * Implements the normalized chat model with separate collections
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Initialize Firebase Admin (only if not already initialized)
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

// Create chat (new model)
exports.createChat = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, title, type, createdBy } = req.body;

        const chatRef = db.collection('chats').doc(chatId);

        // Check if chat exists
        const existingChat = await chatRef.get();
        if (existingChat.exists) {
            return res.status(409).json({ error: 'Chat already exists' });
        }

        // Create chat with minimal data
        const chatData = {
            id: chatId,
            title,
            type,
            lastMessageText: '',
            lastMessageAt: null,
            createdAt: new Date().toISOString()
        };

        await chatRef.set(chatData);

        // Create initial membership (separate document)
        const membershipId = `${chatId}_${createdBy}`;
        const membershipRef = db.collection('memberships').doc(membershipId);

        const membershipData = {
            id: membershipId,
            chatId,
            userId: createdBy,
            role: 'admin',
            joinedAt: new Date().toISOString(),
            lastReadAt: new Date().toISOString()
        };

        await membershipRef.set(membershipData);

        res.json({ success: true, chatId, chat: chatData, membershipId });
    } catch (error) {
        console.error('Error creating chat:', error);
        res.status(500).json({ error: error.message });
    }
});

// Join chat (new model) - NO CONTENTION
exports.joinChat = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, userId, role = 'member' } = req.body;

        const chatRef = db.collection('chats').doc(chatId);
        const membershipId = `${chatId}_${userId}`;
        const membershipRef = db.collection('memberships').doc(membershipId);

        // Check if chat exists
        const chatDoc = await chatRef.get();
        if (!chatDoc.exists) {
            return res.status(404).json({ error: 'Chat not found' });
        }

        // Check if membership already exists
        const membershipDoc = await membershipRef.get();
        if (membershipDoc.exists) {
            console.log(`User ${userId} already in chat ${chatId}`);
            return res.status(200).json({ success: true, message: 'User already in chat' });
        }

        // Create membership document (NO CONTENTION - separate document)
        const membershipData = {
            id: membershipId,
            chatId,
            userId,
            role,
            joinedAt: new Date().toISOString(),
            lastReadAt: new Date().toISOString()
        };

        await membershipRef.set(membershipData);

        res.json({ success: true, chatId, userId, role, membershipId });
    } catch (error) {
        console.error('Error joining chat:', error);
        res.status(500).json({ error: error.message });
    }
});

// Update read status (new model) - NO CONTENTION
exports.updateRead = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, userId } = req.body;
        const lastReadAt = new Date().toISOString(); // Generate timestamp

        const membershipId = `${chatId}_${userId}`;
        const membershipRef = db.collection('memberships').doc(membershipId);

        // Check if membership exists
        const membershipDoc = await membershipRef.get();
        if (!membershipDoc.exists) {
            return res.status(404).json({ error: 'User not in chat' });
        }

        // Update membership document (NO CONTENTION - separate document)
        await membershipRef.update({
            lastReadAt: lastReadAt
        });

        res.json({ success: true, chatId, userId, lastReadAt });
    } catch (error) {
        console.error('Error updating read status:', error);
        res.status(500).json({ error: error.message });
    }
});

// Send message (new model)
exports.sendMessage = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, senderId, text, createdAt } = req.body;

        const membershipId = `${chatId}_${senderId}`;
        const membershipRef = db.collection('memberships').doc(membershipId);

        // Check if user is in chat
        const membershipDoc = await membershipRef.get();
        if (!membershipDoc.exists) {
            return res.status(403).json({ error: 'User not in chat' });
        }

        // Add message to top-level collection
        const messageRef = await db.collection('messages').add({
            chatId,
            senderId,
            text,
            createdAt: createdAt || new Date().toISOString(),
            attachments: []
        });

        // Update chat summary (minimal update)
        const chatRef = db.collection('chats').doc(chatId);
        await chatRef.update({
            lastMessageText: text,
            lastMessageAt: createdAt || new Date().toISOString()
        });

        res.json({ success: true, messageId: messageRef.id });
    } catch (error) {
        console.error('Error sending message:', error);
        res.status(500).json({ error: error.message });
    }
});
