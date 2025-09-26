/**
 * OLD MODEL Cloud Functions
 * Implements the monolithic chat model with embedded participant data
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');

// Initialize Firebase Admin (only if not already initialized)
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

// Create chat (old model)
exports.createChat = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, title, type, createdBy } = req.body;

        const chatRef = db.collection('chats').doc(chatId);

        // Check if chat exists
        const existingChat = await chatRef.get();
        if (existingChat.exists) {
            return res.status(409).json({ error: 'Chat already exists' });
        }

        // Create chat with embedded participant data
        const chatData = {
            id: chatId,
            title,
            type,
            lastMessageText: '',
            lastMessageAt: null,
            participantIds: [createdBy],
            lastReadByUser: { [createdBy]: new Date().toISOString() },
            rolesByUser: { [createdBy]: 'admin' },
            createdAt: new Date().toISOString()
        };

        await chatRef.set(chatData);

        res.json({ success: true, chatId, chat: chatData });
    } catch (error) {
        console.error('Error creating chat:', error);
        res.status(500).json({ error: error.message });
    }
});

// Join chat (old model) - THIS IS WHERE CONTENTION HAPPENS
exports.joinChat = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, userId, role = 'member' } = req.body;

        const chatRef = db.collection('chats').doc(chatId);

        // Use transaction to handle concurrent joins
        await db.runTransaction(async (transaction) => {
            const chatDoc = await transaction.get(chatRef);

            if (!chatDoc.exists) {
                throw new Error('Chat not found');
            }

            const chatData = chatDoc.data();

            if (chatData.participantIds.includes(userId)) {
                console.log(`User ${userId} already in chat ${chatId}`);
                return { success: true, message: 'User already in chat' };
            }

            // Update the same document - CONTENTION POINT
            transaction.update(chatRef, {
                participantIds: admin.firestore.FieldValue.arrayUnion(userId),
                [`lastReadByUser.${userId}`]: new Date().toISOString(),
                [`rolesByUser.${userId}`]: role
            });
        });

        res.json({ success: true, chatId, userId, role });
    } catch (error) {
        console.error('Error joining chat:', error);
        res.status(500).json({ error: error.message });
    }
});

// Update read status (old model) - FREQUENT CONTENTION
exports.updateRead = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, userId } = req.body;
        const lastReadAt = new Date().toISOString(); // Generate timestamp

        const chatRef = db.collection('chats').doc(chatId);

        // Check if chat exists and user is in it
        const chatDoc = await chatRef.get();
        if (!chatDoc.exists) {
            return res.status(404).json({ error: 'Chat not found' });
        }

        const chatData = chatDoc.data();
        if (!chatData.participantIds.includes(userId)) {
            return res.status(403).json({ error: 'User not in chat' });
        }

        // Update the same document - CONTENTION POINT
        await chatRef.update({
            [`lastReadByUser.${userId}`]: lastReadAt
        });

        res.json({ success: true, chatId, userId, lastReadAt });
    } catch (error) {
        console.error('Error updating read status:', error);
        res.status(500).json({ error: error.message });
    }
});

// Send message (old model)
exports.sendMessage = functions.https.onRequest(async (req, res) => {
    try {
        const { chatId, senderId, text, createdAt } = req.body;

        const chatRef = db.collection('chats').doc(chatId);
        const messagesRef = chatRef.collection('messages');

        // Check if user is in chat
        const chatDoc = await chatRef.get();
        if (!chatDoc.exists) {
            return res.status(404).json({ error: 'Chat not found' });
        }

        const chatData = chatDoc.data();
        if (!chatData.participantIds.includes(senderId)) {
            return res.status(403).json({ error: 'User not in chat' });
        }

        // Add message to subcollection
        const messageRef = await messagesRef.add({
            chatId,
            senderId,
            text,
            createdAt: createdAt || new Date().toISOString(),
            attachments: []
        });

        // Update chat summary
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
