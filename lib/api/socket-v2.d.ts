// Generated from contracts. Do not edit.
export type paths = Record<string, never>;
export type webhooks = Record<string, never>;
export interface components {
  schemas: {
    ApiError: {
      /** @enum {string} */
      code:
        | "BAD_REQUEST"
        | "UNAUTHORIZED"
        | "CONFLICT"
        | "NOT_FOUND"
        | "INTERNAL_ERROR"
        | "PAYLOAD_TOO_LARGE"
        | "UNSUPPORTED_MEDIA_TYPE";
      message: string;
      details: Record<string, never>;
      request_id: string;
    };
    TutorClientFrame:
      | {
          /** @enum {string} */
          type: "auth";
          token: string;
          /** @enum {number} */
          protocol_version: 2;
          session_id?: string;
          last_event_id?: number;
          client: {
            platform: "web" | "android" | "ios";
            app_version: string;
          };
        }
      | {
          /** @enum {string} */
          type: "ping";
          nonce: string;
        }
      | {
          /** @enum {string} */
          type: "pong";
          nonce: string;
        }
      | {
          /** @enum {string} */
          type: "text";
          client_message_id: string;
          text: string;
        }
      | {
          /** @enum {string} */
          type: "voice_mode";
          client_message_id: string;
          enabled: boolean;
          voice?: string;
          barge_in?: boolean;
        }
      | {
          /** @enum {string} */
          type: "audio_utterance";
          client_message_id: string;
          utterance_id: string;
          seq: number;
          final: boolean;
          /** @enum {string} */
          codec: "pcm16_16k";
          audio_b64: string;
        };
    TutorServerFrame:
      | {
          /** @enum {string} */
          type: "auth_ok";
          /** Format: uuid */
          connection_id: string;
          /** Format: uuid */
          session_id: string;
          /** Format: uuid */
          user_id: string;
          last_event_id: number;
          resumed: boolean;
          /** @enum {number} */
          heartbeat_interval_ms: 20000;
          voice_mode: boolean;
        }
      | {
          /** @enum {string} */
          type: "ack";
          /** Format: uuid */
          client_message_id: string;
          /** @enum {string} */
          status: "accepted" | "duplicate";
        }
      | {
          /** @enum {string} */
          type: "resume_complete";
          replayed: number;
          last_event_id: number;
        }
      | {
          /** @enum {string} */
          type: "ping";
          nonce: string;
        }
      | {
          /** @enum {string} */
          type: "pong";
          nonce: string;
        }
      | {
          /** @enum {string} */
          type: "error";
          fatal: boolean;
          /** Format: uuid */
          in_reply_to?: string;
          /** @enum {string} */
          ws_code?:
            | "auth_required"
            | "auth_timeout"
            | "unsupported_version"
            | "malformed_frame"
            | "resume_unavailable"
            | "heartbeat_timeout"
            | "session_busy"
            | "replaced";
          error: {
            /** @enum {string} */
            code:
              | "bad_request"
              | "unauthenticated"
              | "token_expired"
              | "plan_required"
              | "not_found"
              | "conflict"
              | "invalid_state"
              | "idempotency_key_reused"
              | "validation_failed"
              | "quota_exceeded"
              | "rate_limited"
              | "internal_error"
              | "upstream_unavailable";
            message: string;
            /** Format: uuid */
            request_id: string;
            details: Record<string, never>;
          };
        }
      | {
          /** @enum {string} */
          type: "voice_state";
          event_id: number;
          enabled: boolean;
          /** @enum {string} */
          state: "idle" | "listening" | "thinking" | "speaking";
        }
      | {
          /** @enum {string} */
          type: "transcript";
          event_id: number;
          /** Format: uuid */
          utterance_id: string;
          text: string;
          /** @enum {boolean} */
          final: true;
        }
      | {
          /** @enum {string} */
          type: "message_start";
          event_id: number;
          /** Format: uuid */
          message_id: string;
          /** Format: uuid */
          in_reply_to: string;
        }
      | {
          /** @enum {string} */
          type: "message_delta";
          event_id: number;
          /** Format: uuid */
          message_id: string;
          delta: string;
        }
      | {
          /** @enum {string} */
          type: "message_end";
          event_id: number;
          message: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            session_id: string;
            /** @enum {string} */
            role: "user" | "assistant";
            /** Format: uuid */
            client_message_id?: string;
            /** Format: uuid */
            in_reply_to?: string;
            parts: {
              /** @enum {string} */
              type: "text" | "audio";
              text?: string;
              transcript?: string;
            }[];
            event_id: number;
            /** Format: date-time */
            created_at: string;
            /** @enum {string} */
            status?: "complete" | "failed";
          };
        }
      | {
          /** @enum {string} */
          type: "audio_chunk";
          event_id: number;
          /** Format: uuid */
          message_id: string;
          seq: number;
          final: boolean;
          /** @enum {string} */
          codec: "pcm16_24k";
          audio_b64: string;
        };
  };
  responses: never;
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
