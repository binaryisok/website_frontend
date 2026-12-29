// Generated from contracts. Do not edit.
export type paths = Record<string, never>;
export type webhooks = Record<string, never>;
export interface components {
  schemas: {
    Client:
      | {
          /** @constant */
          type: "auth";
          access_token: string;
          conversation_id: string;
          last_event_id?: number;
        }
      | {
          /** @constant */
          type: "text";
          text: string;
          client_message_id: string;
        }
      | {
          /** @constant */
          type: "voice";
          audio: string;
          client_message_id: string;
        };
    Server:
      | {
          /** @constant */
          type: "ready";
          conversation_id: string;
        }
      | {
          client_message_id: string;
          event_id: number;
          type: "delta" | "transcript" | "audio";
          data: string;
        }
      | {
          client_message_id: string;
          event_id: number;
          /** @constant */
          type: "done";
        }
      | {
          /** @constant */
          type: "drain";
        }
      | {
          client_message_id: string;
          event_id: number;
          /** @constant */
          type: "failed";
        }
      | {
          /** @constant */
          type: "error";
          code:
            | "BAD_REQUEST"
            | "UNAUTHORIZED"
            | "QUOTA"
            | "BUSY"
            | "CONFLICT"
            | "INTERNAL_ERROR";
          message: string;
          details: Record<string, never>;
          request_id: string;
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
