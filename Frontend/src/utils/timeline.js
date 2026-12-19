import { formatDayLabel, isSameDay } from './format';

export const GROUP_GAP = 5 * 60 * 1000; // messages within 5 min from the same person are grouped

// turn messages into date separators + messages, marking the first of each group
export function buildTimeline(messages) {
    const items = [];
    messages.forEach((m, i) => {
        const prev = messages[i - 1];
        const newDay = !prev || !isSameDay(prev.createdAt, m.createdAt);
        if (newDay) {
            items.push({ type: 'day', key: `day-${m._id}`, label: formatDayLabel(m.createdAt) });
        }
        const firstOfGroup =
            newDay ||
            prev.senderId !== m.senderId ||
            new Date(m.createdAt) - new Date(prev.createdAt) > GROUP_GAP;
        items.push({ type: 'msg', key: m._id, message: m, firstOfGroup });
    });
    return items;
}
