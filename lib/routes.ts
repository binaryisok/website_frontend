// Route-level loading and error states. Each top-level segment in app/ has an
// error.tsx and, unless `skeleton` is false, a loading.tsx that read their name
// and skeleton shape here. A loading boundary starts the response before the
// page renders, so pages that answer 404 for unknown input (practice, share)
// and the root, whose boundary would wrap them, have no skeleton.

export type Shape = "list" | "chat" | "form" | "reader";

export const routes = {
  "": { name: "Study desk", shape: "list", skeleton: false },
  assessment: { name: "Tests", shape: "list" },
  auth: { name: "Sign in", shape: "form" },
  dashboard: { name: "Today", shape: "list" },
  design: { name: "Design system", shape: "list" },
  evaluate: { name: "Grading", shape: "form" },
  learn: { name: "Lesson", shape: "reader" },
  library: { name: "Library", shape: "list" },
  // Served from the service worker cache; it renders nothing to wait for.
  offline: { name: "Offline page", shape: "reader", skeleton: false },
  practice: { name: "Practice", shape: "list", skeleton: false },
  pyq: { name: "PYQ practice", shape: "list" },
  retention: { name: "Retention notice", shape: "reader" },
  review: { name: "Review", shape: "list" },
  settings: { name: "Account", shape: "list" },
  share: { name: "Shared result", shape: "reader", skeleton: false },
  tutor: { name: "Tutor", shape: "chat" },
  worksheet: { name: "Worksheet", shape: "form" },
} as const satisfies Record<
  string,
  { name: string; shape: Shape; skeleton?: false }
>;

export type Route = keyof typeof routes;

// The root boundary also catches failures of pages whose own boundary could
// not load, so it names the page from the address instead.
export function segmentOf(pathname: string | null): Route {
  const first = (pathname ?? "/").split("/")[1] ?? "";
  return Object.hasOwn(routes, first) ? (first as Route) : "";
}

export function loadingText(route: Route) {
  return "Loading " + routes[route].name + "…";
}

export type Failure = {
  title: string;
  message: string;
  action: "retry" | "reload";
  reference?: string;
};

// A chunk that fails to download (offline, or assets replaced by a deploy)
// cannot be fixed by re-rendering, so the page is reloaded instead.
export function isChunkFailure(error: unknown) {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "ChunkLoadError" ||
    /Loading (CSS )?chunk|Failed to load chunk|dynamically imported module/i.test(
      error.message,
    )
  );
}

export function failure(route: Route, error: unknown, online = true): Failure {
  const title = routes[route].name + " could not load";
  const digest =
    error instanceof Error && "digest" in error ? error.digest : undefined;
  const reference =
    typeof digest === "string" && /^[\w-]{1,64}$/.test(digest)
      ? digest
      : undefined;
  if (!online)
    return {
      title,
      message:
        "You appear to be offline. Check your connection, then reload the page.",
      action: "reload",
      reference,
    };
  if (isChunkFailure(error))
    return {
      title,
      message:
        "Part of this page did not download. Check your connection, then reload the page.",
      action: "reload",
      reference,
    };
  return {
    title,
    message:
      "Something went wrong while showing this page. Try again, or go back to the study desk.",
    action: "retry",
    reference,
  };
}
