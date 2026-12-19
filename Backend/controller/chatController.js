const Message = require("../model/message");
const Chat = require("../model/chat");
const User = require("../model/user");

const mongoose = require("mongoose");

const MAX_MESSAGE_LENGTH = 2000;

const isValidId = (id) => mongoose.isValidObjectId(id);

const isParticipant = (chat, userId) =>
    chat.myId.toString() === userId ||
    chat.contactId.toString() === userId;

// Only load messages newer than the time this user cleared the chat
const messagesQuery = (chat, userId) => {
    const clearedAt = chat.clearedAt && chat.clearedAt.get(userId);
    return {
        path: "messages",
        match: clearedAt ? { createdAt: { $gt: clearedAt } } : {},
        options: {
            sort: {
                createdAt: 1
            }
        }
    };
};

/*
=========================================
GET ALL CHATS OF CURRENT USER
=========================================
*/
const getContacts = async (req, res) => {
    try {

        const myId = req.user.id;

        const user = await User.findById(myId)
            .populate("contacts", "name email lastSeen");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        /*
        Attach the last message of each chat so the sidebar can
        show a preview and sort by most recent conversation.
        */
        const chats = await Chat.find({
            $or: [{ myId }, { contactId: myId }]
        });

        const lastMessageIds = chats
            .filter(chat => chat.messages.length > 0)
            .map(chat => chat.messages[chat.messages.length - 1]);

        const lastMessages = await Message.find({
            _id: { $in: lastMessageIds }
        });

        const messageById = new Map(
            lastMessages.map(m => [m._id.toString(), m])
        );

        // contactId -> latest visible message
        const lastByContact = new Map();

        chats.forEach(chat => {
            if (chat.messages.length === 0) return;

            const last = messageById.get(
                chat.messages[chat.messages.length - 1].toString()
            );
            if (!last) return;

            const clearedAt = chat.clearedAt && chat.clearedAt.get(myId);
            if (clearedAt && last.createdAt <= clearedAt) return;

            const otherId = chat.myId.toString() === myId
                ? chat.contactId.toString()
                : chat.myId.toString();

            const existing = lastByContact.get(otherId);
            if (!existing || last.createdAt > existing.createdAt) {
                lastByContact.set(otherId, last);
            }
        });

        const contacts = user.contacts
            .filter(Boolean)
            .map(contact => {
                const last = lastByContact.get(contact._id.toString());
                return {
                    _id: contact._id,
                    name: contact.name,
                    email: contact.email,
                    lastSeen: contact.lastSeen,
                    lastMessage: last
                        ? {
                            text: last.text,
                            senderId: last.senderId,
                            createdAt: last.createdAt
                        }
                        : null
                };
            })
            .sort((a, b) => {
                const at = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
                const bt = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
                return bt - at;
            });

        res.status(200).json(contacts);

    } catch (err) {

        res.status(500).json({
            message: err.message
        });

    }
};

/*
=========================================
ADD CONTACT
=========================================
*/
const addContact = async (req, res) => {

    try {
        const myId = req.user.id;
        const email = (req.body.email || "").trim().toLowerCase();

        if (!email) {
            return res.status(400).json({
                message: "Please enter an email"
            });
        }

        // case-insensitive exact match ("John@mail.com" == "john@mail.com")
        const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const contactUser = await User.findOne({
            email: { $regex: "^" + escaped + "$", $options: "i" }
        });

        if (!contactUser) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        if (contactUser._id.toString() === myId) {
            return res.status(400).json({
                message: "You cannot add yourself"
            });
        }

        const me = await User.findById(myId);

        const alreadyAdded = me.contacts.some(
            id => id.toString() === contactUser._id.toString()
        );

        if (alreadyAdded) {
            return res.status(400).json({
                message: "Contact already exists"
            });
        }

        // Add contact mutually (avoid duplicates on the other side)
        me.contacts.push(contactUser._id);
        if (!contactUser.contacts.some(id => id.toString() === myId)) {
            contactUser.contacts.push(myId);
        }

        await me.save();
        await contactUser.save();

        // Create chat room only if one does not exist yet
        let chat = await Chat.findOne({
            $or: [
                { myId, contactId: contactUser._id },
                { myId: contactUser._id, contactId: myId }
            ]
        });

        if (!chat) {
            chat = await Chat.create({
                myId,
                contactId: contactUser._id,
                messages: []
            });
        }

        // let the other person's sidebar refresh live
        const io = req.app.get("io");
        const userRoom = req.app.get("userRoom");
        if (io && userRoom) {
            io.to(userRoom(contactUser._id.toString())).emit("contacts-updated");
        }

        res.status(201).json({
            success: true,
            message: "Contact added successfully",
            chat
        });

    } catch (err) {
        res.status(500).json({
            success: false,
            message: err.message
        });

    }
};

/*
=========================================
GET OR CREATE CHAT + MESSAGES
=========================================
*/
const getChat = async (req, res) => {

    try {

        const myId = req.user.id;
        const { contactId } = req.params;

        if (!isValidId(contactId)) {
            return res.status(400).json({
                message: "Invalid contact id"
            });
        }

        let chat = await Chat.findOne({
            $or: [
                {
                    myId,
                    contactId
                },
                {
                    myId: contactId,
                    contactId: myId
                }
            ]
        });

        /*
        Create chat if not exists
        */
        if (!chat) {
            chat = await Chat.create({
                myId,
                contactId,
                messages: []
            });
        }

        await chat.populate(messagesQuery(chat, myId));

        res.status(200).json({
            chatId: chat._id,
            myId: chat.myId,
            contactId: chat.contactId,
            messages: chat.messages
        });

    } catch (err) {

        res.status(500).json({
            message: err.message
        });

    }

};

/*
=========================================
SEND MESSAGE
=========================================
*/
const addMessage = async (req, res) => {

    try {

        const { chatId } = req.body;
        const text = typeof req.body.text === "string" ? req.body.text.trim() : "";

        if (!isValidId(chatId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid chat id"
            });
        }

        if (!text) {
            return res.status(400).json({
                success: false,
                message: "Message cannot be empty"
            });
        }

        if (text.length > MAX_MESSAGE_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters)`
            });
        }

        const chat = await Chat.findById(chatId);

        if (!chat) {
            return res.status(404).json({
                message: "Chat not found"
            });
        }

        if (!isParticipant(chat, req.user.id)) {
            return res.status(403).json({
                message: "You are not part of this chat"
            });
        }

        const message = await Message.create({
            chatId,
            senderId: req.user.id,
            text
        });

        chat.messages.push(message._id);

        await chat.save();

        const io = req.app.get("io");
        const userRoom = req.app.get("userRoom");

        // each person gets it in their personal room (all of their open tabs)
        io.to(userRoom(chat.myId.toString()))
            .to(userRoom(chat.contactId.toString()))
            .emit("receive-message", message);

        res.status(201).json({
            success: true,
            message
        });

    } catch (err) {

        res.status(500).json({
            success: false,
            message: err.message
        });

    }

};

/*
=========================================
CLEAR CHAT (only for the current user)
=========================================
The other person keeps their copy, like "Clear chat" in WhatsApp.
*/
const clearChat = async (req, res) => {

    try {

        const myId = req.user.id;
        const { chatId } = req.params;

        if (!isValidId(chatId)) {
            return res.status(400).json({
                message: "Invalid chat id"
            });
        }

        const chat = await Chat.findById(chatId);

        if (!chat) {
            return res.status(404).json({
                message: "Chat not found"
            });
        }

        if (!isParticipant(chat, myId)) {
            return res.status(403).json({
                message: "You are not part of this chat"
            });
        }

        // chats created before this feature may not have the field yet
        if (!chat.clearedAt) {
            chat.set("clearedAt", {});
        }
        chat.clearedAt.set(myId, new Date());
        await chat.save();

        // keep the user's other open tabs in sync
        const io = req.app.get("io");
        const userRoom = req.app.get("userRoom");
        if (io && userRoom) {
            io.to(userRoom(myId)).emit("chat-cleared", { chatId });
        }

        res.status(200).json({
            message: "Chat cleared",
            chatId
        });

    } catch (err) {

        res.status(500).json({
            message: err.message
        });

    }

};

module.exports = {
    getContacts,
    addContact,
    getChat,
    addMessage,
    clearChat
};
