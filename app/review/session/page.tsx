import { routeMetadata } from "../../../lib/metadata";
import Flashcards from "../../../components/Flashcards";
export const metadata = routeMetadata("/review/session");
export default function Page() {
  return <Flashcards />;
}
