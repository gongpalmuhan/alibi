import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { afterEach, describe, expect, it } from "vitest";

import { createApp } from "../app";
import { RoomEventBus } from "../lib/roomEvents";

const KNOWN_ROOM = "ABC123";
const OTHER_ROOM = "XYZ789";

type Harness = {
  bus: RoomEventBus;
  baseUrl: string;
  server: Server;
};

const servers: Server[] = [];

const startServer = async (maxSubscribersPerRoom?: number): Promise<Harness> => {
  const bus = new RoomEventBus();
  const app = createApp({
    checkReadiness: async () => undefined,
    roomEventStream: {
      bus,
      roomExists: async (code) => code === KNOWN_ROOM || code === OTHER_ROOM,
      maxSubscribersPerRoom,
    },
  });
  const server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  servers.push(server);
  const { port } = server.address() as AddressInfo;
  return { bus, server, baseUrl: `http://127.0.0.1:${port}` };
};

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.closeAllConnections();
          server.close(() => resolve());
        }),
    ),
  );
});

/** Reads decoded stream text until `predicate` matches or the stream ends. */
const readUntil = async (
  reader: ReadableStreamDefaultReader<Uint8Array>,
  predicate: (text: string) => boolean,
): Promise<{ text: string; done: boolean }> => {
  const decoder = new TextDecoder();
  let text = "";
  while (!predicate(text)) {
    const chunk = await reader.read();
    if (chunk.done) return { text, done: true };
    text += decoder.decode(chunk.value, { stream: true });
  }
  return { text, done: false };
};

const waitFor = async (condition: () => boolean): Promise<void> => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("Condition was not met in time.");
};

const openStream = async (baseUrl: string, code: string) => {
  const controller = new AbortController();
  const response = await fetch(`${baseUrl}/api/rooms/${code}/events`, {
    signal: controller.signal,
  });
  return { controller, response };
};

describe("room event stream", () => {
  it("signals only subscribers of the room that changed", async () => {
    const { bus, baseUrl } = await startServer();
    const { controller, response } = await openStream(baseUrl, KNOWN_ROOM);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body!.getReader();
    await readUntil(reader, (text) => text.includes("retry:"));
    await waitFor(() => bus.subscriberCount(KNOWN_ROOM) === 1);

    bus.publish(OTHER_ROOM);
    bus.publish(KNOWN_ROOM);
    const { text } = await readUntil(reader, (value) => value.includes("\n\n"));

    expect(text).toBe(`event: room\ndata: {"code":"${KNOWN_ROOM}"}\n\n`);
    controller.abort();
  });

  it("carries no snapshot data in the change signal", async () => {
    const { bus, baseUrl } = await startServer();
    const { controller, response } = await openStream(baseUrl, KNOWN_ROOM);
    const reader = response.body!.getReader();
    await readUntil(reader, (text) => text.includes("retry:"));
    await waitFor(() => bus.subscriberCount(KNOWN_ROOM) === 1);

    bus.publish(KNOWN_ROOM);
    const { text } = await readUntil(reader, (value) => value.includes("\n\n"));
    const data = JSON.parse(text.split("data: ")[1]!.trim()) as Record<string, unknown>;

    expect(Object.keys(data)).toEqual(["code"]);
    controller.abort();
  });

  it("removes the subscription when the client disconnects", async () => {
    const { bus, baseUrl } = await startServer();
    const { controller, response } = await openStream(baseUrl, KNOWN_ROOM);
    await readUntil(response.body!.getReader(), (text) => text.includes("retry:"));
    await waitFor(() => bus.subscriberCount(KNOWN_ROOM) === 1);

    controller.abort();

    await waitFor(() => bus.subscriberCount(KNOWN_ROOM) === 0);
  });

  it("rejects unknown rooms and malformed codes before opening a stream", async () => {
    const { bus, baseUrl } = await startServer();

    const missing = await fetch(`${baseUrl}/api/rooms/NOPE00/events`);
    const malformed = await fetch(`${baseUrl}/api/rooms/abc/events`);

    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({
      error: { code: "NOT_FOUND", message: "Room not found." },
    });
    expect(malformed.status).toBe(400);
    expect(bus.subscriberCount("NOPE00")).toBe(0);
  });

  it("limits the number of open streams per room", async () => {
    const { bus, baseUrl } = await startServer(1);
    const first = await openStream(baseUrl, KNOWN_ROOM);
    await readUntil(first.response.body!.getReader(), (text) => text.includes("retry:"));
    await waitFor(() => bus.subscriberCount(KNOWN_ROOM) === 1);

    const second = await fetch(`${baseUrl}/api/rooms/${KNOWN_ROOM}/events`);

    expect(second.status).toBe(429);
    first.controller.abort();
  });

  it("ends open streams on shutdown so the server can close", async () => {
    const { bus, baseUrl } = await startServer();
    const { response } = await openStream(baseUrl, KNOWN_ROOM);
    const reader = response.body!.getReader();
    await readUntil(reader, (text) => text.includes("retry:"));
    await waitFor(() => bus.subscriberCount(KNOWN_ROOM) === 1);

    bus.closeAll();

    const { done } = await readUntil(reader, () => false);
    expect(done).toBe(true);
    expect(bus.subscriberCount(KNOWN_ROOM)).toBe(0);
  });
});
