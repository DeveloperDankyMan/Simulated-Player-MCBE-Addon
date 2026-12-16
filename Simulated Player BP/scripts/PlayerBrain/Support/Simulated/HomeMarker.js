/**
 * Script home marker for Simulated Player.
 * Stores a home location on the bot — no simulated:home_marker entity.
 */
const homes = new Map();

export class HomeMarker {
    /**
     * @param {string} ownerId
     * @param {{x:number,y:number,z:number}} location
     * @param {import('@minecraft/server').Dimension} [dimension]
     */
    constructor(ownerId, location, dimension) {
        this.id = `home_${ownerId}`;
        this.ownerId = ownerId;
        this.location = { x: location.x, y: location.y, z: location.z };
        this.dimension = dimension ?? location?.dimension ?? null;
        this._valid = true;
    }

    get isValid() { return this._valid; }

    updateLocation(location) {
        if (!this._valid || !location) return false;
        this.location.x = location.x;
        this.location.y = location.y;
        this.location.z = location.z;
        if (location.dimension) this.dimension = location.dimension;
        return true;
    }

    remove() {
        this._valid = false;
        homes.delete(this.ownerId);
        return true;
    }
}

export function setHome(ownerId, location, dimension) {
    const marker = new HomeMarker(ownerId, location, dimension);
    homes.set(ownerId, marker);
    return marker;
}

export function getHome(ownerId) {
    const marker = homes.get(ownerId);
    return marker?.isValid ? marker : null;
}

export function clearHome(ownerId) {
    const marker = homes.get(ownerId);
    if (marker) marker.remove();
    homes.delete(ownerId);
}
