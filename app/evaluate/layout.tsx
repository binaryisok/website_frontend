import { routeMetadata } from "../../lib/metadata";
export const metadata = routeMetadata("/evaluate");
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
