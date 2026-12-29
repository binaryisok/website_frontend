import { cookies } from "next/headers";
import Auth from "./Auth";
export default async function Page() {
  const marker = (await cookies()).get("study-deletion")?.value;
  const blocked =
    marker && Date.parse(marker) <= Date.now() ? "closed" : marker;
  return <Auth key={blocked} blocked={blocked} />;
}
