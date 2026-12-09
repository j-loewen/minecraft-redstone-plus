import {
    Block,
    BlockComponentBlockBreakEvent,
    BlockComponentNamedTickEvent,
    BlockComponentPlayerInteractEvent,
    BlockComponentTickEvent,
    Dimension,
    Player,
    Vector3
} from "@minecraft/server";
import { RedstoneComponentUtils, TimingConfig } from "../utils/redstoneComponentUtils";

/**
 * Pulse Timer: a repeater-like block. While its back side is powered it sends a short pulse
 * (same strength as the input) out of its front side every interval, starting immediately.
 *
 * The per-tick `onTick` only watches the input (read-only unless it changes). The clock itself runs on
 * scheduled named ticks: `pulse` starts a pulse and schedules the next one, `pulse_end` switches the output off.
 * Per-block data: block states (`powered`, `output`) and the `interval` world dynamic property.
 */
export class PulseTimer {
    public static readonly COMPONENT_ID = "byteforgelabs:pulse_timer";

    /** Pulse length in game ticks (2 = one redstone tick). */
    public static readonly PULSE_LENGTH = 2;

    public static readonly TICK_PULSE = "pulse";
    public static readonly TICK_PULSE_END = "pulse_end";

    public static readonly TIMING: TimingConfig = {
        componentId: PulseTimer.COMPONENT_ID,
        langPrefix: "byteforgelabs.pulse_timer",
        defaultTicks: 20,
        // Pulse on for PULSE_LENGTH, off for PULSE_LENGTH.
        minTicks: PulseTimer.PULSE_LENGTH * 2
    };

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { facing, powered, output } = RedstoneComponentUtils.readStates(block);

        const input = RedstoneComponentUtils.getInputPower(block, facing);
        // Back neighbour not readable (e.g. in an unloaded chunk): keep everything as it is.
        if (input === undefined) return;

        if (input <= 0) {
            if (powered || output !== 0) {
                RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: false, [RedstoneComponentUtils.STATE_OUTPUT]: 0 });
                RedstoneComponentUtils.unschedule(block, PulseTimer.TICK_PULSE, PulseTimer.TICK_PULSE_END);
            }
            return;
        }

        if (!powered) {
            // Input just turned on: pulse now and start the clock.
            PulseTimer.pulse(block, input, true);
            return;
        }

        // Running: repair a lost clock (e.g. an older world or a missed event), checked only now and then.
        if (RedstoneComponentUtils.isMaintenanceTick(block)) {
            if (!block.hasScheduledNamedTick(PulseTimer.TICK_PULSE)) RedstoneComponentUtils.schedule(block, PulseTimer.TICK_PULSE, 1);
            if (output !== 0 && !block.hasScheduledNamedTick(PulseTimer.TICK_PULSE_END)) RedstoneComponentUtils.schedule(block, PulseTimer.TICK_PULSE_END, 1);
        }
    }

    public static onNamedTick(event: BlockComponentNamedTickEvent): void {
        if (!event.isMine()) return;

        const block = event.block;
        const { facing, powered, output } = RedstoneComponentUtils.readStates(block);
        if (!powered) return;

        if (event.name === PulseTimer.TICK_PULSE_END) {
            if (output !== 0) RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_OUTPUT]: 0 });
        } else if (event.name === PulseTimer.TICK_PULSE) {
            const input = RedstoneComponentUtils.getInputPower(block, facing);
            if (input !== undefined && input > 0) {
                PulseTimer.pulse(block, input);
            } else {
                // Input unreadable or already off (onTick handles switching off): keep the clock going.
                RedstoneComponentUtils.schedule(block, PulseTimer.TICK_PULSE, RedstoneComponentUtils.getTiming(PulseTimer.TIMING, block.dimension, block.location));
            }
        }
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void PulseTimer.openSettings(event.player, event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        // "elapsed" is only cleaned up for worlds from before the scheduled-tick version.
        RedstoneComponentUtils.clearData(PulseTimer.COMPONENT_ID, event.dimension, event.block.location, ["interval", "elapsed"]);
    }

    /** Starts a pulse at `strength` (optionally also marking the block powered) and schedules its end and the next pulse. */
    private static pulse(block: Block, strength: number, startPowered = false): void {
        const changes: Record<string, boolean | number> = { [RedstoneComponentUtils.STATE_OUTPUT]: strength };
        if (startPowered) changes[RedstoneComponentUtils.STATE_POWERED] = true;
        RedstoneComponentUtils.setStates(block, changes);
        RedstoneComponentUtils.unschedule(block, PulseTimer.TICK_PULSE, PulseTimer.TICK_PULSE_END);
        RedstoneComponentUtils.schedule(block, PulseTimer.TICK_PULSE_END, PulseTimer.PULSE_LENGTH);
        RedstoneComponentUtils.schedule(block, PulseTimer.TICK_PULSE, RedstoneComponentUtils.getTiming(PulseTimer.TIMING, block.dimension, block.location));
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        const previous = RedstoneComponentUtils.getTiming(PulseTimer.TIMING, dimension, location);
        const saved = await RedstoneComponentUtils.openTimingForm(PulseTimer.TIMING, player, dimension, location);
        if (saved === undefined) return;

        // Keep the running countdown: the next pulse comes `saved` ticks after the last one,
        // or on the next tick if that moment has already passed.
        const block = dimension.getBlock(location);
        if (!block) return;
        const remaining = RedstoneComponentUtils.getRemaining(block, PulseTimer.TICK_PULSE);
        if (remaining === undefined) return;

        const elapsed = previous - remaining;
        RedstoneComponentUtils.unschedule(block, PulseTimer.TICK_PULSE);
        RedstoneComponentUtils.schedule(block, PulseTimer.TICK_PULSE, Math.max(1, saved - elapsed));
    }
}
