import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { store } from "../store";
import { eventDerailApi } from "./eventDetailServices";

// The odds service's /ant Socket.IO namespace, e.g. https://odds.globalexch77.com/ant.
const socketUrl = import.meta.env.VITE_ODDS_SOCKET_URL;

// Streams an event's odds into the eventDetail query cache: the full payload on subscribe and on
// every tick. Returns whether the stream is live, so the page polls REST only while it is not.
export function useOddsSocket(eventId) {
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!socketUrl || !eventId) return undefined;
    const put = (data) => store.dispatch(eventDerailApi.util.upsertQueryData("eventDetail", eventId, data));
    const socket = io(socketUrl, { transports: ["websocket", "polling"] });
    // Runs on every (re)connect, so a dropped connection resubscribes and gets a fresh snapshot.
    socket.on("connect", () =>
      socket.emit("subscribe:event", eventId, (ack) => {
        if (ack?.status !== "ok" || !ack.snapshot) return;
        put(ack.snapshot);
        setLive(true);
      })
    );
    socket.on("disconnect", () => setLive(false));
    socket.on("tick", (message) => {
      if (String(message?.eventId) === eventId && message.data) put(message.data);
    });
    return () => {
      socket.disconnect();
      setLive(false);
    };
  }, [eventId]);

  return live;
}
