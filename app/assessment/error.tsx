"use client";
import { RouteError } from "../../components/RouteError";
export default function ErrorBoundary(props: {
  error: unknown;
  retry: () => void;
}) {
  return <RouteError route="assessment" {...props} />;
}
