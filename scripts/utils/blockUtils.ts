import { Block, BlockVolume, Dimension, Direction, Vector3 } from "@minecraft/server";
import { Vector3Utils } from "@minecraft/math";

/**
 * Note: don't use `VECTOR3_NORTH` / `VECTOR3_SOUTH` from `@minecraft/math` for block directions:
 * there north is +Z, while in Minecraft north is -Z. Use the offsets below instead.
 */
export class BlockUtils {
    /** Unit offset for a `minecraft:cardinal_direction` value ("north", "south", "east", "west"). */
    public static getCardinalOffset(cardinal: string): Vector3 {
        switch (cardinal) {
            case "north":
                return { x: 0, y: 0, z: -1 };
            case "south":
                return { x: 0, y: 0, z: 1 };
            case "west":
                return { x: -1, y: 0, z: 0 };
            case "east":
                return { x: 1, y: 0, z: 0 };
            default:
                return { x: 0, y: 0, z: 0 };
        }
    }

    /** Unit offset for a block face / Direction (Minecraft axes: north = -Z, up = +Y). */
    public static getDirectionOffset(direction: Direction): Vector3 {
        switch (direction) {
            case Direction.Down:
                return { x: 0, y: -1, z: 0 };
            case Direction.North:
                return { x: 0, y: 0, z: -1 };
            case Direction.South:
                return { x: 0, y: 0, z: 1 };
            case Direction.West:
                return { x: -1, y: 0, z: 0 };
            case Direction.East:
                return { x: 1, y: 0, z: 0 };
            case Direction.Up:
            default:
                return { x: 0, y: 1, z: 0 };
        }
    }

    /**
     * Bottom centre of the block next to `location` on `face`, i.e. where a block or entity
     * placed against that face would go.
     */
    public static getPlacementLocation(location: Vector3, face: Direction): Vector3 {
        const offset = BlockUtils.getDirectionOffset(face);

        return {
            x: Math.floor(location.x) + offset.x + 0.5,
            y: Math.floor(location.y) + offset.y,
            z: Math.floor(location.z) + offset.z + 0.5
        };
    }

    /**
     * Nearest block within `maxDistance` of `origin`, optionally only of the given type ids.
     * Uses the native `Dimension.getBlocks` query (one engine call instead of one per block);
     * positions in unloaded chunks are skipped.
     */
    public static findNearestBlock(dimension: Dimension, origin: Vector3, maxDistance: number, typeIds?: string[]): Block | undefined {
        const r = Math.floor(maxDistance);
        const ox = Math.floor(origin.x);
        const oy = Math.floor(origin.y);
        const oz = Math.floor(origin.z);
        const volume = new BlockVolume({ x: ox - r, y: oy - r, z: oz - r }, { x: ox + r, y: oy + r, z: oz + r });

        try {
            const found = dimension.getBlocks(volume, { includeTypes: typeIds, closest: 1, location: origin }, true);

            for (const location of found.getBlockLocationIterator()) {
                // The query searches a cube; keep the old spherical range.
                if (Vector3Utils.distance(origin, location) > maxDistance) return undefined;

                return dimension.getBlock(location);
            }
        } catch {
            // Volume outside the world or similar: nothing found.
        }

        return undefined;
    }
}
