import { RoomCodeSchema } from "../../../../packages/shared/src";
import { Router } from "express";

import { ApiError } from "../lib/errors";
import { type RoomEventBus, roomEvents } from "../lib/roomEvents";
import { roomExists as defaultRoomExists } from "../services/room";

export type RoomEventStreamOptions = {
  bus?: RoomEventBus;
  roomExists?: (code: string) => Promise<boolean>;
  heartbeatMs?: number;
  maxSubscribersPerRoom?: number;
};

const DEFAULT_HEARTBEAT_MS = 25_000;
// A room seats at most six players; leave room for reconnects and extra tabs.
const DEFAULT_MAX_SUBSCRIBERS_PER_ROOM = 32;
const CLIENT_RETRY_MS = 3_000;

/**
 * `GET /:code/events` streams Server-Sent Events. Each `room` event only says
 * that the room changed; clients refetch their own snapshot, which applies the
 * usual per-player redaction. The stream needs no token because it carries no
 * room data.
 */
export const createRoomEventsRouter = ({
  bus = roomEvents,
  roomExists = defaultRoomExists,
  heartbeatMs = DEFAULT_HEARTBEAT_MS,
  maxSubscribersPerRoom = DEFAULT_MAX_SUBSCRIBERS_PER_ROOM,
}: RoomEventStreamOptions = {}): Router => {
  const router = Router();

  router.get("/:code/events", async (request, response, next) => {
    const parsedCode = RoomCodeSchema.safeParse(request.params.code);
    try {
      if (!parsedCode.success) {
        throw new ApiError(400, "INVALID_INPUT", "Request input is invalid.");
      }
      if (!(await roomExists(parsedCode.data))) {
        throw new ApiError(404, "NOT_FOUND", "Room not found.");
      }
      if (bus.subscriberCount(parsedCode.data) >= maxSubscribersPerRoom) {
        throw new ApiError(429, "TOO_MANY_SUBSCRIBERS", "Too many open streams for this room.");
      }
    } catch (error) {
      next(error);
      return;
    }

    const code = parsedCode.data;
    response.status(200);
    response.set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Ask reverse proxies such as nginx not to buffer the stream.
      "X-Accel-Buffering": "no",
    });
    response.flushHeaders();
    response.write(`retry: ${CLIENT_RETRY_MS}\n\n`);

    const unsubscribe = bus.subscribe(code, () => {
      response.write(`event: room\ndata: ${JSON.stringify({ code })}\n\n`);
    });
    const heartbeat = setInterval(() => {
      response.write(": ping\n\n");
    }, heartbeatMs);
    heartbeat.unref();

    let cleanedUp = false;
    const cleanup = (): void => {
      if (cleanedUp) return;
      cleanedUp = true;
      clearInterval(heartbeat);
      unsubscribe();
      stopOnShutdown();
    };
    const stopOnShutdown = bus.onShutdown(() => {
      cleanup();
      response.end();
    });

    response.on("close", cleanup);
  });

  return router;
};
