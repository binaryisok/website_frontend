import { Tutor } from "../../components/Tutor";
import { tutorPrompts } from "../../lib/questions";
export default function Page() {
  return <Tutor prompts={tutorPrompts()} />;
}
