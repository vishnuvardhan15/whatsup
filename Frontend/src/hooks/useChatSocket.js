import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { store } from '../store/store';
import socket from '../utils/socket';
import { performLogout } from '../utils/session';
import { loadContacts, openChat } from '../utils/chat';
import { addMessage, clearMessages } from '../store/messageSlice';
import { incrementUnread, updateLastMessage } from '../store/contactSlice';
import {
    setConnected,
    setOnlineUsers,
    userOnline,
    userOffline,
    setTyping,
    clearTyping
} from '../store/presenceSlice';

const TYPING_TIMEOUT = 4000;

/*
Connects the socket while the chat screen is open and keeps
messages, unread counts, online status and typing in sync.
*/
export default function useChatSocket(token) {
    const dispatch = useDispatch();

    useEffect(() => {
        if (!token) return;

        const typingTimers = {};
        let hasConnectedBefore = false;

        const onConnect = () => {
            dispatch(setConnected(true));

            // after a reconnect, re-sync anything we may have missed
            if (hasConnectedBefore) {
                loadContacts();
                const { selectedChat } = store.getState().chat;
                if (selectedChat) {
                    openChat(selectedChat.contactId, selectedChat.contactName);
                }
            }
            hasConnectedBefore = true;
        };

        const onDisconnect = () => dispatch(setConnected(false));

        const onConnectError = (err) => {
            dispatch(setConnected(false));
            if (err && err.message === 'Unauthorized') {
                performLogout({ reason: 'Your session expired. Please log in again.' });
            }
        };

        const onReceiveMessage = (message) => {
            const { chat, auth, contacts } = store.getState();
            const myId = auth.user && auth.user.id;
            const fromMe = message.senderId === myId;

            dispatch(clearTyping(message.senderId));

            // which contact is this conversation with?
            let contactId = fromMe ? null : message.senderId;
            if (fromMe && chat.selectedChat && chat.selectedChat.chatId === message.chatId) {
                contactId = chat.selectedChat.contactId;
            }

            const isOpenChat =
                chat.selectedChat && chat.selectedChat.chatId === message.chatId;

            if (isOpenChat) {
                dispatch(addMessage(message));
            } else if (!fromMe) {
                dispatch(incrementUnread(message.senderId));
            }

            if (contactId) {
                const known = contacts.contacts.some(c => c._id === contactId);
                if (known) {
                    dispatch(updateLastMessage({ contactId, message }));
                } else {
                    // a new person added us and messaged: refresh the list
                    loadContacts();
                }
            }
        };

        const onTyping = ({ from, chatId }) => {
            dispatch(setTyping({ from, chatId }));
            clearTimeout(typingTimers[from]);
            typingTimers[from] = setTimeout(
                () => dispatch(clearTyping(from)),
                TYPING_TIMEOUT
            );
        };

        const onStopTyping = ({ from }) => {
            clearTimeout(typingTimers[from]);
            dispatch(clearTyping(from));
        };

        const onOnlineUsers = (ids) => dispatch(setOnlineUsers(ids));
        const onUserOnline = ({ userId }) => dispatch(userOnline(userId));
        const onUserOffline = (data) => dispatch(userOffline(data));
        const onContactsUpdated = () => loadContacts();

        const onChatCleared = ({ chatId }) => {
            const { selectedChat } = store.getState().chat;
            if (selectedChat && selectedChat.chatId === chatId) {
                dispatch(clearMessages());
            }
            loadContacts();
        };

        socket.on('connect', onConnect);
        socket.on('disconnect', onDisconnect);
        socket.on('connect_error', onConnectError);
        socket.on('receive-message', onReceiveMessage);
        socket.on('typing', onTyping);
        socket.on('stop-typing', onStopTyping);
        socket.on('online-users', onOnlineUsers);
        socket.on('user-online', onUserOnline);
        socket.on('user-offline', onUserOffline);
        socket.on('contacts-updated', onContactsUpdated);
        socket.on('chat-cleared', onChatCleared);

        socket.auth = { token };
        socket.connect();

        return () => {
            Object.values(typingTimers).forEach(clearTimeout);

            socket.off('connect', onConnect);
            socket.off('disconnect', onDisconnect);
            socket.off('connect_error', onConnectError);
            socket.off('receive-message', onReceiveMessage);
            socket.off('typing', onTyping);
            socket.off('stop-typing', onStopTyping);
            socket.off('online-users', onOnlineUsers);
            socket.off('user-online', onUserOnline);
            socket.off('user-offline', onUserOffline);
            socket.off('contacts-updated', onContactsUpdated);
            socket.off('chat-cleared', onChatCleared);

            socket.disconnect();
        };
    }, [token, dispatch]);
}
