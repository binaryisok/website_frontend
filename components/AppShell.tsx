"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  chordLabel,
  filterCommands,
  isTypingTarget,
  keyAction,
  moveActive,
  type Command,
  type Pending,
} from "../lib/shell";

/**
 * The persistent app shell. The root layout renders it once around every
 * page, so its listeners and palette survive client navigation. Ctrl+K, Cmd+K
 * or ? opens the command palette; "g" then a letter opens a page directly.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const go = (command: Command) => {
    dialog.current?.close();
    if (command.href !== pathname) router.push(command.href);
  };
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  });

  useEffect(() => {
    let pending: Pending = null;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (dialog.current?.open) return;
      const result = keyAction(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          repeat: event.repeat,
          typing: isTypingTarget(event.target as HTMLElement | null),
        },
        pending,
        event.timeStamp,
      );
      pending = result.pending;
      const action = result.action;
      if (!action || action.type === "wait") return;
      event.preventDefault();
      if (action.type === "go") goRef.current(action.command);
      else if (dialog.current && !dialog.current.open) {
        dialog.current.showModal();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {children}
      <dialog
        ref={dialog}
        aria-label="Command palette"
        className="palette m-auto mt-[15vh] w-[calc(100%-2rem)] max-w-md rounded-lg border border-border bg-surface-2 p-0 text-text"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          // A click on the backdrop lands on the dialog itself.
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        {open && <Palette onRun={go} />}
      </dialog>
    </>
  );
}

// Mounted only while the dialog is open, so each opening starts empty and
// closed pages carry no hidden copies of the page names.
function Palette({ onRun }: { onRun: (command: Command) => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const found = filterCommands(query);
  const current = found[Math.min(active, found.length - 1)];
  return (
    <div className="flex flex-col">
      <input
        autoFocus
        role="combobox"
        aria-label="Go to page"
        aria-expanded={found.length > 0}
        aria-controls="palette-list"
        aria-autocomplete="list"
        aria-activedescendant={current ? "palette-" + current.id : undefined}
        aria-describedby="palette-help"
        placeholder="Go to page…"
        autoComplete="off"
        spellCheck={false}
        className="m-0 w-full rounded-none rounded-t-lg border-0 border-b border-border bg-surface-2 p-4 text-body text-text"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (current) onRun(current);
            return;
          }
          // Home and End stay with the text caret, as in an editable combobox.
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          setActive(moveActive(active, found.length, event.key));
        }}
      />
      <ul
        id="palette-list"
        role="listbox"
        aria-label="Pages"
        className="m-0 max-h-80 list-none overflow-y-auto p-2"
      >
        {found.map((command) => (
          <li
            key={command.id}
            id={"palette-" + command.id}
            role="option"
            aria-selected={command === current}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body aria-[selected=true]:bg-primary aria-[selected=true]:text-on-primary"
            onMouseMove={() => setActive(found.indexOf(command))}
            onClick={() => onRun(command)}
          >
            {command.label}
            <kbd className="font-sans text-label-sm" aria-hidden>
              {chordLabel(command)}
            </kbd>
          </li>
        ))}
      </ul>
      {!found.length && (
        <p role="status" className="m-0 px-5 pb-4 text-body-sm text-text-2">
          No page matches “{query.trim()}”.
        </p>
      )}
      <p
        id="palette-help"
        className="m-0 border-t border-border px-4 py-3 text-body-sm text-text-2"
      >
        Up and Down to choose, Enter to open, Esc to close. Anywhere, press G
        then a letter to open a page.
      </p>
    </div>
  );
}
