import { connection } from "next/server";
import { headers } from "next/headers";
import "@fontsource-variable/inter";
import "../styles/tokens.css";
import "katex/dist/katex.min.css";
import "./globals.css";
import { rootMetadata } from "../lib/metadata";
import { ServiceWorker } from "../components/ServiceWorker";
import { AppShell } from "../components/AppShell";
import { PreferencesSync } from "../components/PreferencesSync";
import { preferenceScript } from "../lib/preferences";
export function generateMetadata() {
  return rootMetadata();
}
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  // proxy.ts puts a fresh nonce in the request's CSP for each response.
  const csp = (await headers()).get("content-security-policy") ?? "";
  const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
  return (
    // The display preference script sets data attributes on <html> before
    // React hydrates, so React must not report them as a mismatch.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: preferenceScript }}
        />
      </head>
      <body className="mx-auto max-w-4xl p-4 sm:p-6">
        <AppShell>{children}</AppShell>
        <ServiceWorker />
        <PreferencesSync />
      </body>
    </html>
  );
}
