import { Vector3 } from "@minecraft/server";
import { Vector3Utils } from "@minecraft/math";

export class VectorUtils {
    public static isInDistance(maxDistance: number, pos1: Vector3, pos2: Vector3): boolean {
        if (!Number.isFinite(maxDistance) || maxDistance < 0) return false;

        return Vector3Utils.distance(pos1, pos2) <= maxDistance;
    }

    /** Type guard: true if `obj` is an object with numeric x, y and z. */
    public static isVector3(obj: unknown): obj is Vector3 {
        if (typeof obj !== "object" || obj === null) return false;

        const candidate = obj as Partial<Record<"x" | "y" | "z", unknown>>;

        return typeof candidate.x === "number" && typeof candidate.y === "number" && typeof candidate.z === "number";
    }
}
