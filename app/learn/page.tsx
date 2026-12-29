import Learn from "../../components/Learn";
import { lessons } from "../../lib/lessons";
export const metadata = { title: "Maxima and Minima · JEE Practice" };
export default function Page() {
  return <Learn lesson={lessons["maxima-minima"]} />;
}
