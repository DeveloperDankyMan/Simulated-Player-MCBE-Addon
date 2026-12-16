import { TicksPerSecond } from "@minecraft/server";
import { LocationVar } from "../Context/LocationVar.js";
import { PickupItemsStep } from "../Steps/PickupItemsStep.js";
import TryPickupItemsProcedureData from "../../data/PlayerBrain/Procedures/TryPickupItemsProcedureData.js";
import InventoryHelper from "../../inventory/InventoryHelper.js";
import VirtualInventoryComponent from "../../inventory/VirtualInventoryComponent.js";
import { Procedure } from "../Procedure.js";
import { ExitType } from "../../StateSkeleton/Types.js";
import { ThrowItemProcedure } from "./ThrowItemProcedure.js";

const registry = [PickupItemsStep, ThrowItemProcedure];
const IGNORED_ITEM_TAGS = ["simulated:thrown", "simulated:clutter"];

export class TryPickupItemsProcedure extends Procedure {
    setDistanceType(type) {
        this.distanceType = type === "far" ? "far" : "near";
    }

    onEnter() {
        this.nearbyItems = [];
        VirtualInventoryComponent.get(this.context.entity)?.mergeAndCompact?.();
        const pickupItemsStep = this.getSubstate(PickupItemsStep);
        pickupItemsStep.setDistanceType(this.distanceType);
        this.setSubstate(pickupItemsStep);
    }

    onExit(exitType) {
        this.nearbyItems = [];
        if (exitType !== ExitType.Standard) return;
        VirtualInventoryComponent.get(this.context.entity)?.mergeAndCompact?.();
    }

    onActiveTick() {
        if (this.currentSubstate?.is(ThrowItemProcedure)) return;

        // Match AI Players: first process the last magnet batch, then periodically
        // pull nearby drops to the native player's location. The near pickup step
        // itself never walks away from a mined block.
        this.tryPickupNearbyItems();
        if (this.activeTicks % TryPickupItemsProcedureData.ItemMagnetInterval !== 0) return;
        this.applyItemMagnet();
    }

    applyItemMagnet() {
        const entity = this.context.entity;
        if (!entity?.isValid || !entity.dimension) return;

        const current = this.context.getValue(LocationVar) ?? entity.location;
        const location = { x: current.x, y: current.y, z: current.z };
        let nearbyItems;
        try {
            nearbyItems = entity.dimension.getEntities({
                location,
                type: "minecraft:item",
                excludeTags: IGNORED_ITEM_TAGS,
                maxDistance: TryPickupItemsProcedureData.ItemMagnetDistance
            });
        } catch {
            this.nearbyItems = [];
            return;
        }

        this.nearbyItems = nearbyItems;
        for (const item of nearbyItems) {
            if (!item?.isValid) continue;
            try { item.teleport(location); } catch { /* item despawned or became invalid */ }
        }
    }

    tryPickupNearbyItems() {
        const entity = this.context.entity;
        const virtualInventory = VirtualInventoryComponent.get(entity);
        if (!entity?.isValid || !virtualInventory) return;

        const ownerTag = `simulated:owner.${entity.nameTag}`;
        for (const item of this.nearbyItems) {
            if (!item?.isValid) continue;
            try {
                if (item.hasTag(ownerTag)) item.removeTag(ownerTag);
            } catch {}

            let itemStack;
            try { itemStack = item.getComponent("minecraft:item")?.itemStack; } catch {}
            if (!itemStack) continue;

            let canFit = true;
            try { canFit = virtualInventory.hasSpaceForItemStack(itemStack); } catch {}
            if (canFit) continue;
            if (this.tryThrowLowerValueItem(itemStack)) return;
        }
    }

    tryThrowLowerValueItem(groundItem) {
        const groundItemValue = InventoryHelper.getItemValue(groundItem.typeId);
        const lowestInventoryValue = InventoryHelper.findLowestValueSlot(this.context.entity);
        if (!lowestInventoryValue || lowestInventoryValue.score >= groundItemValue) return false;

        const throwItemProcedure = this.getSubstate(ThrowItemProcedure);
        throwItemProcedure.setSlot(lowestInventoryValue.slot);
        this.setSubstate(throwItemProcedure);
        return true;
    }

    onSubstateComplete(state) {
        if (state.is(PickupItemsStep)) {
            this.setSubstate(null);
            this.broadcastSignal("onComplete");
        } else if (state.is(ThrowItemProcedure)) {
            this.setSubstate(this.getSubstate(PickupItemsStep));
        }
    }

    onSubstateFailure() {
        this.setSubstate(null);
        this.broadcastSignal("onFailure");
    }

    constructor(...args) {
        super(...args);
        this.timeoutDuration = 30 * TicksPerSecond;
        this.distanceType = "near";
        this.nearbyItems = [];
    }
}

TryPickupItemsProcedure.definition = {
    identifier: "procedure:try_pickup_items",
    priority: TryPickupItemsProcedureData.Priority,
    registry,
    initialState: null
};
