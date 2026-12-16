class AgesData {
}
AgesData.AgePriorities = [
    "wood",
    "stone",
    "torch",
    "copper",
    "iron",
    "diamond",
    "evergreen"
];
AgesData.WoodenAgeRequirements = [
    {
        id: "minecraft:wooden_pickaxe",
        amount: 1
    },
    {
        id: "minecraft:wooden_axe",
        amount: 1
    },
    {
        id: "minecraft:wooden_shovel",
        amount: 1
    },
    {
        id: "minecraft:wooden_sword",
        amount: 1
    }
];
AgesData.StoneAgeRequirements = [
    {
        id: "minecraft:stone_pickaxe",
        amount: 1
    },
    {
        id: "minecraft:stone_axe",
        amount: 1
    },
    {
        id: "minecraft:stone_shovel",
        amount: 1
    },
    {
        id: "minecraft:stone_sword",
        amount: 1
    }
];
AgesData.TorchAgeRequirements = [
    {
        id: "minecraft:torch",
        amount: 32
    }
];
AgesData.CopperAgeRequirements = [
    {
        id: "minecraft:copper_pickaxe",
        amount: 1
    },
    {
        id: "minecraft:copper_axe",
        amount: 1
    },
    {
        id: "minecraft:copper_shovel",
        amount: 1
    },
    {
        id: "minecraft:copper_sword",
        amount: 1
    },
    {
        id: "minecraft:copper_helmet",
        amount: 1
    },
    {
        id: "minecraft:copper_chestplate",
        amount: 1
    },
    {
        id: "minecraft:copper_leggings",
        amount: 1
    },
    {
        id: "minecraft:copper_boots",
        amount: 1
    }
];
AgesData.IronAgeRequirements = [
    {
        id: "minecraft:iron_pickaxe",
        amount: 1
    },
    {
        id: "minecraft:iron_axe",
        amount: 1
    },
    {
        id: "minecraft:iron_shovel",
        amount: 1
    },
    {
        id: "minecraft:iron_sword",
        amount: 1
    },
    {
        id: "minecraft:iron_helmet",
        amount: 1
    },
    {
        id: "minecraft:iron_chestplate",
        amount: 1
    },
    {
        id: "minecraft:iron_leggings",
        amount: 1
    },
    {
        id: "minecraft:iron_boots",
        amount: 1
    }
];
AgesData.DiamondAgeRequirements = [
    {
        id: "minecraft:diamond_pickaxe",
        amount: 1
    },
    {
        id: "minecraft:diamond_axe",
        amount: 1
    },
    {
        id: "minecraft:diamond_shovel",
        amount: 1
    },
    {
        id: "minecraft:diamond_sword",
        amount: 1
    },
    {
        id: "minecraft:diamond_helmet",
        amount: 1
    },
    {
        id: "minecraft:diamond_chestplate",
        amount: 1
    },
    {
        id: "minecraft:diamond_leggings",
        amount: 1
    },
    {
        id: "minecraft:diamond_boots",
        amount: 1
    }
];
AgesData.EvergreenAgeOptions = [
    {
        id: "minecraft:copper_block",
        amount: 1
    },
    {
        id: "minecraft:iron_block",
        amount: 1
    },
    {
        id: "minecraft:gold_block",
        amount: 1
    },
    {
        id: "minecraft:diamond_block",
        amount: 1
    },
    {
        id: "minecraft:lapis_block",
        amount: 1
    },
    {
        id: "minecraft:redstone_block",
        amount: 1
    }
];
AgesData.AgeRequirementsMap = {
    wood: AgesData.WoodenAgeRequirements,
    torch: AgesData.TorchAgeRequirements,
    stone: AgesData.StoneAgeRequirements,
    copper: AgesData.CopperAgeRequirements,
    iron: AgesData.IronAgeRequirements,
    diamond: AgesData.DiamondAgeRequirements,
    evergreen: AgesData.EvergreenAgeOptions
};
export { AgesData as default };