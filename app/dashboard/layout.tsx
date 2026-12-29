import { routeMetadata } from "../../lib/metadata";
export const metadata = routeMetadata("/dashboard");
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
