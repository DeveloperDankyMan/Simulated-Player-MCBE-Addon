// CustomEvents — in-memory pub/sub used by the brain (e.g. "AIPInventoryChanged").
const listeners = new Map();

const slot = (event) => {
    if (!listeners.has(event)) listeners.set(event, new Set());
    return listeners.get(event);
};

export const CustomEvents = {
    /** @param {string} event @param {Function} callback */
    subscribe(event, callback) {
        if (typeof callback !== 'function') return callback;
        slot(event).add(callback);
        return callback;
    },
    /** @param {string} event @param {Function} callback */
    unsubscribe(event, callback) {
        slot(event).delete(callback);
        return callback;
    },
    /** @param {string} event @param {...any} args */
    emit(event, ...args) {
        for (const callback of [...slot(event)]) {
            try { callback(...args); } catch (error) { console.warn(`[CustomEvents] ${event} listener failed: ${error}`); }
        }
    },
    /** Drop every listener for an event (or all events). */
    clear(event) {
        if (event === undefined) listeners.clear();
        else listeners.delete(event);
    },
};

export default CustomEvents;
