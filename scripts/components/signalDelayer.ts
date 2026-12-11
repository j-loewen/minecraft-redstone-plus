import {
    Block,
    BlockComponentBlockBreakEvent,
    BlockComponentNamedTickEvent,
    BlockComponentPlayerInteractEvent,
    BlockComponentTickEvent,
    Dimension,
    Player,
    ScheduledNamedTick,
    Vector3
} from "@minecraft/server";
import { RedstoneComponentUtils, TimingConfig } from "../utils/redstoneComponentUtils";

/**
 * Signal Delayer: a repeater-like block whose front output replays the input from the back,
 * delayed by the configured time. Strength and duration match the input, and any number of
 * pulses can be "in flight" at once.
 *
 * Every input change becomes one scheduled named tick `d<seq>_<strength>` that sets the output when it fires.
 * Changes always fire in the order they happened (a change is never scheduled before an earlier pending one).
 * While changes are pending, the world dynamic properties `last` (newest input seen) and `seq` (name counter)
 * are kept by position; in the steady state nothing is stored and `onTick` only reads.
 */
export class SignalDelayer {
    public static readonly COMPONENT_ID = "byteforgelabs:signal_delayer";

    /** Most pending signal changes kept per block; further changes are folded into the newest one. */
    public static readonly MAX_QUEUE = 1000;

    /** Prefix of the named ticks; the full name is `d<seq>_<strength>`. */
    private static readonly TICK_PREFIX = "d";
    private static readonly MAX_SEQ = 1_000_000;

    public static readonly TIMING: TimingConfig = {
        componentId: SignalDelayer.COMPONENT_ID,
        langPrefix: "byteforgelabs.signal_delayer",
        defaultTicks: 20,
        minTicks: 2
    };

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { facing, powered, output } = RedstoneComponentUtils.readStates(block);

        const input = RedstoneComponentUtils.getInputPower(block, facing);
        // Back neighbour not readable (e.g. in an unloaded chunk): keep everything as it is.
        if (input === undefined) return;

        // `powered` only drives the texture (input side lit); the output follows the delayed queue.
        if (powered !== input > 0) RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: input > 0 });

        const lastKey = SignalDelayer.getKey(block, "last");
        const stored = RedstoneComponentUtils.getNumber(lastKey);
        // Nothing stored means a steady state: the output already equals the last input.
        const last = stored ?? output;

        if (input !== last) {
            SignalDelayer.queueChange(block, input);
            RedstoneComponentUtils.setNumber(lastKey, input);
            return;
        }

        // All changes delivered (or lost): settle on the newest input and stop storing.
        if (stored !== undefined && RedstoneComponentUtils.isMaintenanceTick(block) && !SignalDelayer.hasPending(block)) {
            if (output !== stored) RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_OUTPUT]: stored });
            SignalDelayer.clearPendingData(block);
        }
    }

    public static onNamedTick(event: BlockComponentNamedTickEvent): void {
        if (!event.isMine() || !event.name.startsWith(SignalDelayer.TICK_PREFIX)) return;

        const strength = Number(event.name.slice(event.name.lastIndexOf("_") + 1));
        if (!Number.isInteger(strength) || strength < 0 || strength > 15) return;

        const { output } = RedstoneComponentUtils.readStates(event.block);
        if (strength !== output) RedstoneComponentUtils.setStates(event.block, { [RedstoneComponentUtils.STATE_OUTPUT]: strength });
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void SignalDelayer.openSettings(event.player, event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        RedstoneComponentUtils.clearData(SignalDelayer.COMPONENT_ID, event.dimension, event.block.location, ["interval", "last", "seq"]);
    }

    /** Schedules the output change to `strength`, after the delay and after every change already pending. */
    private static queueChange(block: Block, strength: number): void {
        const pending = SignalDelayer.getPending(block);
        const newest = pending.reduce<ScheduledNamedTick | undefined>((a, b) => (!a || b.tickDelay > a.tickDelay ? b : a), undefined);

        const seqKey = SignalDelayer.getKey(block, "seq");
        const seq = ((RedstoneComponentUtils.getNumber(seqKey) ?? 0) + 1) % SignalDelayer.MAX_SEQ;
        RedstoneComponentUtils.setNumber(seqKey, seq);
        const name = `${SignalDelayer.TICK_PREFIX}${seq}_${strength}`;

        if (newest && pending.length >= SignalDelayer.MAX_QUEUE) {
            // Queue full: replace the newest change so the output still ends at the right strength.
            RedstoneComponentUtils.unschedule(block, newest.eventName);
            RedstoneComponentUtils.schedule(block, name, newest.tickDelay);
            return;
        }

        // Changes already queued keep their due time, so after the delay was shortened a new change waits for them.
        const delay = RedstoneComponentUtils.getTiming(SignalDelayer.TIMING, block.dimension, block.location);
        RedstoneComponentUtils.schedule(block, name, Math.max(delay, (newest?.tickDelay ?? 0) + 1));
    }

    private static getPending(block: Block): ScheduledNamedTick[] {
        try {
            return block.getAllScheduledNamedTicks().filter((t) => t.eventName.startsWith(SignalDelayer.TICK_PREFIX));
        } catch {
            return [];
        }
    }

    private static hasPending(block: Block): boolean {
        return SignalDelayer.getPending(block).length > 0;
    }

    private static clearPendingData(block: Block): void {
        RedstoneComponentUtils.clearData(SignalDelayer.COMPONENT_ID, block.dimension, block.location, ["last", "seq"]);
    }

    private static getKey(block: Block, field: "last" | "seq"): string {
        return RedstoneComponentUtils.getKey(SignalDelayer.COMPONENT_ID, block.dimension, block.location, field);
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        // Changes already queued keep their original due time; the new delay applies to later input changes.
        await RedstoneComponentUtils.openTimingForm(SignalDelayer.TIMING, player, dimension, location);
    }
}
