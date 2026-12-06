/** How often the gift day stream sends a `ping` event when nothing else changes. */
export const LIVE_HEARTBEAT_MS = 5_000;
/**
 * Silence after which the client opens a new stream. A connection can die on the way (a router dropping it,
 * a phone switching networks) without either end noticing, so only missing heartbeats tell.
 */
export const LIVE_STALE_AFTER_MS = 12_000;

/** The part of EventSource that `keepLive` uses. */
export interface LiveSource {
  addEventListener(type: 'message' | 'ping', listener: (event: MessageEvent<string>) => void): void;
  close(): void;
}

/** A stream that reopens itself: call `check` regularly, and `reconnect` when the page comes back to the front. */
export const keepLive = (open: () => LiveSource, onData: (data: string) => void, { now = Date.now } = {}) => {
  let source: LiveSource;
  let lastSeen = 0;
  const connect = () => {
    const current = open();
    source = current;
    lastSeen = now();
    const alive = () => source === current;
    current.addEventListener('message', (event) => {
      if (!alive()) return;
      lastSeen = now();
      onData(event.data);
    });
    current.addEventListener('ping', () => {
      if (alive()) lastSeen = now();
    });
  };
  const reconnect = () => {
    source.close();
    connect();
  };
  connect();
  return {
    check: () => {
      if (now() - lastSeen > LIVE_STALE_AFTER_MS) reconnect();
    },
    reconnect,
    close: () => source.close(),
  };
};
