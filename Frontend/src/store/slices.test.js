import { describe, expect, it } from 'vitest';
import messages, { addMessage, setMessages, clearMessages } from './messageSlice';
import contacts, { setContacts, updateLastMessage, incrementUnread, clearUnread } from './contactSlice';
import alert, { showAlert, hideAlert } from './alertSlice';

describe('messageSlice', () => {
  it('stores a message only once (it arrives from the HTTP reply AND the socket)', () => {
    const m = { _id: 'm1', text: 'hi' };
    let state = messages(undefined, addMessage(m));
    state = messages(state, addMessage(m));
    expect(state.messages).toEqual([m]);
  });

  it('replaces the list when a chat opens and empties it on clear', () => {
    let state = messages(undefined, setMessages([{ _id: 'a' }, { _id: 'b' }]));
    expect(state.messages).toHaveLength(2);
    state = messages(state, clearMessages());
    expect(state.messages).toEqual([]);
  });
});

describe('contactSlice', () => {
  const list = [
    { _id: 'bob', name: 'Bob', lastMessage: { text: 'old', createdAt: '2026-12-18T09:00:00Z' } },
    { _id: 'carol', name: 'Carol', lastMessage: null },
  ];

  it('moves the contact with the newest message to the top', () => {
    let state = contacts(undefined, setContacts(list));
    state = contacts(
      state,
      updateLastMessage({ contactId: 'carol', message: { text: 'new', senderId: 'carol', createdAt: '2026-12-18T10:00:00Z' } }),
    );
    expect(state.contacts.map((c) => c._id)).toEqual(['carol', 'bob']);
    expect(state.contacts[0].lastMessage.text).toBe('new');
  });

  it('removes the preview when a chat is cleared', () => {
    let state = contacts(undefined, setContacts(list));
    state = contacts(state, updateLastMessage({ contactId: 'bob', message: null }));
    expect(state.contacts.find((c) => c._id === 'bob').lastMessage).toBeNull();
  });

  it('counts unread messages per contact and clears them', () => {
    let state = contacts(undefined, incrementUnread('bob'));
    state = contacts(state, incrementUnread('bob'));
    expect(state.unread.bob).toBe(2);
    state = contacts(state, clearUnread('bob'));
    expect(state.unread.bob).toBeUndefined();
  });

  // written by Code0 (Bug Hunter); catches a clearUnread that wipes every count
  it('clearUnread removes only that contact\'s unread count', () => {
    let state = contacts(undefined, incrementUnread('alice'));
    state = contacts(state, incrementUnread('bob'));
    state = contacts(state, clearUnread('alice'));
    expect(state.unread).toEqual({ bob: 1 });
    expect(state.unread).not.toHaveProperty('alice');
  });

  it('copes with saved state from the old version that has no unread map', () => {
    const oldPersistedState = { contacts: list };
    const state = contacts(oldPersistedState, incrementUnread('bob'));
    expect(state.unread.bob).toBe(1);
  });
});

describe('alertSlice', () => {
  it('gives every alert a new id so the auto-hide timer restarts', () => {
    let state = alert(undefined, showAlert({ message: 'one', type: 'success' }));
    const firstId = state.id;
    state = alert(state, showAlert({ message: 'two', type: 'error' }));
    expect(state).toMatchObject({ isOpen: true, message: 'two', type: 'error' });
    expect(state.id).toBe(firstId + 1);
    state = alert(state, hideAlert());
    expect(state.isOpen).toBe(false);
  });
});
