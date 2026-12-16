// PlayersCache — one place that answers "who is online right now".
import { world } from '@minecraft/server';

export const PlayersCache = {
    /** @returns {import('@minecraft/server').Player[]} every player currently in the world */
    getAllPlayerEntities() {
        try {
            return world.getAllPlayers();
        } catch {
            // Early execution: the world is not loaded yet.
            return [];
        }
    },
};

export default PlayersCache;
