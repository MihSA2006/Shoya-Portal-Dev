import { useContext, useEffect, useRef } from 'react';
import { RealtimeContext } from '../context/realtimeContext';

export const useRealtime = () => {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    return {
      connected: false,
      mode: 'offline',
      lastEventAt: null,
      subscribe: () => () => {},
    };
  }
  return ctx;
};

/**
 * Abonne un composant/hook à un ou plusieurs événements WebSocket.
 */
export const useRealtimeEvent = (events, handler, debounceMs = 0) => {
  const { subscribe } = useRealtime();
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  const eventKey = Array.isArray(events) ? events.join('|') : String(events);

  useEffect(() => {
    const list = Array.isArray(events) ? events : [events];
    let timer = null;

    const wrapped = (payload, eventName) => {
      if (debounceMs > 0) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => handlerRef.current?.(payload, eventName), debounceMs);
      } else {
        handlerRef.current?.(payload, eventName);
      }
    };

    const unsubs = list.map((evt) => subscribe(evt, wrapped));
    return () => {
      if (timer) clearTimeout(timer);
      unsubs.forEach((unsub) => unsub());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventKey, subscribe, debounceMs]);
};

export default useRealtime;
