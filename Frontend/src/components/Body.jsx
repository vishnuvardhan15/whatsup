import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import css from './Body.module.css';
import MessageBox from './MessageBox';
import { useSelector, useDispatch } from 'react-redux';
import { clearMessages } from '../store/messageSlice';
import { showAlert } from '../store/alertSlice';
import { clearSelectedChat } from '../store/chatSlice';
import { updateLastMessage } from '../store/contactSlice';
import Contact from './Contact';
import Avatar from './Avatar';
import Logo from './Logo';
import { ConfirmModal } from './Modal';
import { apiFetch } from '../utils/api';
import { formatLastSeen, formatTime } from '../utils/format';
import { buildTimeline } from '../utils/timeline';
import { IoArrowBack, IoEllipsisVertical, IoChevronDown, IoTrashOutline, IoCloseCircleOutline } from "react-icons/io5";

export default function Body() {
    const scrollRef = useRef(null);
    const menuRef = useRef(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [confirmClear, setConfirmClear] = useState(false);
    const [clearing, setClearing] = useState(false);
    const [showJump, setShowJump] = useState(false);

    const messages = useSelector((state) => state.messages.messages);
    const selectedChat = useSelector((state) => state.chat.selectedChat);
    const user = useSelector((state) => state.auth.user);
    const contacts = useSelector((state) => state.contacts.contacts);
    const online = useSelector((state) => state.presence.online);
    const typing = useSelector((state) => state.presence.typing);
    const lastSeenLive = useSelector((state) => state.presence.lastSeen);

    const dispatch = useDispatch();

    const contactId = selectedChat && selectedChat.contactId;
    const openChatId = selectedChat && selectedChat.chatId;
    const contact = contacts.find(c => c._id === contactId);
    const isOnline = !!(contactId && online[contactId]);
    const isTyping = !!(contactId && selectedChat.chatId && typing[contactId] === selectedChat.chatId);
    const lastSeen = (contactId && lastSeenLive[contactId]) || (contact && contact.lastSeen);
    const contactFirstName = selectedChat ? (selectedChat.contactName || '').split(' ')[0] : '';

    let status = '';
    if (isTyping) status = 'typing…';
    else if (isOnline) status = 'online';
    else if (lastSeen) status = formatLastSeen(lastSeen);
    else if (contact) status = contact.email;

    // jump to the newest message when a chat opens
    useLayoutEffect(() => {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
        setShowJump(false);
    }, [openChatId]);

    // on new messages, follow along unless the user scrolled up to read older ones
    const messageCount = messages.length;
    const lastIsMine = messageCount > 0 && messages[messageCount - 1].senderId === user.id;
    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
        if (nearBottom || lastIsMine) {
            el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
        } else {
            setShowJump(true);
        }
    }, [messageCount, lastIsMine, isTyping]);

    // close the ⋮ menu when clicking anywhere else
    useEffect(() => {
        if (!menuOpen) return;
        const onClick = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, [menuOpen]);

    const handleScroll = () => {
        const el = scrollRef.current;
        if (!el) return;
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) setShowJump(false);
    };

    const jumpToBottom = () => {
        const el = scrollRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
        setShowJump(false);
    };

    const closeChat = () => {
        setMenuOpen(false);
        dispatch(clearSelectedChat());
        dispatch(clearMessages());
    };

    const clearChat = async () => {
        if (!selectedChat || !selectedChat.chatId) return;
        setClearing(true);
        try {
            await apiFetch(`/api/chat/${selectedChat.chatId}/messages`, { method: 'DELETE' });
            dispatch(clearMessages());
            dispatch(updateLastMessage({ contactId, message: null }));
            dispatch(showAlert({ message: 'Chat cleared', type: 'success' }));
        } catch (err) {
            if (!err.silent) dispatch(showAlert({ message: err.message, type: 'error' }));
        } finally {
            setClearing(false);
            setConfirmClear(false);
        }
    };

    const timeline = buildTimeline(messages);
    const loading = selectedChat && !selectedChat.chatId;

    return (
        <div className={css.main}>
            <Contact/>
            <section className={`${css.container} ${selectedChat ? css.hasChat : ''}`}>
                {
                  !selectedChat
                  ?
                  (
                      <div className={css.welcome}>
                          <div className={css.welcomeLogo}><Logo size={84} /></div>
                          <h1>Select a Chat</h1>
                          <p>
                              Choose a contact from the sidebar
                              to start messaging.
                          </p>
                          <div className={css.hints}>
                              <span><i className={css.hintDot} /> See who's online</span>
                              <span><i className={css.hintDot} /> Typing indicators</span>
                              <span><i className={css.hintDot} /> Unread badges</span>
                          </div>
                      </div>
                  )
                  :
                <>
                    <div className={css.navChatBox}>
                        <button className={css.backBtn} onClick={closeChat} aria-label="Back to chats">
                            <IoArrowBack />
                        </button>
                        <Avatar name={selectedChat.contactName} size={44} online={isOnline} />
                        <div className={css.headerInfo}>
                            <h2 className={css.userName}>
                                {selectedChat.contactName}
                            </h2>
                            {status && (
                                <span className={`${css.headerStatus} ${isTyping || isOnline ? css.statusLive : ''}`}>
                                    {status}
                                </span>
                            )}
                        </div>

                        <div className={css.menuWrap} ref={menuRef}>
                            <button
                                className={css.iconBtn}
                                onClick={() => setMenuOpen(o => !o)}
                                aria-label="Chat options"
                                aria-expanded={menuOpen}
                            >
                                <IoEllipsisVertical />
                            </button>
                            {menuOpen && (
                                <div className={css.menu} role="menu">
                                    <button
                                        role="menuitem"
                                        className={css.menuItem}
                                        onClick={() => { setMenuOpen(false); setConfirmClear(true); }}
                                        disabled={!selectedChat.chatId || messages.length === 0}
                                    >
                                        <IoTrashOutline /> Clear chat
                                    </button>
                                    <button role="menuitem" className={css.menuItem} onClick={closeChat}>
                                        <IoCloseCircleOutline /> Close chat
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className={css.chatBox} ref={scrollRef} onScroll={handleScroll}>
                        {loading && (
                            <div className={css.centerNote}>
                                <span className={css.spinner} /> Loading messages…
                            </div>
                        )}

                        {!loading && messages.length === 0 && (
                            <div className={css.centerNote}>
                                No messages yet. Say hi to {contactFirstName} 👋
                            </div>
                        )}

                        {timeline.map(item => {
                            if (item.type === 'day') {
                                return (
                                    <div key={item.key} className={css.daySeparator}>
                                        <span>{item.label}</span>
                                    </div>
                                );
                            }

                            const m = item.message;
                            const mine = m.senderId === user.id;

                            return (
                                <div
                                    key={item.key}
                                    className={`${css.chatWrapper} ${mine ? css.mineWrapper : ''} ${item.firstOfGroup ? css.groupStart : ''}`}
                                >
                                    <div
                                        className={`${css.chats} ${mine ? css.mine : ''} ${item.firstOfGroup ? css.tail : ''}`}
                                    >
                                        {item.firstOfGroup && (
                                            <p className={css.chatOwner}>
                                                {mine ? 'You' : contactFirstName}
                                            </p>
                                        )}
                                        <p className={css.chatText}>
                                            {m.text}
                                            <span className={css.timeSpacer} />
                                        </p>
                                        <span className={css.time}>{formatTime(m.createdAt)}</span>
                                    </div>
                                </div>
                            );
                        })}

                        {isTyping && (
                            <div className={`${css.chatWrapper} ${css.groupStart}`}>
                                <div className={`${css.chats} ${css.tail} ${css.typingBubble}`} aria-label={`${contactFirstName} is typing`}>
                                    <span /><span /><span />
                                </div>
                            </div>
                        )}
                    </div>

                    {showJump && (
                        <button className={css.jumpBtn} onClick={jumpToBottom} aria-label="Scroll to newest message">
                            <IoChevronDown />
                        </button>
                    )}

                    <MessageBox selectedChat={selectedChat} />
                </>
                }
            </section>

            <ConfirmModal
                open={confirmClear}
                danger
                busy={clearing}
                icon={<IoTrashOutline />}
                title={`Clear chat with ${contactFirstName}?`}
                message="Messages will be removed from your view only. They'll still see the conversation."
                confirmText="Clear chat"
                onConfirm={clearChat}
                onCancel={() => setConfirmClear(false)}
            />
        </div>
    );
}
