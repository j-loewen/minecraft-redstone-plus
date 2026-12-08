import {
    Block,
    BlockComponentBlockBreakEvent,
    BlockComponentPlayerInteractEvent,
    BlockComponentRedstoneUpdateEvent,
    BlockComponentTickEvent,
    Dimension,
    Player,
    TickingAreaOptions,
    Vector3,
    system,
    world
} from "@minecraft/server";
import { CustomForm, ObservableUIRawMessage } from "@minecraft/server-ui";
import { FormUtils } from "../utils/formUtils";
import { PlayerUtils } from "../utils/playerUtils";
import { RedstoneComponentUtils } from "../utils/redstoneComponentUtils";
import { TextUtils } from "../utils/textUtils";

/**
 * Chunk Loader: a full block with a redstone consumer. While it receives a redstone signal on any side
 * it keeps a square of chunks (odd diameter, centred on its own chunk) loaded via a pack ticking area.
 *
 * Per-block data: world dynamic properties keyed by position (`diameter`, `wanted` = currently powered)
 * and the block state `byteforgelabs:active` (ticking area exists; drives texture and light).
 * Because an active loader keeps its own chunk loaded, it keeps ticking and notices when the signal stops.
 */
export class ChunkLoader {
    public static readonly COMPONENT_ID = "byteforgelabs:chunk_loader";
    public static readonly BLOCK_ID = "byteforgelabs:chunk_loader";
    public static readonly STATE_ACTIVE = "byteforgelabs:active";

    public static readonly DEFAULT_DIAMETER = 1;
    public static readonly MAX_DIAMETER = 15;

    public static onRedstoneUpdate(event: BlockComponentRedstoneUpdateEvent): void {
        const dimension = event.dimension;
        const location = event.block.location;
        RedstoneComponentUtils.setNumber(ChunkLoader.getKey(dimension, location, "wanted"), event.powerLevel > 0 ? 1 : undefined);
        system.run(() => ChunkLoader.sync(dimension, location));
    }

    /** Slow heartbeat: retries when capacity frees up and repairs a missing ticking area. */
    public static onTick(event: BlockComponentTickEvent): void {
        ChunkLoader.sync(event.dimension, event.block.location);
    }

    public static onBreak(event: BlockComponentBlockBreakEvent): void {
        ChunkLoader.removeArea(event.dimension, event.block.location);
        RedstoneComponentUtils.clearData(ChunkLoader.COMPONENT_ID, event.dimension, event.block.location, ["diameter", "wanted"]);
    }

    public static onPlayerInteract(event: BlockComponentPlayerInteractEvent): void {
        if (!event.player) return;
        void ChunkLoader.openSettings(event.player, event.dimension, event.block.location);
    }

    /** How often `cleanup` runs, in game ticks (5 s). */
    public static readonly CLEANUP_INTERVAL = 100;

    /**
     * Call once after the world loaded: recreates the ticking areas of all powered loaders,
     * then runs a first cleanup (areas whose loader is gone are removed once they have loaded).
     */
    public static restoreAll(): void {
        const manager = world.tickingAreaManager;

        for (const id of world.getDynamicPropertyIds()) {
            const parsed = ChunkLoader.parseWantedKey(id);
            if (!parsed) continue;

            if (!manager.hasTickingArea(ChunkLoader.getAreaId(parsed.dimension, parsed.location))) {
                ChunkLoader.createArea(parsed.dimension, parsed.location);
            }
        }

        ChunkLoader.cleanup();
    }

    /**
     * Removes this pack's ticking areas that no longer belong to a powered Chunk Loader, e.g. when the block
     * was replaced by /setblock, /fill or a structure without its onBreak event firing.
     * Only touches areas created by this pack (the manager can't see others). Run it periodically.
     */
    public static cleanup(): void {
        const manager = world.tickingAreaManager;

        for (const area of manager.getAllTickingAreas()) {
            if (!area.identifier.startsWith(ChunkLoader.AREA_PREFIX)) continue;

            const location = ChunkLoader.parseAreaLocation(area.identifier);
            const dimension = area.dimension;

            // Unknown id format or loader no longer powered: the area has no owner.
            if (!location || RedstoneComponentUtils.getNumber(ChunkLoader.getKey(dimension, location, "wanted")) !== 1) {
                ChunkLoader.tryRemoveArea(area.identifier);
                continue;
            }

            // The area keeps the loader's own chunk loaded; wait until it is, so the block can be checked.
            if (!area.isFullyLoaded) continue;

            const block = ChunkLoader.getBlock(dimension, location);
            if (block && block.typeId !== ChunkLoader.BLOCK_ID) {
                ChunkLoader.tryRemoveArea(area.identifier);
                RedstoneComponentUtils.clearData(ChunkLoader.COMPONENT_ID, dimension, location, ["diameter", "wanted"]);
            }
        }
    }

    private static readonly AREA_PREFIX = "byteforgelabs:chunk_loader_";

    private static tryRemoveArea(areaId: string): void {
        try {
            world.tickingAreaManager.removeTickingArea(areaId);
        } catch (error) {
            console.warn(`[Chunk Loader] could not remove ticking area ${areaId}: ${String(error)}`);
        }
    }

    /** Reads the loader position back from an area id (`..._<dim>_<x>_<y>_<z>`, negative numbers as "n123"). */
    private static parseAreaLocation(areaId: string): Vector3 | undefined {
        const parts = areaId.slice(ChunkLoader.AREA_PREFIX.length).split("_");
        if (parts.length < 4) return undefined;

        const [x, y, z] = parts.slice(-3).map((p) => (p.startsWith("n") ? -Number(p.slice(1)) : Number(p)));
        if (![x, y, z].every(Number.isFinite)) return undefined;

        return { x, y, z };
    }

    /** Makes the ticking area and the `active` state match whether the loader is powered. */
    private static sync(dimension: Dimension, location: Vector3): void {
        const block = ChunkLoader.getBlock(dimension, location);
        if (!block || block.typeId !== ChunkLoader.BLOCK_ID) return;

        const manager = world.tickingAreaManager;
        const areaId = ChunkLoader.getAreaId(dimension, location);
        const wanted = RedstoneComponentUtils.getNumber(ChunkLoader.getKey(dimension, location, "wanted")) === 1;

        let active = false;
        if (wanted) {
            active = manager.hasTickingArea(areaId) || ChunkLoader.createArea(dimension, location) !== undefined;
        } else {
            ChunkLoader.removeArea(dimension, location);
        }

        ChunkLoader.setActiveState(block, active);
    }

    /** Starts creating the ticking area; returns undefined if there is no capacity or it failed. */
    private static createArea(dimension: Dimension, location: Vector3): Promise<void> | undefined {
        const manager = world.tickingAreaManager;
        const options = ChunkLoader.getAreaOptions(dimension, location, ChunkLoader.getDiameter(dimension, location));
        if (!manager.hasCapacity(options)) return undefined;

        try {
            return manager.createTickingArea(ChunkLoader.getAreaId(dimension, location), options).catch((error: unknown) => {
                console.warn(`[Chunk Loader] ticking area could not be loaded: ${String(error)}`);
            });
        } catch (error) {
            console.warn(`[Chunk Loader] ticking area could not be created: ${String(error)}`);
            return undefined;
        }
    }

    private static removeArea(dimension: Dimension, location: Vector3): void {
        const manager = world.tickingAreaManager;
        const areaId = ChunkLoader.getAreaId(dimension, location);
        if (manager.hasTickingArea(areaId)) manager.removeTickingArea(areaId);
    }

    private static setActiveState(block: Block, active: boolean): void {
        if (block.permutation.getAllStates()[ChunkLoader.STATE_ACTIVE] !== active) {
            RedstoneComponentUtils.setStates(block, { [ChunkLoader.STATE_ACTIVE]: active });
        }
    }

    private static async openSettings(player: Player, dimension: Dimension, location: Vector3): Promise<void> {
        const manager = world.tickingAreaManager;
        const current = ChunkLoader.getDiameter(dimension, location);

        // Odd diameters only (centred on the loader's chunk) that fit the pack's chunk budget on their own.
        const maxBySize = Math.floor(Math.sqrt(manager.maxChunkCount));
        let maxDiameter = Math.max(1, Math.min(ChunkLoader.MAX_DIAMETER, maxBySize));
        if (maxDiameter % 2 === 0) maxDiameter -= 1;
        const clampDiameter = (d: number) => {
            const odd = Math.max(1, Math.min(maxDiameter, Math.round(d)));
            return odd % 2 === 1 ? odd : odd - 1;
        };

        const block = ChunkLoader.getBlock(dimension, location);
        const active = block?.permutation.getAllStates()[ChunkLoader.STATE_ACTIVE] === true;
        const wanted = RedstoneComponentUtils.getNumber(ChunkLoader.getKey(dimension, location, "wanted")) === 1;
        const statusKey = active ? "status_active" : wanted ? "status_capacity" : "status_off";

        // Slider over the diameter itself (1, 3, 5, ...), with a live "Area: d × d chunks (n)" label above it.
        const selected = FormUtils.writableNumber(clampDiameter(current));
        const areaText = () => {
            const d = clampDiameter(selected.getData());
            return TextUtils.translate("byteforgelabs.chunk_loader.area", [String(d), String(d), String(d * d)]);
        };
        const area = new ObservableUIRawMessage(areaText());
        selected.subscribe(() => area.setData(areaText()));

        let confirmed = false;
        const form = new CustomForm(player, TextUtils.translate("byteforgelabs.chunk_loader.title"));
        form.label(TextUtils.translate(`byteforgelabs.chunk_loader.${statusKey}`))
            .label(TextUtils.translate("byteforgelabs.chunk_loader.usage", [String(manager.chunkCount), String(manager.maxChunkCount)]))
            .divider()
            .label(area)
            .slider(TextUtils.translate("byteforgelabs.chunk_loader.diameter"), selected, 1, maxDiameter, { step: 2 })
            .button(TextUtils.translate("byteforgelabs.timing.save"), () => {
                confirmed = true;
                FormUtils.close(form);
            })
            .closeButton();

        await FormUtils.show(form);
        if (!confirmed) return;
        if (ChunkLoader.getBlock(dimension, location)?.typeId !== ChunkLoader.BLOCK_ID) return;

        const diameter = clampDiameter(selected.getData());
        RedstoneComponentUtils.setNumber(ChunkLoader.getKey(dimension, location, "diameter"), diameter);

        // Rebuild the area with the new size (sync recreates it if the loader is powered).
        ChunkLoader.removeArea(dimension, location);
        ChunkLoader.sync(dimension, location);

        PlayerUtils.setActionBar(player, TextUtils.translate("byteforgelabs.chunk_loader.set", [String(diameter), String(diameter)]));
    }

    private static getDiameter(dimension: Dimension, location: Vector3): number {
        const value = RedstoneComponentUtils.getNumber(ChunkLoader.getKey(dimension, location, "diameter"));
        if (value === undefined) return ChunkLoader.DEFAULT_DIAMETER;

        const odd = Math.max(1, Math.min(ChunkLoader.MAX_DIAMETER, Math.round(value)));

        return odd % 2 === 1 ? odd : odd - 1;
    }

    private static getAreaOptions(dimension: Dimension, location: Vector3, diameter: number): TickingAreaOptions {
        const radius = (diameter - 1) / 2;
        const chunkX = Math.floor(location.x / 16);
        const chunkZ = Math.floor(location.z / 16);

        return {
            dimension,
            from: { x: (chunkX - radius) * 16, y: location.y, z: (chunkZ - radius) * 16 },
            to: { x: (chunkX + radius) * 16 + 15, y: location.y, z: (chunkZ + radius) * 16 + 15 }
        };
    }

    /** Ticking area id: namespaced, only letters, digits and underscores (negative coordinates use "n"). */
    private static getAreaId(dimension: Dimension, location: Vector3): string {
        const dim = dimension.id.split(":").pop() ?? dimension.id;
        const coord = (n: number) => (n < 0 ? `n${-n}` : `${n}`);

        return `${ChunkLoader.AREA_PREFIX}${dim}_${coord(location.x)}_${coord(location.y)}_${coord(location.z)}`;
    }

    private static getKey(dimension: Dimension, location: Vector3, field: "diameter" | "wanted"): string {
        return RedstoneComponentUtils.getKey(ChunkLoader.COMPONENT_ID, dimension, location, field);
    }

    /** Parses `<componentId>/<dimensionId>/<x>,<y>,<z>/wanted` back into dimension and location. */
    private static parseWantedKey(key: string): { dimension: Dimension; location: Vector3 } | undefined {
        const parts = key.split("/");
        if (parts.length !== 4 || parts[0] !== ChunkLoader.COMPONENT_ID || parts[3] !== "wanted") return undefined;

        const [x, y, z] = parts[2].split(",").map(Number);
        if (![x, y, z].every(Number.isFinite)) return undefined;

        try {
            return { dimension: world.getDimension(parts[1]), location: { x, y, z } };
        } catch {
            return undefined;
        }
    }

    private static getBlock(dimension: Dimension, location: Vector3): Block | undefined {
        try {
            return dimension.getBlock(location);
        } catch {
            return undefined;
        }
    }
}
