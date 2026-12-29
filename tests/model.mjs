// Disposable upstream for the pinned gateway's internal v2 protocol.
import { WebSocketServer } from "ws";
import { createServer } from "node:http";
import { chromium } from "@playwright/test";
const jobs = new Map();
const http = createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/internal/v1/usage") {
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          requests: 0,
          tokens: 0,
          request_limit: 30,
          token_limit: 50000,
          resets_at: Math.floor(Date.now() / 1000) + 60,
        }),
      );
      return;
    }
    if (req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { script, html } = JSON.parse(body);
      const id = crypto.randomUUID();
      jobs.set(id, html);
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          id,
          kind: html ? "render" : "grading",
          status: "succeeded",
          result:
            script === "Force = 6"
              ? "Include units: 6 N."
              : "Review your answer.",
        }),
      );
      return;
    }
    const html = jobs.get(req.url.split("/").pop());
    if (!html) {
      res.writeHead(404).end();
      return;
    }
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
    });
    try {
      const page = await browser.newPage({ javaScriptEnabled: false });
      await page.route("**/*", (route) => route.abort());
      await page.setContent(html);
      res.setHeader("Content-Type", "application/pdf");
      res.end(await page.pdf());
    } finally {
      await browser.close();
    }
  } catch {
    res.writeHead(500).end();
  }
});
http.listen(3198, "127.0.0.1");
const server = new WebSocketServer({
  server: http,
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
    if (frame.text === "markup test") {
      send(
        "delta",
        String.raw`<img src=x onerror=alert(1)> $\href{javascript:alert(1)}{link}$ $\includegraphics{x}$ $x^2$`,
      );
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
