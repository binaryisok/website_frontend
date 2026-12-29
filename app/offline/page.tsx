import { routeMetadata } from "../../lib/metadata";
export const metadata = routeMetadata("/offline");
/**
 * Served by the service worker when a page navigation fails. It must work
 * without the network, so it uses no client components and no data.
 */
export default function Offline() {
  return (
    <main className="mx-auto max-w-xl space-y-4 py-12 text-center">
      <h1 className="text-title-lg text-text">You are offline</h1>
      <p className="text-body-sm text-text-2">
        This page needs a connection. Check your network, then try again. Your
        guest practice history is saved in this browser and will be there when
        you are back online.
      </p>
      <p>
        {/* An empty href reloads the address the student asked for. */}
        <a
          className="inline-block rounded-md bg-primary px-4 py-2 text-label text-on-primary no-underline"
          href=""
        >
          Try again
        </a>
      </p>
    </main>
  );
}
