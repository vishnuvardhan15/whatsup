const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
};

const daysAgo = (date) =>
    Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY);

// 10:42 PM
export function formatTime(date) {
    if (!date) return '';
    return new Date(date).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit'
    });
}

// Today / Yesterday / Monday / 4 Dec 2026  (date separators in a chat)
export function formatDayLabel(date) {
    const diff = daysAgo(date);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff < 7) {
        return new Date(date).toLocaleDateString([], { weekday: 'long' });
    }
    return new Date(date).toLocaleDateString([], {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}

// time shown next to a contact in the sidebar
export function formatListTime(date) {
    if (!date) return '';
    const diff = daysAgo(date);
    if (diff === 0) return formatTime(date);
    if (diff === 1) return 'Yesterday';
    if (diff < 7) {
        return new Date(date).toLocaleDateString([], { weekday: 'short' });
    }
    return new Date(date).toLocaleDateString([], {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit'
    });
}

// last seen today at 10:42 PM
export function formatLastSeen(date) {
    if (!date) return '';
    const diff = daysAgo(date);
    if (diff === 0) return `last seen today at ${formatTime(date)}`;
    if (diff === 1) return `last seen yesterday at ${formatTime(date)}`;
    return `last seen ${new Date(date).toLocaleDateString([], {
        day: 'numeric',
        month: 'short'
    })} at ${formatTime(date)}`;
}

export function isSameDay(a, b) {
    return startOfDay(a) === startOfDay(b);
}

export function getInitials(name = '') {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
