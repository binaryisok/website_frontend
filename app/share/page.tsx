import { routeMetadata } from "../../lib/metadata";
import { notFound } from "next/navigation";
import { Paper } from "../../components/Paper";
import { quiz } from "../../lib/pyq";
export const metadata = routeMetadata("/share");
export default async function Share({
  searchParams,
}: {
  searchParams: Promise<{ math2024q2?: string | string[] }>;
}) {
  const { math2024q2 } = await searchParams;
  const answer = quiz.choices.findIndex((_, i) => String(i) === math2024q2);
  if (answer < 0) notFound();
  return (
    <main>
      <h1>Shared practice result</h1>
      <Paper answer={answer} />
    </main>
  );
}
