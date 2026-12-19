import React, { useState } from 'react'
import { showAlert } from '../store/alertSlice';
import { useSelector, useDispatch } from 'react-redux';
import css from './Contact.module.css'
import { IoPersonAddSharp, IoSearch, IoClose } from "react-icons/io5";
import Avatar from './Avatar';
import Modal from './Modal';
import modalCss from './Modal.module.css';
import { apiFetch } from '../utils/api';
import { loadContacts, openChat } from '../utils/chat';
import { formatListTime } from '../utils/format';

function Contact() {
    const dispatch = useDispatch();
    const contacts = useSelector((state) => state.contacts.contacts);
    const unread = useSelector((state) => state.contacts.unread) || {};
    const user = useSelector((state) => state.auth.user);
    const selectedChat = useSelector((state) => state.chat.selectedChat);
    const online = useSelector((state) => state.presence.online);
    const typing = useSelector((state) => state.presence.typing);

    const [query, setQuery] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [email, setEmail] = useState('');
    const [adding, setAdding] = useState(false);
    const [addError, setAddError] = useState('');

    const q = query.trim().toLowerCase();
    const filtered = contacts.filter(c =>
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );

    const openAddContact = () => {
        setEmail('');
        setAddError('');
        setAddOpen(true);
    };

    const closeAddContact = () => {
        if (!adding) setAddOpen(false);
    };

    const addContact = async (e) => {
        e.preventDefault();
        const value = email.trim();
        if (!value) {
            setAddError('Please enter an email address');
            return;
        }
        setAdding(true);
        setAddError('');
        try {
            const data = await apiFetch('/api/contact/add', {
                method: 'POST',
                body: { email: value }
            });
            dispatch(showAlert({ message: data.message, type: 'success' }));
            setAddOpen(false);
            await loadContacts();
        } catch (err) {
            if (!err.silent) setAddError(err.message);
        } finally {
            setAdding(false);
        }
    };

    const previewFor = (contact) => {
        if (typing[contact._id] !== undefined) return 'typing…';
        const last = contact.lastMessage;
        if (last) {
            return `${last.senderId === user.id ? 'You: ' : ''}${last.text}`;
        }
        return contact.email;
    };

  return (
    <aside className={`${css.contactCtn} ${selectedChat ? css.hasChat : ''}`}>

        <div className={css.header}>
            <h2 className={css.title}>Chats</h2>
            <button
                onClick={openAddContact}
                className={css.addContactBtn}
                title="Add contact"
                aria-label="Add contact"
            >
                <IoPersonAddSharp />
            </button>
        </div>

        <div className={css.searchWrap}>
            <IoSearch className={css.searchIcon} />
            <input
                type="text"
                className={css.search}
                placeholder="Search contacts"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search contacts"
            />
            {query && (
                <button
                    className={css.clearSearch}
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                >
                    <IoClose />
                </button>
            )}
        </div>

        <div className={css.myContacts}>
            {contacts.length === 0 ? (
                <div className={css.empty}>
                    <div className={css.emptyIcon}><IoPersonAddSharp /></div>
                    <p className={css.emptyTitle}>No contacts yet</p>
                    <p className={css.emptyText}>
                        Add someone with their email to start chatting.
                    </p>
                    <button className={css.emptyBtn} onClick={openAddContact}>
                        Add contact
                    </button>
                </div>
            ) : filtered.length === 0 ? (
                <p className={css.noResults}>No contacts match “{query}”</p>
            ) : (
                filtered.map(contact => {
                    const isActive = selectedChat && selectedChat.contactId === contact._id;
                    const isTyping = typing[contact._id] !== undefined;
                    const count = unread[contact._id] || 0;
                    const last = contact.lastMessage;

                    return (
                        <button
                            key={contact._id}
                            className={`${css.contact} ${isActive ? css.active : ''}`}
                            onClick={() => openChat(contact._id, contact.name)}
                        >
                            <Avatar name={contact.name} online={!!online[contact._id]} />
                            <div className={css.info}>
                                <div className={css.row}>
                                    <span className={css.name}>{contact.name}</span>
                                    {last && (
                                        <span className={`${css.time} ${count ? css.timeUnread : ''}`}>
                                            {formatListTime(last.createdAt)}
                                        </span>
                                    )}
                                </div>
                                <div className={css.row}>
                                    <span className={`${css.preview} ${isTyping ? css.typing : ''}`}>
                                        {previewFor(contact)}
                                    </span>
                                    {count > 0 && (
                                        <span className={css.badge}>
                                            {count > 99 ? '99+' : count}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </button>
                    );
                })
            )}
        </div>

        <Modal
            open={addOpen}
            onClose={closeAddContact}
            icon={<IoPersonAddSharp />}
            title="Add a contact"
        >
            <form onSubmit={addContact}>
                <p>Enter the email they used to sign up for WhatsUp.</p>
                <input
                    type="email"
                    className={modalCss.field}
                    placeholder="friend@example.com"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setAddError(''); }}
                    autoFocus
                />
                {addError && <p className={modalCss.error}>{addError}</p>}
                <div className={modalCss.actions}>
                    <button type="button" className={modalCss.btnGhost} onClick={closeAddContact}>
                        Cancel
                    </button>
                    <button type="submit" className={modalCss.btnPrimary} disabled={adding}>
                        {adding ? 'Adding…' : 'Add contact'}
                    </button>
                </div>
            </form>
        </Modal>
    </aside>
  )
}

export default Contact
