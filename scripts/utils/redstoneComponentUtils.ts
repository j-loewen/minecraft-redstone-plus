import { Block, BlockPermutation, Dimension, Player, Vector3, system, world } from "@minecraft/server";
import { CustomForm, ObservableUIRawMessage } from "@minecraft/server-ui";
import { Vector3Utils } from "@minecraft/math";
import { BlockUtils } from "./blockUtils";
import { FormUtils } from "./formUtils";
import { PlayerUtils } from "./playerUtils";
import { TextUtils } from "./textUtils";

/** Describes the configurable time of one redstone component type. */
export interface TimingConfig {
    /** Custom component id; also the prefix of the dynamic property keys. */
    componentId: string;
    /** Lang key prefix for `<prefix>.title`, `<prefix>.current` and `<prefix>.set`. */
    langPrefix: string;
    defaultTicks: number;
    minTicks: number;
}

/**
 * Shared helpers for the repeater-like components (Pulse Timer, Pulse Extender):
 * they face `minecraft:cardinal_direction`, read power from the back, output from the front via the
 * `byteforgelabs:output` state, and store their time setting in world dynamic properties keyed by position.
 */
export class RedstoneComponentUtils {
    public static readonly STATE_DIRECTION = "minecraft:cardinal_direction";
    public static readonly STATE_POWERED = "byteforgelabs:powered";
    public static readonly STATE_OUTPUT = "byteforgelabs:output";

    /** Longest time the sliders allow: 9 m 59 s 9 rt, in game ticks. */
    public static readonly MAX_TICKS = 9 * 1200 + 59 * 20 + 9 * 2;

    public static readStates(block: Block): { facing: string; powered: boolean; output: number } {
        const states = block.permutation.getAllStates();

        return {
            facing: String(states[RedstoneComponentUtils.STATE_DIRECTION]),
            powered: states[RedstoneComponentUtils.STATE_POWERED] === true,
            output: Number(states[RedstoneComponentUtils.STATE_OUTPUT] ?? 0)
        };
    }

    public static setStates(block: Block, changes: Record<string, boolean | number | string>): void {
        const states = { ...block.permutation.getAllStates(), ...changes };
        block.setPermutation(BlockPermutation.resolve(block.typeId, states));
    }

    /**
     * Redstone power arriving at the back side, or undefined if the neighbour can't be read (e.g. unloaded chunk).
     * Another of our components behind only counts if it faces the same way (its output points into this one).
     */
    public static getInputPower(block: Block, facing: string): number | undefined {
        const back = Vector3Utils.scale(BlockUtils.getCardinalOffset(facing), -1);

        try {
            const source = block.offset(back);
            if (!source) return undefined;

            const sourceStates = source.permutation.getAllStates();
            if (RedstoneComponentUtils.STATE_OUTPUT in sourceStates) {
                const sameFacing = sourceStates[RedstoneComponentUtils.STATE_DIRECTION] === facing;

                return sameFacing ? Number(sourceStates[RedstoneComponentUtils.STATE_OUTPUT] ?? 0) : 0;
            }

            return source.getRedstonePower() ?? 0;
        } catch {
            return undefined;
        }
    }

    /** How often (in game ticks) a block checks that its scheduled named ticks still exist. */
    public static readonly MAINTENANCE_INTERVAL = 20;

    /**
     * Schedules a named tick on the block (delivered to the component's `onNamedTick`).
     * Returns false if it could not be scheduled (e.g. the block is in an unloaded chunk).
     */
    public static schedule(block: Block, name: string, delay: number): boolean {
        try {
            block.scheduleNamedTick(name, Math.max(1, Math.round(delay)));
            return true;
        } catch {
            return false;
        }
    }

    /** Ticks left until the named tick fires, or undefined if none is scheduled. */
    public static getRemaining(block: Block, name: string): number | undefined {
        try {
            return block.getAllScheduledNamedTicks().find((t) => t.eventName === name)?.tickDelay;
        } catch {
            return undefined;
        }
    }

    public static unschedule(block: Block, ...names: string[]): void {
        try {
            for (const name of names) block.removeScheduledNamedTicks(name);
        } catch {
            // block gone or chunk unloaded: nothing left to remove
        }
    }

    /**
     * True on one tick per MAINTENANCE_INTERVAL for this block (spread by position so not all blocks check at once).
     * Used to repair a block whose scheduled tick got lost, without paying for the check every tick.
     */
    public static isMaintenanceTick(block: Block): boolean {
        const n = system.currentTick + block.x * 7 + block.z * 13;
        const interval = RedstoneComponentUtils.MAINTENANCE_INTERVAL;

        return ((n % interval) + interval) % interval === 0;
    }

    public static getKey(componentId: string, dimension: Dimension, location: Vector3, field: string): string {
        return `${componentId}/${dimension.id}/${location.x},${location.y},${location.z}/${field}`;
    }

    public static getNumber(key: string): number | undefined {
        const value = world.getDynamicProperty(key);

        return typeof value === "number" ? value : undefined;
    }

    public static setNumber(key: string, value: number | undefined): void {
        world.setDynamicProperty(key, value);
    }

    public static clearData(componentId: string, dimension: Dimension, location: Vector3, fields: string[]): void {
        for (const field of fields) {
            world.setDynamicProperty(RedstoneComponentUtils.getKey(componentId, dimension, location, field), undefined);
        }
    }

    public static getTiming(config: TimingConfig, dimension: Dimension, location: Vector3): number {
        const value = RedstoneComponentUtils.getNumber(RedstoneComponentUtils.getKey(config.componentId, dimension, location, "interval"));

        return value !== undefined ? RedstoneComponentUtils.clampTicks(config, value) : config.defaultTicks;
    }

    /** Stores the time (clamped) and returns the value actually stored. */
    public static saveTiming(config: TimingConfig, dimension: Dimension, location: Vector3, ticks: number): number {
        const clamped = RedstoneComponentUtils.clampTicks(config, ticks);
        RedstoneComponentUtils.setNumber(RedstoneComponentUtils.getKey(config.componentId, dimension, location, "interval"), clamped);

        return clamped;
    }

    /** Splits game ticks into minutes, seconds and redstone ticks (0.1 s). */
    public static toParts(ticks: number): { minutes: number; seconds: number; rticks: number } {
        return {
            minutes: Math.floor(ticks / 1200),
            seconds: Math.floor((ticks % 1200) / 20),
            rticks: Math.floor((ticks % 20) / 2)
        };
    }

    public static fromParts(minutes: number, seconds: number, rticks: number): number {
        return minutes * 1200 + seconds * 20 + rticks * 2;
    }

    /** E.g. 4210 ticks → "3m 30.5s", 20 ticks → "1.0s". */
    public static formatTicks(ticks: number): string {
        const { minutes, seconds, rticks } = RedstoneComponentUtils.toParts(ticks);
        const secondsText = `${seconds}.${rticks}s`;

        return minutes > 0 ? `${minutes}m ${secondsText}` : secondsText;
    }

    /**
     * Shows the minutes / seconds / redstone ticks popup and saves the result.
     * Returns the saved time in game ticks, or undefined if canceled or the block is gone.
     */
    public static async openTimingForm(config: TimingConfig, player: Player, dimension: Dimension, location: Vector3): Promise<number | undefined> {
        const blockTypeId = dimension.getBlock(location)?.typeId;
        const current = RedstoneComponentUtils.getTiming(config, dimension, location);
        const parts = RedstoneComponentUtils.toParts(current);

        const minutes = FormUtils.writableNumber(parts.minutes);
        const seconds = FormUtils.writableNumber(parts.seconds);
        const rticks = FormUtils.writableNumber(parts.rticks);
        const requested = () => RedstoneComponentUtils.fromParts(minutes.getData(), seconds.getData(), rticks.getData());

        // Live summary of the time the sliders add up to (already clamped to the allowed range).
        const summaryText = () => TextUtils.translate(`${config.langPrefix}.current`, [RedstoneComponentUtils.formatTicks(RedstoneComponentUtils.clampTicks(config, requested()))]);
        const summary = new ObservableUIRawMessage(summaryText());
        const refresh = () => summary.setData(summaryText());
        minutes.subscribe(refresh);
        seconds.subscribe(refresh);
        rticks.subscribe(refresh);

        let confirmed = false;
        const form = new CustomForm(player, TextUtils.translate(`${config.langPrefix}.title`));
        form.label(summary)
            .slider(TextUtils.translate("byteforgelabs.timing.minutes"), minutes, 0, 9)
            .slider(TextUtils.translate("byteforgelabs.timing.seconds"), seconds, 0, 59)
            .slider(TextUtils.translate("byteforgelabs.timing.rticks"), rticks, 0, 9)
            .button(TextUtils.translate("byteforgelabs.timing.save"), () => {
                confirmed = true;
                FormUtils.close(form);
            })
            .closeButton();

        await FormUtils.show(form);
        if (!confirmed) return undefined;

        // The block may have been broken while the form was open.
        if (blockTypeId === undefined || dimension.getBlock(location)?.typeId !== blockTypeId) return undefined;

        const saved = RedstoneComponentUtils.saveTiming(config, dimension, location, requested());

        PlayerUtils.setActionBar(player, TextUtils.translate(`${config.langPrefix}.set`, [RedstoneComponentUtils.formatTicks(saved)]));

        return saved;
    }

    public static clampTicks(config: TimingConfig, ticks: number): number {
        return Math.min(RedstoneComponentUtils.MAX_TICKS, Math.max(config.minTicks, Math.round(ticks)));
    }
}
