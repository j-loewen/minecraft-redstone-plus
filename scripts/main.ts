import {
    EntityDieAfterEvent,
    ItemUseAfterEvent,
    PlayerBreakBlockAfterEvent,
    PlayerHotbarSelectedSlotChangeAfterEvent,
    PlayerInventoryItemChangeAfterEvent,
    PlayerLeaveAfterEvent,
    PlayerPlaceBlockAfterEvent,
    PlayerSpawnAfterEvent,
    BlockComponentBlockBreakEvent,
    BlockComponentNamedTickEvent,
    BlockComponentPlayerInteractEvent,
    BlockComponentRedstoneUpdateEvent,
    BlockComponentTickEvent,
    StartupEvent,
    system,
    world
} from "@minecraft/server";
import { ChunkLoader } from "./components/chunkLoader";
import { PulseDelayer } from "./components/pulseDelayer";
import { PulseExtender } from "./components/pulseExtender";
import { PulseTimer } from "./components/pulseTimer";
import { RemoteReceiver } from "./components/remoteReceiver";
import { RemoteSender } from "./components/remoteSender";
import { RemoteLinkUtils } from "./utils/remoteLinkUtils";

// Custom block components must be registered during startup, before the world loads,
// so this is the one subscription that can't live inside the worldLoad block below.
system.beforeEvents.startup.subscribe((event: StartupEvent) => {
    event.blockComponentRegistry.registerCustomComponent(PulseTimer.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => PulseTimer.onTick(e),
        onNamedTick: (e: BlockComponentNamedTickEvent) => PulseTimer.onNamedTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => PulseTimer.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => PulseTimer.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(PulseExtender.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => PulseExtender.onTick(e),
        onNamedTick: (e: BlockComponentNamedTickEvent) => PulseExtender.onNamedTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => PulseExtender.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => PulseExtender.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(PulseDelayer.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => PulseDelayer.onTick(e),
        onNamedTick: (e: BlockComponentNamedTickEvent) => PulseDelayer.onNamedTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => PulseDelayer.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => PulseDelayer.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(ChunkLoader.COMPONENT_ID, {
        onRedstoneUpdate: (e: BlockComponentRedstoneUpdateEvent) => ChunkLoader.onRedstoneUpdate(e),
        onTick: (e: BlockComponentTickEvent) => ChunkLoader.onTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => ChunkLoader.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => ChunkLoader.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(RemoteSender.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => RemoteSender.onTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => RemoteSender.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => RemoteSender.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(RemoteReceiver.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => RemoteReceiver.onTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => RemoteReceiver.onPlayerInteract(e)
    });
});

world.afterEvents.worldLoad.subscribe(() => {
    ChunkLoader.restoreAll();
    system.runInterval(() => ChunkLoader.cleanup(), ChunkLoader.CLEANUP_INTERVAL);
    system.runInterval(() => RemoteLinkUtils.cleanup(), RemoteLinkUtils.CLEANUP_INTERVAL);

    // world.afterEvents.playerBreakBlock.subscribe(async (event: PlayerBreakBlockAfterEvent) => {});
    // world.afterEvents.playerHotbarSelectedSlotChange.subscribe((event: PlayerHotbarSelectedSlotChangeAfterEvent) => {});
    // world.afterEvents.playerInventoryItemChange.subscribe((event: PlayerInventoryItemChangeAfterEvent) => {}, {
    //     ignoreQuantityChange: true
    // });
    // world.afterEvents.playerPlaceBlock.subscribe((event: PlayerPlaceBlockAfterEvent) => {});
    // world.afterEvents.playerLeave.subscribe((event: PlayerLeaveAfterEvent) => {});
    // world.afterEvents.playerSpawn.subscribe((event: PlayerSpawnAfterEvent) => {});
    // world.afterEvents.entityDie.subscribe((event: EntityDieAfterEvent) => {});
    // world.afterEvents.itemUse.subscribe(async (event: ItemUseAfterEvent) => {});
});
