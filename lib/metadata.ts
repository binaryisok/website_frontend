import type { Metadata } from "next";
import { subjectFor } from "./questions";

export const SITE_NAME = "JEE Practice";
const LOCALE = "en_IN";

type Route = { title?: string; description: string; noindex?: boolean };

/** Title, description and indexing for every static page route under app/. */
export const routes = {
  "/": {
    description:
      "Free JEE practice sets in physics, chemistry and mathematics, with worked solutions, an AI tutor and answer-script evaluation.",
  },
  "/assessment": {
    title: "Tests",
    description:
      "Mock papers and chapter tests for JEE, with recommendations from your recent attempts.",
  },
  "/auth": {
    title: "Sign in",
    description:
      "Sign in or create a JEE Practice account to use the tutor, worksheets and evaluation.",
  },
  "/dashboard": {
    title: "Today",
    description:
      "Your next practice set, questions due for review and progress across subjects.",
  },
  "/design": {
    title: "Design system",
    description:
      "Colour, type and radius tokens and the shared components of JEE Practice, in the dark and light themes.",
    noindex: true,
  },
  "/design/motion": {
    title: "Motion audit",
    description:
      "Every animation and transition in JEE Practice, checked against the reduced-motion rule.",
    noindex: true,
  },
  "/evaluate": {
    title: "Evaluate answers",
    description:
      "Submit a written answer script for per-question AI grading and an annotated PDF.",
    noindex: true,
  },
  "/learn": {
    title: "Maxima and Minima",
    description:
      "A JEE lesson on maxima and minima: the first and second derivative tests, worked examples and a concept check.",
  },
  "/library": {
    title: "Library",
    description:
      "Practice sets, missed questions and past JEE papers in one place.",
  },
  "/offline": {
    title: "Offline",
    description:
      "You are offline. Check your connection and try again; guest practice history stays in this browser.",
    noindex: true,
  },
  "/pyq": {
    title: "PYQ practice",
    description:
      "Practise a previous-year JEE Advanced question and check the worked solution.",
  },
  "/retention": {
    title: "Retention notice",
    description:
      "What JEE Practice stores, when it expires after 90 days and how account deletion works.",
  },
  "/review": {
    title: "Review",
    description:
      "Questions you missed, grouped into decks, ready for spaced review.",
  },
  "/review/session": {
    title: "Review session",
    description:
      "Flip each missed question as a flashcard and grade it Again, Hard, Good or Easy to schedule the next review.",
    noindex: true,
  },
  "/settings": {
    title: "Account",
    description:
      "Manage sign-in, export your data, sign out or delete your JEE Practice account.",
    noindex: true,
  },
  "/settings/display": {
    title: "Display",
    description:
      "Choose the theme, text size and motion for JEE Practice in this browser, with no account needed.",
    noindex: true,
  },
  "/share": {
    title: "Shared practice result",
    description: "A shared answer to a JEE Advanced 2024 practice question.",
    noindex: true,
  },
  "/tutor": {
    title: "Tutor",
    description:
      "Ask the AI tutor JEE questions by text or voice and get step-by-step answers.",
    noindex: true,
  },
  "/worksheet": {
    title: "Worksheet",
    description:
      "Generate a JEE worksheet on any topic and download it as a PDF.",
    noindex: true,
  },
} satisfies Record<string, Route>;

export type RoutePath = keyof typeof routes;

/** Joins a page title with the site name, as shown in the browser tab. */
export function fullTitle(title?: string) {
  return title ? `${title} · ${SITE_NAME}` : SITE_NAME;
}

/**
 * Public origin used for canonical and og:url links. Unset or invalid values
 * yield undefined, and the pages then omit absolute URLs instead of guessing
 * the host from request headers.
 */
export function siteUrl(value = process.env.STUDY_SITE_URL) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    if (url.username || url.password || url.search || url.hash)
      return undefined;
    return new URL(url.origin);
  } catch {
    return undefined;
  }
}

function build(path: string | undefined, route: Route): Metadata {
  const title = fullTitle(route.title);
  const absolute = path !== undefined && siteUrl() !== undefined;
  return {
    title: { absolute: title },
    description: route.description,
    ...(absolute && { alternates: { canonical: path } }),
    ...(route.noindex && { robots: { index: false, follow: false } }),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: LOCALE,
      title,
      description: route.description,
      ...(absolute && { url: path }),
    },
    twitter: {
      card: "summary",
      title,
      description: route.description,
    },
  };
}

/** Metadata and Open Graph tags for a static route. */
export function routeMetadata(path: RoutePath): Metadata {
  return build(path, routes[path]);
}

/** Metadata for /practice/[subject]; unknown subjects get the site default. */
export function practiceMetadata(subject: string): Metadata {
  const set = subjectFor(subject);
  if (!set) return { title: { absolute: SITE_NAME } };
  return build(`/practice/${subject}`, {
    title: `${set.name} practice`,
    description: `JEE ${set.name.toLowerCase()} practice on ${set.topic.toLowerCase()}, with a worked solution after every answer.`,
  });
}

/**
 * Site-wide defaults for the root layout. They carry no canonical or og:url,
 * so pages without their own entry, such as the 404 page, never point at "/".
 */
export function rootMetadata(): Metadata {
  const base = siteUrl();
  return {
    ...build(undefined, routes["/"]),
    applicationName: SITE_NAME,
    ...(base && { metadataBase: base }),
  };
}
