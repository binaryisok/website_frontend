import { routeMetadata } from "../../lib/metadata";
import Link from "next/link";
import { Retention } from "../../components/Retention";
export const metadata = routeMetadata("/retention");
export default function Notice() {
  return (
    <main className="mx-auto max-w-xl space-y-5 leading-relaxed">
      <Link className="underline" href="/">
        ← Study desk
      </Link>
      <h1>Retention notice</h1>
      <Retention />
      <section>
        <h2>What expires after 90 days</h2>
        <p>
          Our daily cleanup removes exam scripts, page images, text extracted
          from images, voice transcripts, synthesized speech, generated PDFs,
          uploaded documents and their search embeddings, and chat attachments.
          Each item has its own 90-day window.
        </p>
      </section>
      <section>
        <h2>Deleting your account</h2>
        <p>
          Request deletion in{" "}
          <Link className="underline" href="/settings">
            account settings
          </Link>
          . All sessions end immediately. You have 30 days to restore your
          account from sign-in. After that, we permanently delete your account
          and its data. You can download your data until permanent deletion.
        </p>
      </section>
      <p>
        Guest practice history stays in this browser. Clear it in{" "}
        <Link className="underline" href="/review">
          My review
        </Link>
        .
      </p>
    </main>
  );
}
