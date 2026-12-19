import { store } from '../store/store';
import { setContacts, clearUnread } from '../store/contactSlice';
import { setSelectedChat } from '../store/chatSlice';
import { setMessages } from '../store/messageSlice';
import { showAlert } from '../store/alertSlice';
import { apiFetch } from './api';

const reportError = (err) => {
    if (err.silent) return;
    store.dispatch(showAlert({ message: err.message, type: 'error' }));
};

export async function loadContacts() {
    try {
        const data = await apiFetch('/api/contacts');
        store.dispatch(setContacts(data));
    } catch (err) {
        reportError(err);
    }
}

// Open (or re-open after a reload / reconnect) the chat with a contact
export async function openChat(contactId, contactName) {
    const current = store.getState().chat.selectedChat;
    const sameChat = current && current.contactId === contactId;

    // show the chat right away; chatId is filled in once loaded
    store.dispatch(setSelectedChat({
        chatId: sameChat ? current.chatId : null,
        contactId,
        contactName
    }));
    if (!sameChat) store.dispatch(setMessages([]));
    store.dispatch(clearUnread(contactId));

    try {
        const data = await apiFetch(`/api/chat/${contactId}`);

        // user clicked another contact while this one was loading
        const latest = store.getState().chat.selectedChat;
        if (!latest || latest.contactId !== contactId) return false;

        store.dispatch(setSelectedChat({
            chatId: data.chatId,
            contactId,
            contactName
        }));
        store.dispatch(setMessages(data.messages));
        return true;
    } catch (err) {
        reportError(err);
        return false;
    }
}
