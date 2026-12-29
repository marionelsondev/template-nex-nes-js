import { useSyncExternalStore } from 'react';

const subscribe = (changed: () => void) => {
  const timer = window.setInterval(changed, 10_000);
  return () => window.clearInterval(timer);
};
const read = () => {
  const now = new Date();
  return [now.getHours(), now.getMinutes()].map((part) => String(part).padStart(2, '0')).join(':');
};

/** "14:05". Null in the HTML of the server, which does not know the time of who reads it. */
export const useNow = () => useSyncExternalStore(subscribe, read, () => null);
