"use client";
// Replaces the root layout when the layout itself fails, so it brings its own
// document and styles.
import "@fontsource-variable/inter";
import "../styles/tokens.css";
import "./globals.css";
import { RouteError } from "../components/RouteError";
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="mx-auto max-w-4xl p-4 sm:p-6">
        <title>JEE Practice</title>
        <RouteError route="" {...props} />
      </body>
    </html>
  );
}
