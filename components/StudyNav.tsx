import Link from "next/link";
const tabs = [
  ["Today", "/dashboard", "M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M9 15h2"],
  ["Learn", "/learn", "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"],
  [
    "Tutor",
    "/tutor",
    "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4",
  ],
  ["Practice", "/pyq", "M3 5h14M3 10h10M3 15h5m3 6 1-4 7-7 3 3-7 7z"],
  ["Review", "/review", "M11 3h10v15H11zM7 6l-4 2 4 13 9-1"],
];
// Screens whose content widens on tablets pass `wide` so the tabs span the
// same 768 px column from the md breakpoint.
export function StudyNav({
  active,
  wide,
}: {
  active?: string;
  wide?: boolean;
}) {
  return (
    <nav
      aria-label="Study"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-bg"
    >
      <div
        className={
          "mx-auto flex max-w-xl justify-between px-4 py-2" +
          (wide ? " md:max-w-3xl" : "")
        }
      >
        {tabs.map(([label, href, path]) => (
          <Link
            key={href}
            href={href}
            aria-current={label === active ? "page" : undefined}
            className="flex flex-col items-center gap-1 rounded-md px-2 py-1 text-label-sm text-text-2 aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
          >
            <svg
              aria-hidden
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path d={path} />
            </svg>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
