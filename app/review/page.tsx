import { routeMetadata } from "../../lib/metadata";
import History from "../../components/History";
export const metadata = routeMetadata("/review");
export default function Page() {
  return <History />;
}
