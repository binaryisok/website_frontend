import { routeMetadata } from "../../lib/metadata";
import Learn from "../../components/Learn";
import { lessons } from "../../lib/lessons";
export const metadata = routeMetadata("/learn");
export default function Page() {
  return <Learn lesson={lessons["maxima-minima"]} />;
}
