import { createSlice } from '@reduxjs/toolkit';

// Live data from the socket: not persisted
const initialState = {
    connected: false,
    online: {},     // userId -> true
    lastSeen: {},   // userId -> ISO date
    typing: {}      // userId -> chatId they are typing in
};

const presenceSlice = createSlice({
    name: 'presence',
    initialState,

    reducers: {

        setConnected: (state, action) => {
            state.connected = action.payload;
        },

        setOnlineUsers: (state, action) => {
            state.online = {};
            action.payload.forEach(id => {
                state.online[id] = true;
            });
        },

        userOnline: (state, action) => {
            state.online[action.payload] = true;
        },

        userOffline: (state, action) => {
            const { userId, lastSeen } = action.payload;
            delete state.online[userId];
            delete state.typing[userId];
            if (lastSeen) {
                state.lastSeen[userId] = lastSeen;
            }
        },

        setTyping: (state, action) => {
            const { from, chatId } = action.payload;
            state.typing[from] = chatId;
        },

        clearTyping: (state, action) => {
            delete state.typing[action.payload];
        },

        resetPresence: () => initialState

    }
});

export const {
    setConnected,
    setOnlineUsers,
    userOnline,
    userOffline,
    setTyping,
    clearTyping,
    resetPresence
} = presenceSlice.actions;

export default presenceSlice.reducer;
