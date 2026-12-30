// Generated from contracts. Do not edit.
export interface paths {
  "/v1/usage/ledger": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Signed-in account's usage ledger as a usage-ledger.csv attachment (RFC 4180, CRLF line endings, header row always present). Columns: day, tutor_turns, worksheet_jobs, evaluation_jobs, pdf_jobs, failed_jobs. One row per UTC day with at least one admitted tutor turn or created job, oldest first. tutor_turns are admitted tutor turns. Job counts are jobs created that day by kind, and failed_jobs counts those of them that have failed. Jobs leave the ledger when retention deletes them. Minute model call and token totals are not included; read them from GET /v1/usage. */
    get: operations["exportUsageLedger"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/analytics/events": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Signed-in account's product events, newest first. The server records them; clients cannot write them. tutor.turn and voice.turn are recorded once when a new text or voice turn is admitted against the daily quota, including REST recorded turns. worksheet.requested and grading.requested are recorded once when a job is created, not on Idempotency-Key replays. *.finished events carry the terminal outcome. Events hold no content, are deleted with the account and expire after the retention period. */
    get: operations["listAnalyticsEvents"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/admin/accounts": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Admin only. Accounts ordered by ID, including those pending deletion. Purged accounts are absent. Returns no content. */
    get: operations["listAdminAccounts"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/admin/accounts/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Admin only. One account without content. */
    get: operations["getAdminAccount"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/admin/jobs": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Admin only. Jobs across accounts, newest first, without request payloads or results. Jobs expire after the retention period. */
    get: operations["listAdminJobs"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/admin/usage": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Admin only. Daily UTC totals across accounts, or for one account_id, for up to 31 days. tutor_turns are admitted tutor turns. Job counts are jobs created that day by kind, and failed_jobs counts those of them that have failed. Rows of purged accounts and expired jobs are not counted. */
    get: operations["getAdminUsage"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/admin/audit": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Admin only. The append-only audit log, newest first, filtered by event, outcome, actor, target account, request ID and an occurred_at range. Entries outlive purged accounts and are not part of the account export. Reading the log writes an admin.read entry. */
    get: operations["listAdminAuditEvents"];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/jobs": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** @description Create a job or replay its current status with the same account, key and payload. */
    post: {
      parameters: {
        query?: never;
        header: {
          "idempotency-key": string;
        };
        path?: never;
        cookie?: never;
      };
      requestBody: {
        content: {
          "application/json": {
            /** @enum {string} */
            kind: "worksheet";
            topic: string;
            question_count: number;
          };
        };
      };
      responses: {
        /** @description Default Response */
        202: {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              kind: "worksheet";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
            };
          };
        };
        /** @description Default Response */
        429: {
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
  "/v1/jobs/{id}": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Request application/vnd.study.worksheet+json in Accept for the stored result. Default application/json returns status only. */
    get: {
      parameters: {
        query?: never;
        header?: never;
        path: {
          id: string;
        };
        cookie?: never;
      };
      requestBody?: never;
      responses: {
        /** @description Worksheet job status */
        200: {
          headers: {
            Vary?: "Accept";
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              kind: "worksheet";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
            };
            "application/vnd.study.worksheet+json": {
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              kind: "worksheet";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
              result?: {
                topic: string;
                questions: {
                  prompt: string;
                  answer?: string;
                }[];
              };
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
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/evaluations": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** @description Create a job or replay its current status with the same account, key and payload. */
    post: {
      parameters: {
        query?: never;
        header: {
          "idempotency-key": string;
        };
        path?: never;
        cookie?: never;
      };
      requestBody: {
        content: {
          "application/json": {
            script: string;
          };
        };
      };
      responses: {
        /** @description Default Response */
        202: {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              kind: "evaluation";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
            };
          };
        };
        /** @description Default Response */
        429: {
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
  "/v1/evaluations/{id}": {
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
        path: {
          id: string;
        };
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
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              kind: "evaluation";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
              result?: {
                feedback: string;
              };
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
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/pdfs": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    /** @description Create a job or replay its current status with the same account, key and payload. */
    post: {
      parameters: {
        query?: never;
        header: {
          "idempotency-key": string;
        };
        path?: never;
        cookie?: never;
      };
      requestBody: {
        content: {
          "application/json": {
            html: string;
          };
        };
      };
      responses: {
        /** @description Default Response */
        202: {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              kind: "pdf";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
            };
          };
        };
        /** @description Default Response */
        429: {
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
  "/v1/pdfs/{id}": {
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
        path: {
          id: string;
        };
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
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              kind: "pdf";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
              result?: {
                pdf_base64: string;
              };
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
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/health": {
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
        /** @description Default Response */
        200: {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              /** @enum {string} */
              status: "ok";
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
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/ready": {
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
        /** @description Default Response */
        200: {
          headers: {
            [name: string]: unknown;
          };
          content: {
            "application/json": {
              /** @enum {string} */
              status: "ok";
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
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  "/v1/status": {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    /** @description Public dependency health for status pages. Results are cached for a few seconds. Limited to 30 requests per minute per client; excess requests get 429 with Retry-After. */
    get: operations["getStatus"];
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
  exportUsageLedger: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      /** @description usage-ledger.csv attachment */
      200: {
        headers: {
          "Content-Disposition"?: 'attachment; filename="usage-ledger.csv"';
          "Cache-Control"?: "private, no-store";
          [name: string]: unknown;
        };
        content: {
          "text/csv": string;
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
  listAnalyticsEvents: {
    parameters: {
      query?: {
        /** @description Opaque cursor from page.next_cursor. */
        cursor?: string;
        /** @description Page size from 1 to 100. Defaults to 20. */
        limit?: string;
        name?:
          | "tutor.turn"
          | "voice.turn"
          | "worksheet.requested"
          | "worksheet.finished"
          | "grading.requested"
          | "grading.finished";
      };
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
            items: {
              /** Format: uuid */
              id: string;
              /** @enum {string} */
              name:
                | "tutor.turn"
                | "voice.turn"
                | "worksheet.requested"
                | "worksheet.finished"
                | "grading.requested"
                | "grading.finished";
              /**
               * Format: uuid
               * @description Job ID for worksheet and grading events, tutor session ID for turns. The resource may since have expired or been deleted.
               */
              subject_id: string;
              /** @description Set on *.finished events only. */
              outcome: "succeeded" | "failed" | null;
              /** Format: date-time */
              created_at: string;
            }[];
            page: {
              has_more: boolean;
              /** @description Present only when has_more is true. */
              next_cursor?: string;
            };
          };
        };
      };
      /** @description Default Response */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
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
  listAdminAccounts: {
    parameters: {
      query?: {
        /** @description Opaque cursor from page.next_cursor. */
        cursor?: string;
        /** @description Page size from 1 to 100. Defaults to 20. */
        limit?: string;
        /** @description Exact email match, case-insensitive. */
        email?: string;
        role?: "student" | "admin";
        plan?: "free" | "pro";
      };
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
            items: {
              /** Format: uuid */
              id: string;
              email: string;
              role: "student" | "admin";
              plan: "free" | "pro";
              client_surface: "web" | "android" | null;
              age_attested_at: string | null;
              deletion_requested_at: string | null;
              active_sessions: number;
            }[];
            page: {
              has_more: boolean;
              /** @description Present only when has_more is true. */
              next_cursor?: string;
            };
          };
        };
      };
      /** @description Default Response */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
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
      403: {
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
  getAdminAccount: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        id: string;
      };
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
            /** Format: uuid */
            id: string;
            email: string;
            role: "student" | "admin";
            plan: "free" | "pro";
            client_surface: "web" | "android" | null;
            age_attested_at: string | null;
            deletion_requested_at: string | null;
            active_sessions: number;
          };
        };
      };
      /** @description Default Response */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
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
      403: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
      /** @description Default Response */
      404: {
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
  listAdminJobs: {
    parameters: {
      query?: {
        /** @description Opaque cursor from page.next_cursor. */
        cursor?: string;
        /** @description Page size from 1 to 100. Defaults to 20. */
        limit?: string;
        status?: "queued" | "running" | "succeeded" | "failed";
        kind?: "worksheet" | "evaluation" | "pdf";
        account_id?: string;
      };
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
            items: {
              /** Format: uuid */
              id: string;
              /** Format: uuid */
              account_id: string;
              /** @enum {string} */
              kind: "worksheet" | "evaluation" | "pdf";
              /** @enum {string} */
              status: "queued" | "running" | "succeeded" | "failed";
              /** Format: date-time */
              created_at: string;
              /** @description Next time a worker may claim the job, or null when it has left the queue. */
              available_at: string | null;
              /** @description A worker has claimed the job at least once. */
              leased: boolean;
              /** @description Failed attempts: retryable worker failures plus expired leases. */
              failures: number;
              /** @description Why the worker gave up on a failed job, or null otherwise. */
              failure_reason:
                | (
                    | "upstream_unavailable"
                    | "upstream_failed"
                    | "invalid_output"
                    | "internal_error"
                    | "lease_expired"
                  )
                | null;
            }[];
            page: {
              has_more: boolean;
              /** @description Present only when has_more is true. */
              next_cursor?: string;
            };
          };
        };
      };
      /** @description Default Response */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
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
      403: {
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
  getAdminUsage: {
    parameters: {
      query?: {
        /** @description First UTC day. Defaults to 6 days before to. */
        from?: string;
        /** @description Last UTC day. Defaults to today. */
        to?: string;
        account_id?: string;
      };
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
            from: string;
            to: string;
            account_id: string | null;
            days: {
              day: string;
              tutor_turns: number;
              tutor_accounts: number;
              worksheet_jobs: number;
              evaluation_jobs: number;
              pdf_jobs: number;
              failed_jobs: number;
            }[];
          };
        };
      };
      /** @description Default Response */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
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
      403: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
        };
      };
      /** @description Default Response */
      404: {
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
  listAdminAuditEvents: {
    parameters: {
      query?: {
        /** @description Opaque cursor from page.next_cursor. */
        cursor?: string;
        /** @description Page size from 1 to 100. Defaults to 20. */
        limit?: string;
        event?:
          | "account.export"
          | "account.deletion_requested"
          | "account.restored"
          | "account.purged"
          | "admin.read";
        outcome?:
          | "succeeded"
          | "unchanged"
          | "failed"
          | "rejected"
          | "denied"
          | "unauthenticated";
        actor_id?: string;
        target_account_id?: string;
        request_id?: string;
        /** @description Inclusive lower bound. */
        since?: string;
        /** @description Exclusive upper bound. */
        until?: string;
      };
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
            items: {
              /** Format: uuid */
              id: string;
              /** Format: date-time */
              occurred_at: string;
              /** @enum {string} */
              event:
                | "account.export"
                | "account.deletion_requested"
                | "account.restored"
                | "account.purged"
                | "admin.read";
              /** @enum {string} */
              outcome:
                | "succeeded"
                | "unchanged"
                | "failed"
                | "rejected"
                | "denied"
                | "unauthenticated";
              /** Format: uuid */
              request_id: string;
              actor_type: "account" | "system";
              /** @description The signed-in account. Null for the system and for unauthenticated attempts. */
              actor_id: string | null;
              target_account_id: string | null;
              method: string | null;
              /** @description Route template, or "purge" for the purge worker. */
              route: string | null;
              /** @description Per-event details from contracts/audit/event.json. Never content, filter values or credentials. */
              details: {
                [key: string]: unknown;
              };
            }[];
            page: {
              has_more: boolean;
              /** @description Present only when has_more is true. */
              next_cursor?: string;
            };
          };
        };
      };
      /** @description Default Response */
      400: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          "application/json": components["schemas"]["ApiError"];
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
      403: {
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
  getStatus: {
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
            /**
             * @description down when the database is unavailable, degraded when a configured optional dependency is down, ok otherwise.
             * @enum {string}
             */
            status: "ok" | "degraded" | "down";
            /**
             * Format: date-time
             * @description When the cached checks ran.
             */
            checked_at: string;
            components: {
              /** @enum {string} */
              database: "ok" | "down";
              /**
               * @description not_configured when this deployment does not use the dependency.
               * @enum {string}
               */
              tutor: "ok" | "down" | "not_configured";
              /**
               * @description not_configured when this deployment does not use the dependency.
               * @enum {string}
               */
              renderer: "ok" | "down" | "not_configured";
            };
          };
        };
      };
      /** @description Default Response */
      429: {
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
