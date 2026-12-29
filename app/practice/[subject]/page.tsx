import { notFound } from "next/navigation";
import { subjectFor } from "../../../lib/questions";
import Practice from "../../../components/Practice";
export default async function Page({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject } = await params;
  if (!subjectFor(subject)) notFound();
  return <Practice key={subject} subject={subject} />;
}
