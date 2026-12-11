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
import { PulseExtender } from "./components/pulseExtender";
import { PulseTimer } from "./components/pulseTimer";
import { SignalDelayer } from "./components/signalDelayer";
import { SignalInverter } from "./components/signalInverter";
import { SignalRegulator } from "./components/signalRegulator";
import { WirelessReceiver } from "./components/wirelessReceiver";
import { WirelessTransmitter } from "./components/wirelessTransmitter";
import { WirelessLinkUtils } from "./utils/wirelessLinkUtils";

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
    event.blockComponentRegistry.registerCustomComponent(SignalDelayer.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => SignalDelayer.onTick(e),
        onNamedTick: (e: BlockComponentNamedTickEvent) => SignalDelayer.onNamedTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => SignalDelayer.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => SignalDelayer.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(SignalRegulator.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => SignalRegulator.onTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => SignalRegulator.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => SignalRegulator.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(SignalInverter.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => SignalInverter.onTick(e)
    });
    event.blockComponentRegistry.registerCustomComponent(ChunkLoader.COMPONENT_ID, {
        onRedstoneUpdate: (e: BlockComponentRedstoneUpdateEvent) => ChunkLoader.onRedstoneUpdate(e),
        onTick: (e: BlockComponentTickEvent) => ChunkLoader.onTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => ChunkLoader.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => ChunkLoader.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(WirelessTransmitter.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => WirelessTransmitter.onTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => WirelessTransmitter.onPlayerInteract(e),
        onBreak: (e: BlockComponentBlockBreakEvent) => WirelessTransmitter.onBreak(e)
    });
    event.blockComponentRegistry.registerCustomComponent(WirelessReceiver.COMPONENT_ID, {
        onTick: (e: BlockComponentTickEvent) => WirelessReceiver.onTick(e),
        onPlayerInteract: (e: BlockComponentPlayerInteractEvent) => WirelessReceiver.onPlayerInteract(e)
    });
});

world.afterEvents.worldLoad.subscribe(() => {
    ChunkLoader.restoreAll();
    system.runInterval(() => ChunkLoader.cleanup(), ChunkLoader.CLEANUP_INTERVAL);
    system.runInterval(() => WirelessLinkUtils.cleanup(), WirelessLinkUtils.CLEANUP_INTERVAL);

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
