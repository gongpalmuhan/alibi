import { EventEmitter } from "node:events";

export type RoomChangeListener = () => void;

const SHUTDOWN = Symbol("shutdown");

/**
 * Process-local notifications that a room's state changed. Subscribers only
 * learn *that* something changed and refetch their own redacted snapshot, so
 * no per-player data ever travels through this bus.
 *
 * This only reaches clients connected to the same API process. Running more
 * than one instance requires replacing it with a shared pub/sub channel.
 */
export class RoomEventBus {
  private readonly emitter = new EventEmitter();

  constructor() {
    // Each open stream is one listener; the per-room cap is enforced by callers.
    this.emitter.setMaxListeners(0);
  }

  publish(code: string): void {
    this.emitter.emit(code);
  }

  subscribe(code: string, listener: RoomChangeListener): () => void {
    this.emitter.on(code, listener);
    return () => {
      this.emitter.off(code, listener);
    };
  }

  subscriberCount(code: string): number {
    return this.emitter.listenerCount(code);
  }

  /** Registers a stream to be closed when the server shuts down. */
  onShutdown(listener: () => void): () => void {
    this.emitter.on(SHUTDOWN, listener);
    return () => {
      this.emitter.off(SHUTDOWN, listener);
    };
  }

  /** Ends every open stream so the HTTP server can finish closing. */
  closeAll(): void {
    this.emitter.emit(SHUTDOWN);
  }
}

export const roomEvents = new RoomEventBus();

/** Notifies subscribers of a room. Call only after the change has been committed. */
export const publishRoomChanged = (code: string): void => {
  roomEvents.publish(code);
};
