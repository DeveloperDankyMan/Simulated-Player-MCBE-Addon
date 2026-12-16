import { EntityComponentTypes } from "@minecraft/server";

/** What the bot can shoot with, best first. */
const RANGED_WEAPONS = ["minecraft:crossbow", "minecraft:bow"];
/** Beyond this a swing cannot reach, so a bow is worth drawing. */
const MIN_SHOOT_DISTANCE = 5;

/**
 * Equipment and ammunition checks for combat.
 *
 * These read the simulated player's own container and equipment, because the
 * pack's inventory components only ever attach to mobs.
 */
export class CombatHelper {
    static container(entity) {
        try {
            return entity?.getComponent?.(EntityComponentTypes.Inventory)?.container ?? undefined;
        } catch {
            return undefined;
        }
    }

    static count(entity, typeId) {
        const container = this.container(entity);
        if (!container) return 0;
        let total = 0;
        for (let slot = 0; slot < (container.size ?? 36); slot++) {
            const item = container.getItem(slot);
            if (item?.typeId === typeId) total += item.amount ?? 1;
        }
        return total;
    }

    static rangedWeapon(entity) {
        if (this.count(entity, "minecraft:arrow") < 1) return undefined;
        return RANGED_WEAPONS.find((typeId) => this.count(entity, typeId) > 0);
    }

    static hasShield(entity) {
        return this.count(entity, "minecraft:shield") > 0;
    }

    static distance(entity, target) {
        const a = entity?.location;
        const b = target?.location;
        if (!a || !b) return Infinity;
        return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    }

    /** A bow is only worth it when the target is out of reach and ammo exists. */
    static canShootAt(entity, target) {
        if (!entity || !target) return false;
        if (this.distance(entity, target) < MIN_SHOOT_DISTANCE) return false;
        return this.rangedWeapon(entity) !== undefined;
    }
}
export { CombatHelper as default };
