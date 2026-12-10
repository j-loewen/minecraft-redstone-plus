import {
    Block,
    BlockComponentPlayerInteractEvent,
    BlockPermutation,
    Dimension,
    Direction,
    EntityComponentTypes,
    EquipmentSlot,
    Player,
    RawMessage,
    Vector3,
    system,
    world
} from "@minecraft/server";
import { MinecraftItemTypes } from "@minecraft/vanilla-data";
import { Vector3Utils } from "@minecraft/math";
import { BlockUtils } from "./blockUtils";
import { PlayerUtils } from "./playerUtils";
import { RedstoneComponentUtils } from "./redstoneComponentUtils";

/** One sender's signal on a channel. `previous` / `changedAt` let receivers read the value as of the previous tick. */
interface SenderEntry {
    dimensionId: string;
    location: Vector3;
    strength: number;
    previous: number;
    changedAt: number;
}

/** Stored form of an active sender (strength > 0) in a channel's dynamic property. */
interface StoredSender {
    d: string;
    x: number;
    y: number;
    z: number;
    s: number;
}

/**
 * Shared logic of the Remote Sender and Remote Receiver: the two-colour channel (block states `color_a` / `color_b`,
 * set with dyes) and the channel registry of active senders.
 *
 * Registry: one world dynamic property per channel (`byteforgelabs:remote_link/<channel>`, JSON list of the senders
 * with strength > 0) is the source of truth. Because every receiver polls its channel each tick, the properties are
 * read once into the `cache` map and both are updated together when a sender changes. This is the one deliberate
 * exception to "utils hold no state": the cache only mirrors the dynamic properties.
 *
 * Receivers see a change exactly one tick after the sender noticed it, whatever order the blocks tick in, so
 * strength and duration of every signal are kept.
 */
export class RemoteLinkUtils {
    public static readonly SENDER_BLOCK_ID = "byteforgelabs:remote_sender";

    public static readonly STATE_COLOR_A = "byteforgelabs:color_a";
    public static readonly STATE_COLOR_B = "byteforgelabs:color_b";

    /** Largest distance (blocks, straight line, same dimension) between a sender and a receiver. */
    public static readonly RANGE = 256;

    /** How often `cleanup` runs, in game ticks (5 s). */
    public static readonly CLEANUP_INTERVAL = 100;

    /** Channel colours in vanilla dye order; the index is the value of the colour states. */
    public static readonly COLORS: readonly { name: string; dye: string }[] = [
        { name: "white", dye: MinecraftItemTypes.WhiteDye },
        { name: "orange", dye: MinecraftItemTypes.OrangeDye },
        { name: "magenta", dye: MinecraftItemTypes.MagentaDye },
        { name: "light_blue", dye: MinecraftItemTypes.LightBlueDye },
        { name: "yellow", dye: MinecraftItemTypes.YellowDye },
        { name: "lime", dye: MinecraftItemTypes.LimeDye },
        { name: "pink", dye: MinecraftItemTypes.PinkDye },
        { name: "gray", dye: MinecraftItemTypes.GrayDye },
        { name: "light_gray", dye: MinecraftItemTypes.LightGrayDye },
        { name: "cyan", dye: MinecraftItemTypes.CyanDye },
        { name: "purple", dye: MinecraftItemTypes.PurpleDye },
        { name: "blue", dye: MinecraftItemTypes.BlueDye },
        { name: "brown", dye: MinecraftItemTypes.BrownDye },
        { name: "green", dye: MinecraftItemTypes.GreenDye },
        { name: "red", dye: MinecraftItemTypes.RedDye },
        { name: "black", dye: MinecraftItemTypes.BlackDye }
    ];

    private static readonly PROPERTY_PREFIX = "byteforgelabs:remote_link/";

    /** channel → (sender key → entry). Mirrors the dynamic properties; see the class comment. */
    private static readonly cache = new Map<number, Map<string, SenderEntry>>();

    // ---- channel colours ----

    public static getColors(permutation: BlockPermutation): { a: number; b: number } {
        const states = permutation.getAllStates();

        return {
            a: Number(states[RemoteLinkUtils.STATE_COLOR_A] ?? 0),
            b: Number(states[RemoteLinkUtils.STATE_COLOR_B] ?? 0)
        };
    }

    public static getChannel(permutation: BlockPermutation): number {
        const { a, b } = RemoteLinkUtils.getColors(permutation);

        return a * 16 + b;
    }

    /**
     * Handles a player interaction with a sender or receiver. With a dye on the top face, sets the colour of the slot
     * that was hit (left half = A, right half = B, seen from behind the block); otherwise shows the channel.
     * Returns the old channel if it changed.
     */
    public static onInteract(event: BlockComponentPlayerInteractEvent): number | undefined {
        const player = event.player;
        if (!player) return undefined;

        const block = event.block;
        const colors = RemoteLinkUtils.getColors(block.permutation);
        const dye = RemoteLinkUtils.getHeldDye(player);

        if (dye === undefined || event.face !== Direction.Up || !event.faceLocation) {
            PlayerUtils.setActionBar(player, RemoteLinkUtils.channelMessage("byteforgelabs.remote_link.channel", colors.a, colors.b));
            return undefined;
        }

        const facing = RedstoneComponentUtils.readStates(block).facing;
        const slotA = RemoteLinkUtils.isLeftHalf(facing, event.faceLocation);
        const next = slotA ? { a: dye, b: colors.b } : { a: colors.a, b: dye };
        if (next.a === colors.a && next.b === colors.b) {
            PlayerUtils.setActionBar(player, RemoteLinkUtils.channelMessage("byteforgelabs.remote_link.channel", colors.a, colors.b));
            return undefined;
        }

        const before = RemoteLinkUtils.getChannel(block.permutation);
        RedstoneComponentUtils.setStates(block, { [RemoteLinkUtils.STATE_COLOR_A]: next.a, [RemoteLinkUtils.STATE_COLOR_B]: next.b });
        PlayerUtils.setActionBar(player, RemoteLinkUtils.channelMessage("byteforgelabs.remote_link.set", next.a, next.b));

        return before;
    }

    /** Index in COLORS of the dye the player holds in the main hand, or undefined. */
    private static getHeldDye(player: Player): number | undefined {
        const slot = player.getComponent(EntityComponentTypes.Equippable)?.getEquipmentSlot(EquipmentSlot.Mainhand);
        if (!slot?.hasItem()) return undefined;

        const index = RemoteLinkUtils.COLORS.findIndex((c) => c.dye === slot.typeId);

        return index >= 0 ? index : undefined;
    }

    /**
     * True if the hit point (relative to the block's north-west bottom corner) lies on the left half of the top,
     * seen from behind the block, i.e. by a player looking in the block's facing direction.
     */
    private static isLeftHalf(facing: string, faceLocation: Vector3): boolean {
        const forward = BlockUtils.getCardinalOffset(facing);
        const right = { x: -forward.z, z: forward.x };

        return (faceLocation.x - 0.5) * right.x + (faceLocation.z - 0.5) * right.z < 0;
    }

    private static channelMessage(key: string, a: number, b: number): RawMessage {
        const color = (i: number): RawMessage => ({ translate: `byteforgelabs.color.${RemoteLinkUtils.COLORS[i].name}` });

        return { translate: key, with: { rawtext: [color(a), color(b)] } };
    }

    // ---- channel registry ----

    /** Records a sender's current strength on a channel. Writes nothing if it didn't change. */
    public static setSenderStrength(dimension: Dimension, location: Vector3, channel: number, strength: number): void {
        const entries = RemoteLinkUtils.load(channel);
        const key = RemoteLinkUtils.getSenderKey(dimension.id, location);
        const entry = entries.get(key);
        if ((entry?.strength ?? 0) === strength) return;

        const now = system.currentTick;
        if (entry) {
            // Several changes within one tick: receivers still see the value from before this tick.
            if (entry.changedAt !== now) entry.previous = entry.strength;
            entry.strength = strength;
            entry.changedAt = now;
        } else {
            entries.set(key, { dimensionId: dimension.id, location: { ...location }, strength, previous: 0, changedAt: now });
        }

        RemoteLinkUtils.save(channel, entries);
    }

    /** Strongest signal (as of the previous tick) of the senders on the channel within range of the location. */
    public static getChannelStrength(dimension: Dimension, location: Vector3, channel: number): number {
        const now = system.currentTick;
        let strongest = 0;

        for (const entry of RemoteLinkUtils.load(channel).values()) {
            const value = entry.changedAt < now ? entry.strength : entry.previous;
            if (value <= strongest || entry.dimensionId !== dimension.id) continue;
            if (Vector3Utils.distance(entry.location, location) > RemoteLinkUtils.RANGE) continue;

            strongest = value;
        }

        return strongest;
    }

    /**
     * Forgets switched-off senders once receivers have seen it, and switches off entries whose block is loaded but is
     * no longer a sender on that channel (e.g. replaced by /setblock or /fill, where onBreak doesn't fire).
     * Senders in unloaded chunks keep their last strength. Run it periodically.
     */
    public static cleanup(): void {
        for (const id of world.getDynamicPropertyIds()) {
            if (!id.startsWith(RemoteLinkUtils.PROPERTY_PREFIX)) continue;
            const channel = Number(id.slice(RemoteLinkUtils.PROPERTY_PREFIX.length));
            if (Number.isInteger(channel)) RemoteLinkUtils.load(channel);
        }

        const now = system.currentTick;
        for (const [channel, entries] of RemoteLinkUtils.cache) {
            for (const [key, entry] of entries) {
                if (entry.strength === 0) {
                    if (entry.changedAt < now) entries.delete(key);
                    continue;
                }

                const block = RemoteLinkUtils.getLoadedBlock(entry.dimensionId, entry.location);
                if (block && (block.typeId !== RemoteLinkUtils.SENDER_BLOCK_ID || RemoteLinkUtils.getChannel(block.permutation) !== channel)) {
                    RemoteLinkUtils.setSenderStrength(block.dimension, entry.location, channel, 0);
                }
            }
            if (entries.size === 0) RemoteLinkUtils.cache.delete(channel);
        }
    }

    private static load(channel: number): Map<string, SenderEntry> {
        const cached = RemoteLinkUtils.cache.get(channel);
        if (cached) return cached;

        const entries = new Map<string, SenderEntry>();
        const raw = world.getDynamicProperty(RemoteLinkUtils.PROPERTY_PREFIX + channel);
        if (typeof raw === "string") {
            try {
                for (const s of JSON.parse(raw) as StoredSender[]) {
                    const location = { x: s.x, y: s.y, z: s.z };
                    entries.set(RemoteLinkUtils.getSenderKey(s.d, location), { dimensionId: s.d, location, strength: s.s, previous: s.s, changedAt: -1 });
                }
            } catch {
                console.warn(`[Remote Link] ignoring unreadable data of channel ${channel}`);
            }
        }

        RemoteLinkUtils.cache.set(channel, entries);

        return entries;
    }

    private static save(channel: number, entries: Map<string, SenderEntry>): void {
        const active: StoredSender[] = [];
        for (const e of entries.values()) {
            if (e.strength > 0) active.push({ d: e.dimensionId, x: e.location.x, y: e.location.y, z: e.location.z, s: e.strength });
        }

        world.setDynamicProperty(RemoteLinkUtils.PROPERTY_PREFIX + channel, active.length > 0 ? JSON.stringify(active) : undefined);
    }

    private static getSenderKey(dimensionId: string, location: Vector3): string {
        return `${dimensionId}/${location.x},${location.y},${location.z}`;
    }

    /** The block if its chunk is loaded, otherwise undefined. */
    private static getLoadedBlock(dimensionId: string, location: Vector3): Block | undefined {
        try {
            return world.getDimension(dimensionId).getBlock(location);
        } catch {
            return undefined;
        }
    }
}
