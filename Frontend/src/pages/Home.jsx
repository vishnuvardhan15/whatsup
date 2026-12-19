import React, { useEffect } from 'react'
import css from './Home.module.css'
import Nav from '../components/Nav'
import Body from '../components/Body'
import { useSelector } from 'react-redux';
import { store } from '../store/store';
import useChatSocket from '../hooks/useChatSocket';
import { loadContacts, openChat } from '../utils/chat';
import { getTokenExpiry, performLogout } from '../utils/session';

export default function Home() {

  const token = useSelector(state => state.auth.token);
  const unread = useSelector(state => state.contacts.unread) || {};

  useChatSocket(token);

  // load contacts, and re-open the chat that was open before a page reload
  useEffect(() => {
    loadContacts();
    const { selectedChat } = store.getState().chat;
    if (selectedChat) {
      openChat(selectedChat.contactId, selectedChat.contactName);
    }
  }, []);

  // log out automatically when the login token expires
  useEffect(() => {
    const expiry = getTokenExpiry(token);
    if (!expiry) return;
    const delay = Math.max(expiry - Date.now(), 0);
    // setTimeout cannot wait longer than ~24 days; the API's 401 handling covers that case
    if (delay > 2147483647) return;
    const timer = setTimeout(() => {
      performLogout({ reason: 'Your session expired. Please log in again.' });
    }, delay);
    return () => clearTimeout(timer);
  }, [token]);

  // unread count in the browser tab: "(3) WhatsUp"
  const totalUnread = Object.values(unread).reduce((sum, n) => sum + n, 0);
  useEffect(() => {
    document.title = totalUnread > 0 ? `(${totalUnread}) WhatsUp` : 'WhatsUp';
    return () => { document.title = 'WhatsUp'; };
  }, [totalUnread]);

  return (
    <div className={css.app}>
      <div className={css.mainCtn}>
        <Nav/>
        <Body/>
      </div>
    </div>
  )
}
