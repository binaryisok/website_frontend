import { routeMetadata } from "../../lib/metadata";
import { cookies } from "next/headers";
import Auth from "./Auth";
export const metadata = routeMetadata("/auth");
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const marker = (await cookies()).get("study-deletion")?.value;
  const blocked =
    marker && Date.parse(marker) <= Date.now() ? "closed" : marker;
  const register = (await searchParams).mode === "register";
  return <Auth key={blocked} blocked={blocked} register={register} />;
}
