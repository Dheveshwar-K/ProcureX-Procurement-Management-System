/* Lightweight real-time event bus and notification poller (replaces uninstalled socket.io-client) */
const listeners = new Map();

export const appBus = {
  on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(fn);
    return () => listeners.get(event)?.delete(fn);
  },
  emit(event, payload) {
    listeners.get(event)?.forEach((fn) => fn(payload));
  },
};

export const startNotificationPoller = (fetchFn, intervalMs = 30000) => {
  const id = setInterval(() => {
    fetchFn().catch(() => {});
  }, intervalMs);
  return () => clearInterval(id);
};

export default appBus;
