import React, { useState } from 'react'
import css from './Nav.module.css'
import { useSelector } from 'react-redux';
import { MdOutlineLogout } from "react-icons/md";
import Avatar from './Avatar';
import Logo from './Logo';
import { ConfirmModal } from './Modal';
import { performLogout } from '../utils/session';

export default function Nav() {
  const user = useSelector((state) => state.auth.user);
  const connected = useSelector((state) => state.presence.connected);
  const [confirmLogout, setConfirmLogout] = useState(false);

  if (!user) return null;

  const handleLogout = () => {
    setConfirmLogout(false);
    performLogout();
  };

  return (
    <header className={css.main}>
        <div className={css.left}>
            <div className={css.profile}>
                <Avatar name={user.fullName || user.name} size={44} />
            </div>
            <div className={css.userInfo}>
                <h1 className={css.name}>{user.name}</h1>
                <span className={css.status}>
                    <span className={`${css.statusDot} ${connected ? css.on : css.off}`} />
                    {connected ? 'Online' : 'Connecting…'}
                </span>
            </div>
        </div>

        <div className={css.brand}>
            <Logo size={28} />
            <span>WhatsUp</span>
        </div>

        <div className={css.more}>
            <button
                className={css.logoutBtn}
                onClick={() => setConfirmLogout(true)}
                title="Log out"
                aria-label="Log out"
            >
                <MdOutlineLogout className={css.logout}/>
                <span className={css.logoutText}>Logout</span>
            </button>
        </div>

        <ConfirmModal
            open={confirmLogout}
            danger
            icon={<MdOutlineLogout />}
            title="Log out of WhatsUp?"
            message={
                <>
                    You're signed in as <strong className={css.strong}>{user.email || user.name}</strong>.
                    <br />You'll need to log in again to see your chats.
                </>
            }
            confirmText="Log out"
            onConfirm={handleLogout}
            onCancel={() => setConfirmLogout(false)}
        />
    </header>
  )
}
