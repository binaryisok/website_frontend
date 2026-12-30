import { useEffect, useRef, type KeyboardEvent } from "react";
import { keyPress, stopsAnswer } from "../lib/keyboard";

// Controls that replace one another name the next element to receive focus.
export type FocusTarget = "question" | "stop-answer" | "record" | "pause-audio";

function focusable(target: FocusTarget) {
  const node = document.querySelector<HTMLElement>(
    `[data-focus="${target}"]:not(:disabled)`,
  );
  return node ?? undefined;
}

export function useTutorFocus(writing: boolean) {
  const pending = useRef<FocusTarget | null>(null);
  const audioControls = useRef<HTMLDivElement>(null);
  const stopFocused = useRef(false);
  useEffect(() => {
    if (!pending.current) return;
    const next = focusable(pending.current) ?? focusable("question");
    if (next) {
      pending.current = null;
      next.focus();
    }
  });
  useEffect(() => {
    // Send replaces Stop answer and may be disabled, which drops focus.
    if (!writing && stopFocused.current) {
      stopFocused.current = false;
      // Chromium moves focus off a disabled button only at the next frame.
      const active = document.activeElement;
      if (active === document.body || active?.matches(":disabled"))
        focusable("question")?.focus();
    }
  }, [writing]);
  function focusAfterRender(target: FocusTarget) {
    pending.current = target;
  }
  return {
    focusAfterRender,
    audioControls,
    // Move focus out of the audio controls before they unmount.
    leaveAudioControls() {
      if (audioControls.current?.contains(document.activeElement))
        focusAfterRender("question");
    },
    // Escape in the composer stops a streaming answer, like Stop answer.
    onComposerKey(event: KeyboardEvent, stop: () => void) {
      if (!stopsAnswer(keyPress(event), writing)) return;
      event.preventDefault();
      focusAfterRender("question");
      stop();
    },
    stopProps: {
      onFocus: () => (stopFocused.current = true),
      // Chromium blurs a button when it becomes disabled; keep that case.
      onBlur: (event: { currentTarget: HTMLButtonElement }) =>
        (stopFocused.current = event.currentTarget.disabled),
    },
  };
}
