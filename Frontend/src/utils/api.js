import { store } from '../store/store';
import { performLogout } from './session';
import BASE_URL from '../../config';

/*
Small wrapper around fetch:
- adds the JWT from the store
- turns error responses into thrown Errors with the server's message
- logs the user out when the token is rejected (expired / invalid)
*/
export async function apiFetch(path, { method = 'GET', body } = {}) {
    const token = store.getState().auth.token;

    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });

    let data = null;
    try {
        data = await response.json();
    } catch {
        data = null;
    }

    if (response.status === 401 && token) {
        performLogout({ reason: 'Your session expired. Please log in again.' });
        const err = new Error('Session expired');
        err.silent = true;
        throw err;
    }

    if (!response.ok) {
        throw new Error(
            (data && (data.message || data.error)) || 'Something went wrong'
        );
    }

    return data;
}
