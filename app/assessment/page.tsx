import { routeMetadata } from "../../lib/metadata";
import Assessment from "../../components/Assessment";
export const metadata = routeMetadata("/assessment");
export default function Page() {
  return <Assessment />;
}
