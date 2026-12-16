// Same keys AI Players keeps in EntityStore. A Simulated Player cannot take
// the gm1_sky:* entity properties, so these live here and are mirrored to
// dynamic properties by the library store.
export const PersistentProperties = {
    PlayerInitialized: false,
    LinkedOwnerId: "",
    EnteredVolumes: [],
    linkIdDefault: "",
    linkIdHitreg: "",
    currentAge: "wood",
    previousAge: null,
    inCoopMode: false,
    lastNearPlayerTimestamp: 0,
    ownedFurnaceLocation: null,
    ownedCraftingTableLocation: null,
    hasInteractedWithAIP: false,
    nodeIndex: -1,
    isUnderwater: false,
    isFleeing: false,
    isDejected: false,
    isSprinting: false,
    isEmoting: 0,
    isUsingItem: false
};

export const TemporaryProperties = {
    PlayerHasMoved: false,
    PreCutsceneLocation: null,
    EnteredVolumes: []
};
