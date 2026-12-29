import { loadingText, routes, type Route } from "../lib/routes";

function Bar({ className }: { className: string }) {
  return <div className={"skeleton " + className} />;
}

function Body({ shape }: { shape: (typeof routes)[Route]["shape"] }) {
  if (shape === "chat")
    return (
      <>
        <Bar className="ml-auto h-11 w-2/3" />
        <Bar className="h-32 w-full" />
        <Bar className="ml-auto h-11 w-1/2" />
        <Bar className="mt-8 h-14 w-full rounded-full" />
      </>
    );
  if (shape === "form")
    return (
      <>
        <Bar className="h-4 w-24" />
        <Bar className="h-12 w-full" />
        <Bar className="h-4 w-32" />
        <Bar className="h-12 w-full" />
        <Bar className="h-11 w-36" />
      </>
    );
  if (shape === "reader")
    return (
      <>
        {["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"].map(
          (width, i) => (
            <Bar key={i} className={"h-4 " + width} />
          ),
        )}
        <Bar className="h-28 w-full" />
      </>
    );
  return (
    <>
      <Bar className="h-28 w-full" />
      <Bar className="h-20 w-full" />
      <Bar className="h-20 w-full" />
      <Bar className="h-20 w-full" />
    </>
  );
}

export function RouteSkeleton({ route }: { route: Route }) {
  const { shape } = routes[route];
  return (
    <main
      className="route-skeleton mx-auto max-w-xl space-y-4"
      aria-busy="true"
      data-shape={shape}
    >
      <p role="status" className="sr-only">
        {loadingText(route)}
      </p>
      <div aria-hidden className="space-y-4">
        <Bar className="h-9 w-1/2" />
        <Body shape={shape} />
      </div>
    </main>
  );
}
