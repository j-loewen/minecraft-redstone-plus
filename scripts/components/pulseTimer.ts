import { BlockComponentBlockBreakEvent, BlockComponentPlayerInteractEvent, BlockComponentTickEvent, Dimension, Player, Vector3 } from "@minecraft/server";
import { RedstoneComponentUtils, TimingConfig } from "../utils/redstoneComponentUtils";

/**
 * Pulse Timer: a repeater-like block. While its back side is powered it sends a short pulse
 * (same strength as the input) out of its front side every interval, starting immediately.
 *
 * Per-block data lives in block states (`powered`, `output`) and world dynamic properties
 * keyed by position (`interval`, `elapsed`), so the timer pauses while its chunk is unloaded
 * and survives world reloads.
 */
export class PulseTimer {
    public static readonly COMPONENT_ID = "byteforgelabs:pulse_timer";

    /** Pulse length in game ticks (2 = one redstone tick). */
    public static readonly PULSE_LENGTH = 2;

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

        const elapsedKey = RedstoneComponentUtils.getKey(PulseTimer.COMPONENT_ID, block.dimension, block.location, "elapsed");

        if (input <= 0) {
            if (powered || output !== 0) {
                RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: false, [RedstoneComponentUtils.STATE_OUTPUT]: 0 });
            }
            if (powered) RedstoneComponentUtils.setNumber(elapsedKey, undefined);
            return;
        }

        const interval = RedstoneComponentUtils.getTiming(PulseTimer.TIMING, block.dimension, block.location);
        let elapsed = powered ? (RedstoneComponentUtils.getNumber(elapsedKey) ?? 0) : 0;
        if (elapsed >= interval) elapsed = 0;

        let newOutput: number;
        if (elapsed === 0) {
            newOutput = input; // pulse starts
        } else if (elapsed < PulseTimer.PULSE_LENGTH) {
            newOutput = output; // pulse continues at its starting strength
        } else {
            newOutput = 0;
        }

        if (!powered || newOutput !== output) {
            RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_POWERED]: true, [RedstoneComponentUtils.STATE_OUTPUT]: newOutput });
        }
        RedstoneComponentUtils.setNumber(elapsedKey, (elapsed + 1) % interval);
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void PulseTimer.openSettings(event.player, event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        RedstoneComponentUtils.clearData(PulseTimer.COMPONENT_ID, event.dimension, event.block.location, ["interval", "elapsed"]);
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        const saved = await RedstoneComponentUtils.openTimingForm(PulseTimer.TIMING, player, dimension, location);
        if (saved === undefined) return;

        // If the running countdown is already past the new interval, pulse on the next tick.
        const elapsedKey = RedstoneComponentUtils.getKey(PulseTimer.COMPONENT_ID, dimension, location, "elapsed");
        const elapsed = RedstoneComponentUtils.getNumber(elapsedKey);
        if (elapsed !== undefined && elapsed >= saved) {
            RedstoneComponentUtils.setNumber(elapsedKey, 0);
        }
    }
}
