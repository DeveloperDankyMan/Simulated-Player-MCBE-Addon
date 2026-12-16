// EventSubscriber — subscribe to a Minecraft event bus by name and keep the handle.
//   EventSubscriber.subscribe("WorldAfterEvents", "playerBreakBlock", callback)
import { world, system } from '@minecraft/server';

const buses = () => ({
    WorldAfterEvents: world?.afterEvents,
    WorldBeforeEvents: world?.beforeEvents,
    SystemAfterEvents: system?.afterEvents,
    SystemBeforeEvents: system?.beforeEvents,
});

let nextId = 1;
const handles = new Map();

export const EventSubscriber = {
    /**
     * @param {string} type bus name, e.g. "WorldAfterEvents"
     * @param {string} event event id, e.g. "playerBreakBlock"
     * @param {Function} callback
     * @param {Object} [options] { persist } - kept for call-site compatibility
     * @returns {number} handle for unsubscribe
     */
    subscribe(type, event, callback, options = {}) {
        const bus = buses()[type];
        const signal = bus?.[event];
        const id = nextId++;
        if (!signal?.subscribe) {
            console.warn(`[EventSubscriber] no such event: ${type}.${event}`);
            return id;
        }
        try {
            signal.subscribe(callback);
            handles.set(id, { type, event, callback });
        } catch (error) {
            console.warn(`[EventSubscriber] could not subscribe to ${type}.${event}: ${error}`);
        }
        return id;
    },

    /** @param {string} type @param {string} event @param {number} id */
    unsubscribe(type, event, id, _options = {}) {
        const handle = handles.get(id) ?? { type, event };
        handles.delete(id);
        try {
            buses()[type]?.[event]?.unsubscribe?.(handle.callback ?? (() => { }));
        } catch { /* already gone */ }
    },
};

export default EventSubscriber;
