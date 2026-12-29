// Disposable upstream for the pinned gateway's internal v2 protocol.
import { WebSocketServer } from "ws";
const server = new WebSocketServer({
  host: "127.0.0.1",
  port: 3198,
  path: "/internal/v2/tutor",
});
server.on("connection", (socket) => {
  socket.on("message", (raw) => {
    const frame = JSON.parse(raw.toString());
    if (frame.type === "auth")
      return socket.send(JSON.stringify({ type: "ready", version: 2 }));
    let event_id = 0;
    function send(type, data) {
      socket.send(
        JSON.stringify({
          type,
          data,
          client_message_id: frame.client_message_id,
          event_id: ++event_id,
        }),
      );
    }
    if (frame.type === "voice") {
      if (!frame.audio || Buffer.from(frame.audio, "base64").length % 2)
        return socket.close();
      send("transcript", "Voice received");
      send("audio", Buffer.alloc(4800).toString("base64"));
      send("delta", "Voice answer");
      send("done");
      return;
    }
    const ball = frame.text.includes("ball is thrown");
    send("delta", ball ? "At the top, $v = 0$. " : "First step. ");
    setTimeout(() => {
      if (socket.readyState !== 1) return;
      send("delta", ball ? "Answer: 20 m." : "Second step.");
      send("done");
    }, 700);
  });
});
