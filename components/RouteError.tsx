"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { failure, segmentOf, type Route } from "../lib/routes";

export function RouteError({
  route,
  error,
  retry,
}: {
  route: Route;
  error: unknown;
  retry: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const pathname = usePathname();
  const shown = failure(
    route || segmentOf(pathname),
    error,
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  useEffect(() => {
    heading.current?.focus();
    // The digest matches the server log; the message is not shown to the user.
    console.error(error);
  }, [error]);
  return (
    <main className="route-error mx-auto max-w-xl space-y-4">
      <h1 ref={heading} tabIndex={-1}>
        {shown.title}
      </h1>
      <p className="text-body text-text">{shown.message}</p>
      {shown.reference && (
        <p className="text-label-sm text-text-2">
          Reference: <code>{shown.reference}</code>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {shown.action === "retry" ? (
          <button onClick={() => retry()}>Try again</button>
        ) : (
          <button onClick={() => location.reload()}>Reload page</button>
        )}
        {/* A plain link: a full load recovers from a broken client state, and
            next/link would add about 8 KiB to every error boundary chunk. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="underline" href="/">
          Go to the study desk
        </a>
      </div>
    </main>
  );
}
