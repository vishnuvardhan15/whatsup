import { store, persistor } from '../store/store';
import { logout } from '../store/authSlice';
import { clearContacts } from '../store/contactSlice';
import { clearSelectedChat } from '../store/chatSlice';
import { clearMessages } from '../store/messageSlice';
import { resetPresence } from '../store/presenceSlice';
import { showAlert } from '../store/alertSlice';
import socket from './socket';
import BASE_URL from '../../config';

// Read the "exp" claim of a JWT (milliseconds), or null if unreadable
export function getTokenExpiry(token) {
    if (!token) return null;
    try {
        const payload = token.split('.')[1]
            .replace(/-/g, '+')
            .replace(/_/g, '/');
        const { exp } = JSON.parse(atob(payload));
        return exp ? exp * 1000 : null;
    } catch {
        return null;
    }
}

export function isTokenExpired(token) {
    const expiry = getTokenExpiry(token);
    return expiry !== null && expiry <= Date.now();
}

/*
Log the user out everywhere in the app:
socket, redux state and the persisted copy in localStorage.
The route guard in App.jsx then sends them to /login.
*/
export function performLogout({ reason } = {}) {
    const { auth } = store.getState();
    if (!auth.isAuthenticated) return;

    // tell the server (best effort, never blocks logout)
    if (auth.token) {
        fetch(`${BASE_URL}/api/auth/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${auth.token}` }
        }).catch(() => {});
    }

    socket.disconnect();

    store.dispatch(logout());
    store.dispatch(clearContacts());
    store.dispatch(clearSelectedChat());
    store.dispatch(clearMessages());
    store.dispatch(resetPresence());

    // write the logged-out state to localStorage right away
    persistor.flush();

    store.dispatch(showAlert(
        reason
            ? { message: reason, type: 'warning' }
            : { message: 'You have been logged out', type: 'info' }
    ));
}
