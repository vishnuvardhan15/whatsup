import { createSlice } from '@reduxjs/toolkit';

const initialState = {
    contacts: [],
    unread: {}          // contactId -> number of unread messages
};

const byLatest = (a, b) => {
    const at = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
    const bt = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
    return bt - at;
};

const contactSlice = createSlice({
    name: 'contacts',
    initialState,

    reducers: {

        setContacts: (state, action) => {
            state.contacts = action.payload;
        },

        addContact: (state, action) => {
            state.contacts.push(action.payload);
        },

        // a message was sent/received: update preview and move chat to the top
        updateLastMessage: (state, action) => {
            const { contactId, message } = action.payload;
            const contact = state.contacts.find(c => c._id === contactId);
            if (!contact) return;

            contact.lastMessage = message
                ? {
                    text: message.text,
                    senderId: message.senderId,
                    createdAt: message.createdAt
                }
                : null;

            state.contacts.sort(byLatest);
        },

        incrementUnread: (state, action) => {
            if (!state.unread) state.unread = {};
            const id = action.payload;
            state.unread[id] = (state.unread[id] || 0) + 1;
        },

        clearUnread: (state, action) => {
            if (!state.unread) state.unread = {};
            delete state.unread[action.payload];
        },

        clearContacts: (state) => {
            state.contacts = [];
            state.unread = {};
        }

    }
});

export const {
    setContacts,
    addContact,
    updateLastMessage,
    incrementUnread,
    clearUnread,
    clearContacts
} = contactSlice.actions;

export default contactSlice.reducer;
