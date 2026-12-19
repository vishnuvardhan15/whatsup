import { createSlice } from '@reduxjs/toolkit';

const initialState = {
    messages: []
};

const messageSlice = createSlice({
    name: 'messages',
    initialState,

    reducers: {

        setMessages: (state, action) => {
            state.messages = action.payload;
        },

        // the same message can arrive from the HTTP response and the socket,
        // so ignore it if we already have it
        addMessage: (state, action) => {
            const message = action.payload;
            if (!message) return;
            const exists = state.messages.some(m => m._id === message._id);
            if (!exists) {
                state.messages.push(message);
            }
        },

        clearMessages: (state) => {
            state.messages = [];
        }

    }
});

export const {
    setMessages,
    addMessage,
    clearMessages
} = messageSlice.actions;

export default messageSlice.reducer;
