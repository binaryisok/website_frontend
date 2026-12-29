import Ajv from "ajv";
import schema from "../../../contracts/tutor/client.json";
import { activeSession } from "../../../lib/api/active";
import { streamTurn, type RequestTurn } from "../../../lib/socket/transport";
import type { Update } from "../../../lib/socket/browser";

const validate = new Ajv().compile<RequestTurn>({
  anyOf: schema.anyOf.filter(
    (branch) => branch.properties.type.const !== "auth",
  ),
});
const validateConversation = new Ajv().compile({
  type: "object",
  required: ["id", "cursor"],
  additionalProperties: false,
  properties: {
    id: schema.anyOf[0].properties.conversation_id,
    cursor: schema.anyOf[0].properties.last_event_id,
  },
});

export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length")) > 2600000)
    return new Response(null, { status: 413 });
  const body = await request.json().catch(() => null);
  if (!validate(body?.turn) || !validateConversation(body?.conversation))
    return new Response(null, { status: 400 });
  const active = await activeSession().catch(() => undefined);
  if (active === undefined) return new Response(null, { status: 503 });
  if (!active || active.user.email !== body.email)
    return new Response(null, { status: 401 });
  const endpoint = new URL(
    "/v1/tutor",
    process.env.STUDY_SERVER_SOCKET_ORIGIN ||
      process.env.STUDY_API_URL ||
      "http://127.0.0.1:3001",
  );
  endpoint.protocol = ["https:", "wss:"].includes(endpoint.protocol)
    ? "wss:"
    : "ws:";
  let stop: () => void;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      function emit(update: Update) {
        controller.enqueue(encoder.encode(JSON.stringify(update) + "\n"));
        if (
          update.type === "error" ||
          update.type === "done" ||
          update.type === "failed"
        )
          controller.close();
      }
      stop = streamTurn(
        endpoint.href,
        active.access,
        body.conversation,
        body.turn,
        emit,
        (message) => emit({ type: "error", message }),
        undefined,
        (message) => emit({ type: "progress", message }),
      );
      if (request.signal.aborted) stop();
      else request.signal.addEventListener("abort", stop, { once: true });
    },
    cancel() {
      stop();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
