import { notFound } from "next/navigation";
import { subjectFor } from "../../../lib/questions";
import Practice from "../../../components/Practice";
import { practiceMetadata } from "../../../lib/metadata";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  return practiceMetadata((await params).subject);
}
export default async function Page({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject } = await params;
  if (!subjectFor(subject)) notFound();
  return <Practice key={subject} subject={subject} />;
}
