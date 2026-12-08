import { Container, Entity, EntityComponentTypes, EquipmentSlot, ItemStack, Vector3 } from "@minecraft/server";

export class EntityUtils {
    public static getInventory(entity: Entity): Container | undefined {
        return entity.getComponent(EntityComponentTypes.Inventory)?.container;
    }

    public static getEquipment(entity: Entity): { head?: ItemStack; chest?: ItemStack; legs?: ItemStack; feet?: ItemStack; mainhand?: ItemStack; offhand?: ItemStack } | undefined {
        const equippable = entity.getComponent(EntityComponentTypes.Equippable);
        if (!equippable) return undefined;

        return {
            head: equippable.getEquipment(EquipmentSlot.Head),
            chest: equippable.getEquipment(EquipmentSlot.Chest),
            legs: equippable.getEquipment(EquipmentSlot.Legs),
            feet: equippable.getEquipment(EquipmentSlot.Feet),
            mainhand: equippable.getEquipment(EquipmentSlot.Mainhand),
            offhand: equippable.getEquipment(EquipmentSlot.Offhand)
        };
    }

    public static setEquipment(entity: Entity, slot: EquipmentSlot, item?: ItemStack): boolean {
        const equippable = entity.getComponent(EntityComponentTypes.Equippable);
        if (!equippable) return false;

        equippable.setEquipment(slot, item);
        return true;
    }

    /** Same as `entity.setDynamicProperty`; pass `undefined` to delete the property. */
    public static setDynamicProperty(entity: Entity, id: string, value?: boolean | number | string | Vector3): void {
        entity.setDynamicProperty(id, value);
    }

    /** `entity.getDynamicProperty` with a fallback value when the property is not set. */
    public static getDynamicProperty(entity: Entity, id: string, def?: boolean | number | string | Vector3): boolean | number | string | Vector3 | undefined {
        return entity.getDynamicProperty(id) ?? def;
    }
}
