import { routeMetadata } from "../../lib/metadata";
import Library from "../../components/Library";
export const metadata = routeMetadata("/library");
export default function Page() {
  return <Library />;
}
