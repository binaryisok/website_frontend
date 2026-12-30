import { routeMetadata } from "../../../lib/metadata";
import DisplaySettings from "../../../components/DisplaySettings";
export const metadata = routeMetadata("/settings/display");
export default function Page() {
  return <DisplaySettings />;
}
