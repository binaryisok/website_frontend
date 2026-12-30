import { routeMetadata } from "../../../lib/metadata";
import { MotionAudit } from "../../../components/MotionAudit";
export const metadata = routeMetadata("/design/motion");
export default function Page() {
  return <MotionAudit />;
}
