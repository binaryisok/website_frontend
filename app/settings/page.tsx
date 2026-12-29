import { routeMetadata } from "../../lib/metadata";
import Account from "../../components/Account";
export const metadata = routeMetadata("/settings");
export default function Page() {
  return <Account />;
}
