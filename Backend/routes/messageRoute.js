const express = require('express');

const {
    getContacts,
    addContact,
    getChat,
    addMessage,
    clearChat
} = require('../controller/chatController');

const authorize = require('../middleware/auth');

const router = express.Router();

/*
=========================================
CONTACTS
=========================================
*/

// Add contact
router.post(
    '/contact/add',
    authorize,
    addContact
);

// Get all contacts of logged in user
router.get(
    '/contacts',
    authorize,
    getContacts
);

/*
=========================================
CHATS
=========================================
*/

// Get chat by contact id
router.get(
    '/chat/:contactId',
    authorize,
    getChat
);

// Clear a chat for the logged in user only
// (replaces the old DELETE /messages, which wiped every user's messages)
router.delete(
    '/chat/:chatId/messages',
    authorize,
    clearChat
);

/*
=========================================
MESSAGES
=========================================
*/

// Send message
router.post(
    '/message/send',
    authorize,
    addMessage
);

module.exports = router;
