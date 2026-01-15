const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');

// Get all chats for a user
// Return empty chats to disable P2P chat without 404s
router.get('/', (req, res) => res.json([]));

// Get messages for a specific chat
router.get('/:chatId/messages', chatController.getMessages);

// Send a message
router.post('/message', chatController.sendMessage);

// Create or get existing chat
router.post('/start', chatController.getOrCreateChat);

module.exports = router;
