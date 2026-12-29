import { routeMetadata } from "../../lib/metadata";
import { Gallery } from "../../components/Gallery";
export const metadata = routeMetadata("/design");
export default function Page() {
  return <Gallery />;
}
