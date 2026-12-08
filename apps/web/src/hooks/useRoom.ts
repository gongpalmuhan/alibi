import type { RoomSnapshot } from "@alibi/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { ApiRequestError, type Credentials, api, apiUrl, roomPath } from "../api/client";

// With a live event stream, polling is only a safety net for missed signals.
const POLL_INTERVAL_LIVE_MS = 20_000;
// Without one (blocked by a proxy, server restarting), poll often enough to feel live.
const POLL_INTERVAL_FALLBACK_MS = 2_500;

export const roomQueryKey = (code: string, credentials: Credentials) =>
  ["room", code, Boolean(credentials.hostToken), Boolean(credentials.playerToken)] as const;

type RoomSnapshotOptions = {
  enabled?: boolean;
  live?: boolean;
};

export const useRoomSnapshot = (
  code: string,
  credentials: Credentials,
  { enabled = true, live = false }: RoomSnapshotOptions = {},
) =>
  useQuery({
    queryKey: roomQueryKey(code, credentials),
    // Passing the signal lets cancelQueries abort a fetch that would return stale data.
    queryFn: ({ signal }) => api.getRoom(code, credentials, signal),
    enabled,
    refetchInterval: (query) =>
      query.state.data?.phase === "reveal" || query.state.error
        ? false
        : live
          ? POLL_INTERVAL_LIVE_MS
          : POLL_INTERVAL_FALLBACK_MS,
    retry: (failureCount, error) =>
      !(error instanceof ApiRequestError && error.status >= 400 && error.status < 500) &&
      failureCount < 3,
  });

/**
 * Subscribes to the room's Server-Sent Events stream and refetches the snapshot
 * whenever the server says the room changed. Returns whether the stream is open.
 */
export const useRoomEvents = (code: string, enabled: boolean): boolean => {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined") {
      return undefined;
    }

    const source = new EventSource(apiUrl(`${roomPath(code)}/events`));
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["room", code] });
    };
    let hasOpened = false;

    source.onopen = () => {
      setConnected(true);
      // After a reconnect, catch up on anything that changed while we were offline.
      if (hasOpened) {
        refresh();
      }
      hasOpened = true;
    };
    source.onerror = () => setConnected(false);
    source.addEventListener("room", refresh);

    return () => {
      source.close();
      setConnected(false);
    };
  }, [code, enabled, queryClient]);

  return connected;
};

/** Wraps a host action that returns a fresh snapshot, and writes it into the cache. */
export const useRoomAction = <TVariables>(
  code: string,
  credentials: Credentials,
  action: (variables: TVariables) => Promise<RoomSnapshot>,
) => {
  const queryClient = useQueryClient();
  const queryKey = roomQueryKey(code, credentials);
  return useMutation({
    mutationFn: action,
    // A poll or event-triggered refetch started before this action would resolve with the
    // old room state and overwrite the fresh snapshot below, so abort it first.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: async (snapshot) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, snapshot);
    },
  });
};
