import { connection } from "next/server";
import "@fontsource-variable/inter";
import "../styles/tokens.css";
import "katex/dist/katex.min.css";
import "./globals.css";
import { rootMetadata } from "../lib/metadata";
import { ServiceWorker } from "../components/ServiceWorker";
export function generateMetadata() {
  return rootMetadata();
}
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return (
    <html lang="en">
      <body className="mx-auto max-w-4xl p-4 sm:p-6">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
