import React, { useEffect, useState, useRef } from 'react'
import css from './MessageBox.module.css';
import {Send} from '@mui/icons-material';
import { useDispatch } from 'react-redux';
import { addMessage } from '../store/messageSlice';
import { updateLastMessage } from '../store/contactSlice';
import { showAlert } from '../store/alertSlice';
import { apiFetch } from '../utils/api';
import socket from '../utils/socket';

const placeholders = [
  "Hey! Just checking in 👋",

  "Typing… (but not sure what to say yet)",

  "Can we talk later? Busy now 🙇‍♂️",

  "Got something to share, one sec…",

  "Just wanted to say hi 😊",

  "Oops, accidental text 😅 or was it?"
];

const MAX_LENGTH = 2000;
const TYPING_IDLE = 1500;     // stop "typing…" after this long without keystrokes
const TYPING_REFRESH = 2500;  // re-send "typing" while the user keeps typing

export default function MessageBox({ selectedChat }) {
  const dispatch = useDispatch();
  const [value, setValue] = useState('');
  const [i, setI] = useState(0);
  const inputRef = useRef(null);

  const typingRef = useRef({ active: false, lastSent: 0, timer: null });

  const chatId = selectedChat && selectedChat.chatId;
  const contactId = selectedChat && selectedChat.contactId;

  const stopTyping = () => {
    const t = typingRef.current;
    clearTimeout(t.timer);
    if (t.active && chatId) {
      socket.emit('stop-typing', { to: contactId, chatId });
    }
    t.active = false;
    t.lastSent = 0;
  };

  // new chat: focus the input, clear the draft, and when leaving it
  // send stop-typing to the chat we were in (captured here, not the new one)
  useEffect(() => {
    setValue('');
    if (inputRef.current) inputRef.current.focus();
    const typing = typingRef.current;
    return () => {
      clearTimeout(typing.timer);
      if (typing.active && chatId) {
        socket.emit('stop-typing', { to: contactId, chatId });
      }
      typing.active = false;
      typing.lastSent = 0;
    };
  }, [contactId, chatId]);

  const handleInputChange = (e) => {
    const text = e.target.value;
    setValue(text);

    if (!chatId) return;
    const t = typingRef.current;

    if (!text.trim()) {
      stopTyping();
      return;
    }

    const now = Date.now();
    if (!t.active || now - t.lastSent > TYPING_REFRESH) {
      socket.emit('typing', { to: contactId, chatId });
      t.active = true;
      t.lastSent = now;
    }
    clearTimeout(t.timer);
    t.timer = setTimeout(stopTyping, TYPING_IDLE);
  };

  const sendData = async (text) => {
    try {
      const data = await apiFetch('/api/message/send', {
        method: 'POST',
        body: { chatId, text }
      });
      dispatch(addMessage(data.message));
      dispatch(updateLastMessage({ contactId, message: data.message }));
    } catch (err) {
      if (err.silent) return;
      dispatch(showAlert({ message: err.message, type: 'error' }));
      // give the text back so it isn't lost
      setValue(current => current || text);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || !chatId) return;

    setValue('');
    stopTyping();
    sendData(text);
    setI((n) => (n + 1) % placeholders.length);
    if (inputRef.current) inputRef.current.focus();
  };

  const canSend = !!value.trim() && !!chatId;

  return (

    <form className={css.mainCtn} onSubmit={handleSubmit}>
      <div className={css.inputContainer}>
        <input
          type="text"
          className={css.input}
          ref={inputRef}
          value={value}
          placeholder={chatId ? placeholders[i] : 'Loading chat…'}
          onChange={handleInputChange}
          maxLength={MAX_LENGTH}
          disabled={!chatId}
          aria-label="Type a message"
        />
        <button
          type='submit'
          className={css.button}
          disabled={!canSend}
          aria-label="Send message"
        >
          <Send className={css.sendIcon}/>
        </button>
      </div>
    </form>
  )
}
