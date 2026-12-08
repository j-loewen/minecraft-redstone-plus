import { BlockComponentBlockBreakEvent, BlockComponentPlayerInteractEvent, BlockComponentTickEvent, Dimension, Player, Vector3, world } from "@minecraft/server";
import { RedstoneComponentUtils, TimingConfig } from "../utils/redstoneComponentUtils";

/** Saved per-block delay line: own tick clock, last input seen, and pending output changes [dueTick, strength]. */
interface DelayLine {
    t: number;
    last: number;
    q: [number, number][];
}

/**
 * Pulse Delayer: a repeater-like block whose front output replays the input from the back,
 * delayed by the configured time. Strength and duration match the input, and any number of
 * pulses can be "in flight" at once.
 *
 * Every input change is queued with its due tick in a world dynamic property keyed by position.
 * The block counts its own ticks, so the delay pauses while the chunk is unloaded and survives
 * world reloads. When nothing is queued, no data is stored.
 */
export class PulseDelayer {
    public static readonly COMPONENT_ID = "byteforgelabs:pulse_delayer";

    /** Most pending signal changes kept per block (keeps the saved string well under the property size limit). */
    public static readonly MAX_QUEUE = 2000;

    public static readonly TIMING: TimingConfig = {
        componentId: PulseDelayer.COMPONENT_ID,
        langPrefix: "byteforgelabs.pulse_delayer",
        defaultTicks: 20,
        minTicks: 2
    };

    public static onTick(event: BlockComponentTickEvent): void {
        const block = event.block;
        const { facing, output } = RedstoneComponentUtils.readStates(block);

        const input = RedstoneComponentUtils.getInputPower(block, facing);
        // Back neighbour not readable (e.g. in an unloaded chunk): keep everything as it is.
        if (input === undefined) return;

        const key = RedstoneComponentUtils.getKey(PulseDelayer.COMPONENT_ID, block.dimension, block.location, "queue");
        // No saved line means a steady state: the output already equals the last input.
        const line = PulseDelayer.load(key) ?? { t: 0, last: output, q: [] };

        // Steady and unchanged: nothing to do, nothing to store.
        if (line.q.length === 0 && input === line.last) return;

        if (input !== line.last) {
            if (line.q.length < PulseDelayer.MAX_QUEUE) {
                const delay = RedstoneComponentUtils.getTiming(PulseDelayer.TIMING, block.dimension, block.location);
                line.q.push([line.t + delay, input]);
            } else {
                // Queue full: fold this change into the newest entry so the output still ends at the right strength.
                line.q[line.q.length - 1][1] = input;
            }
            line.last = input;
        }

        line.t++;

        let newOutput = output;
        while (line.q.length > 0 && line.q[0][0] <= line.t) {
            newOutput = line.q.shift()![1];
        }

        if (newOutput !== output) {
            RedstoneComponentUtils.setStates(block, { [RedstoneComponentUtils.STATE_OUTPUT]: newOutput });
        }

        if (line.q.length === 0 && newOutput === line.last) {
            world.setDynamicProperty(key, undefined);
        } else {
            world.setDynamicProperty(key, JSON.stringify(line));
        }
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void PulseDelayer.openSettings(event.player, event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        RedstoneComponentUtils.clearData(PulseDelayer.COMPONENT_ID, event.dimension, event.block.location, ["interval", "queue"]);
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        // Changes already queued keep their original due time; the new delay applies to later input changes.
        await RedstoneComponentUtils.openTimingForm(PulseDelayer.TIMING, player, dimension, location);
    }

    private static load(key: string): DelayLine | undefined {
        const raw = world.getDynamicProperty(key);
        if (typeof raw !== "string") return undefined;

        try {
            const parsed = JSON.parse(raw) as DelayLine;

            return typeof parsed.t === "number" && typeof parsed.last === "number" && Array.isArray(parsed.q) ? parsed : undefined;
        } catch {
            return undefined;
        }
    }
}
