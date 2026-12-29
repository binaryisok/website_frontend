// Generated from contracts. Do not edit.
export interface paths {
  "/v1/account/export": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: {
      parameters: {
        query?: never;
        header?: never;
        path?: never;
        cookie?: never;
      };
      requestBody?: never;
      responses: {
        /** @description Private account.json download. Excludes authentication secrets and internal worker state. */
        200: {
          headers: {
            "Content-Disposition"?: 'attachment; filename="account.json"';
            "Cache-Control"?: "no-store";
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              account: {
                /** Format: uuid */
                id: string;
                email: string;
                email_verified_at: string | null;
                pending_email: string | null;
                role: string;
                plan: string;
                pending_deletion: boolean;
                deletion_requested_at: string | null;
                age_attested_at: string | null;
                client_surface: string | null;
              };
              sessions: {
                /** Format: uuid */
                id: string;
                /** Format: date-time */
                expires_at: string;
              }[];
              jobs: {
                /** Format: uuid */
                id: string;
                idempotency_key: string;
                request: Record<string, never>;
                status: string;
                result: Record<string, never> | null;
                /** Format: date-time */
                created_at: string;
              }[];
              /** @description PDF jobs keyed by jobs[].id. Completed files are in the corresponding job result.pdf_base64. */
              render_references: {
                /** Format: uuid */
                job_id: string;
                status: string;
                /** Format: date-time */
                created_at: string;
              }[];
              conversations: {
                /** Format: uuid */
                id: string;
                last_event_id: number;
                protocol: number;
                voice_mode: boolean;
                /** Format: date-time */
                created_at: string;
                /** Format: date-time */
                updated_at: string;
                title: string;
                mode: string;
              }[];
              turns: {
                /** Format: uuid */
                conversation_id: string;
                client_message_id: string;
                /** Format: date-time */
                started_at: string;
                event_id: number | null;
                response: Record<string, never> | null;
                user_message: Record<string, never> | null;
              }[];
              /** @description Tutor frames including transcripts and output audio, in event order per conversation. */
              events: {
                /** Format: uuid */
                conversation_id: string;
                event_id: number;
                response: Record<string, never>;
                /** Format: date-time */
                created_at: string;
              }[];
              usage: {
                /** Format: date-time */
                day: string;
                turns: number;
              }[];
              /** @description Product events, oldest first. */
              analytics: {
                /** Format: uuid */
                id: string;
                name: string;
                /** Format: uuid */
                subject_id: string;
                outcome: string | null;
                /** Format: date-time */
                created_at: string;
              }[];
            };
          };
        };
        /** @description Default Response */
        "4XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
        /** @description Default Response */
        "5XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
      };
    };
    put?: never;
    post: {
      parameters: {
        query?: never;
        header?: never;
        path?: never;
        cookie?: never;
      };
      requestBody: {
        content: {
          "application/json": {
            /** Format: email */
            email: string;
            password: string;
          };
        };
      };
      responses: {
        /** @description Private account.json download. Excludes authentication secrets and internal worker state. */
        200: {
          headers: {
            "Content-Disposition"?: 'attachment; filename="account.json"';
            "Cache-Control"?: "no-store";
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              account: {
                /** Format: uuid */
                id: string;
                email: string;
                email_verified_at: string | null;
                pending_email: string | null;
                role: string;
                plan: string;
                pending_deletion: boolean;
                deletion_requested_at: string | null;
                age_attested_at: string | null;
                client_surface: string | null;
              };
              sessions: {
                /** Format: uuid */
                id: string;
                /** Format: date-time */
                expires_at: string;
              }[];
              jobs: {
                /** Format: uuid */
                id: string;
                idempotency_key: string;
                request: Record<string, never>;
                status: string;
                result: Record<string, never> | null;
                /** Format: date-time */
                created_at: string;
              }[];
              /** @description PDF jobs keyed by jobs[].id. Completed files are in the corresponding job result.pdf_base64. */
              render_references: {
                /** Format: uuid */
                job_id: string;
                status: string;
                /** Format: date-time */
                created_at: string;
              }[];
              conversations: {
                /** Format: uuid */
                id: string;
                last_event_id: number;
                protocol: number;
                voice_mode: boolean;
                /** Format: date-time */
                created_at: string;
                /** Format: date-time */
                updated_at: string;
                title: string;
                mode: string;
              }[];
              turns: {
                /** Format: uuid */
                conversation_id: string;
                client_message_id: string;
                /** Format: date-time */
                started_at: string;
                event_id: number | null;
                response: Record<string, never> | null;
                user_message: Record<string, never> | null;
              }[];
              /** @description Tutor frames including transcripts and output audio, in event order per conversation. */
              events: {
                /** Format: uuid */
                conversation_id: string;
                event_id: number;
                response: Record<string, never>;
                /** Format: date-time */
                created_at: string;
              }[];
              usage: {
                /** Format: date-time */
                day: string;
                turns: number;
              }[];
              /** @description Product events, oldest first. */
              analytics: {
                /** Format: uuid */
                id: string;
                name: string;
                /** Format: uuid */
                subject_id: string;
                outcome: string | null;
                /** Format: date-time */
                created_at: string;
              }[];
            };
          };
        };
        /** @description Default Response */
        "4XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
        /** @description Default Response */
        "5XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
      };
    };
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/account/restore": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** @description Restore with credentials before the 30-day deadline. Sign in again after restoration. */
    post: {
      parameters: {
        query?: never;
        header?: never;
        path?: never;
        cookie?: never;
      };
      requestBody: {
        content: {
          "application/json": {
            /** Format: email */
            email: string;
            password: string;
          };
        };
      };
      responses: {
        /** @description Default Response */
        204: {
          headers: {
            [name: string]: unknown;
          };
          content?: never;
        };
        /** @description Default Response */
        409: {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
        /** @description Default Response */
        "4XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
        /** @description Default Response */
        "5XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
      };
    };
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/account": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    /** @description Revoke all sessions and schedule permanent account deletion after 30 days. */
    delete: {
      parameters: {
        query?: never;
        header?: never;
        path?: never;
        cookie?: never;
      };
      requestBody?: never;
      responses: {
        /** @description Default Response */
        204: {
          headers: {
            [name: string]: unknown;
          };
          content?: never;
        };
        /** @description Default Response */
        "4XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
        /** @description Default Response */
        "5XX": {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": components["schemas"]["ApiError"];
          };
        };
      };
    };
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/usage": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Signed-in account's current minute model calls and tokens including reservations. resets_at is the next minute boundary in Unix seconds. Tutor turns reset daily at midnight UTC. Free accounts require available request and token budgets before new tutor turns and grading submissions. */
    get: operations["getAccountUsage"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
}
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
  };
  responses: never;
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
  getAccountUsage: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description Default Response */
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": {
            requests: number;
            tokens: number;
            request_limit: number;
            token_limit: number;
            resets_at: number;
            tutor_turns: number;
            tutor_turn_limit: number;
          };
        };
      };
      /** @description Default Response */
      401: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
      /** @description Default Response */
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
      /** @description Default Response */
      "4XX": {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
      /** @description Default Response */
      "5XX": {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
    };
  };
}
