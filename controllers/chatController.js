const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const { Op } = require('sequelize');

// Get all chats for the logged-in user (as host or guest)
exports.getMyChats = async (req, res) => {
    const userId = req.query.userId; // In production, get from JWT
    if (!userId) return res.status(400).json({ error: 'userId required' });

    try {
        const chats = await Chat.findAll({
            where: {
                [Op.or]: [{ hostId: userId }, { guestId: userId }]
            },
            order: [['lastUpdated', 'DESC']],
            include: [
                { model: User, as: 'host', attributes: ['id', 'username'] },
                { model: User, as: 'guest', attributes: ['id', 'username'] }
            ]
        });
        res.json(chats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get messages for a specific chat
exports.getMessages = async (req, res) => {
    const { chatId } = req.params;
    try {
        const messages = await Message.findAll({
            where: { chatId },
            order: [['createdAt', 'ASC']]
        });
        res.json(messages);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Send a message to a chat
exports.sendMessage = async (req, res) => {
    const { chatId, senderId, text } = req.body;
    if (!chatId || !senderId || !text) {
        return res.status(400).json({ error: 'chatId, senderId, and text are required' });
    }

    try {
        const message = await Message.create({ chatId, senderId, text });

        // Update chat's lastMessage and lastUpdated
        await Chat.update(
            { lastMessage: text, lastUpdated: new Date() },
            { where: { id: chatId } }
        );

        res.json(message);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Create or get existing chat between two users for a booking
exports.getOrCreateChat = async (req, res) => {
    const { hostId, guestId, bookingInfo } = req.body;
    if (!hostId || !guestId) {
        return res.status(400).json({ error: 'hostId and guestId are required' });
    }

    try {
        // Check if chat already exists
        let chat = await Chat.findOne({
            where: {
                hostId,
                guestId
            }
        });

        if (!chat) {
            chat = await Chat.create({
                hostId,
                guestId,
                bookingInfo: bookingInfo || {},
                lastMessage: '',
                lastUpdated: new Date()
            });
        }

        res.json(chat);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
