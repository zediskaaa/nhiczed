/**
 * Silky, cancellable requestAnimationFrame scroll controller.
 * ----------------------------------------------------------------------------
 * Uses a smooth quintic ease-in-out curve so transitions between the Hero
 * 3D Intertwined Rings and the Blueprint Concept Section feel effortless and
 * architectural across all browsers/OSes (including Windows systems where
 * native CSS `scroll-behavior: smooth` falls back to an abrupt instant jump).
 *
 * Automatically cancels if the user manually scrolls via wheel, touch, or keys.
 */

let activeRafId: number | null = null;
let activeCleanup: (() => void) | null = null;

function easeInOutQuint(t: number): number {
  return t < 0.5
    ? 16 * t * t * t * t * t
    : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

export function cancelSmoothScroll(): void {
  if (activeRafId !== null) {
    cancelAnimationFrame(activeRafId);
    activeRafId = null;
  }
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

export function smoothScrollToY(
  targetY: number,
  durationMs = 1050,
  onComplete?: () => void
): void {
  if (typeof window === "undefined") return;

  cancelSmoothScroll();

  const maxScrollY = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const clampedTargetY = Math.min(maxScrollY, Math.max(0, targetY));
  const startY = window.scrollY || window.pageYOffset || 0;
  const distance = clampedTargetY - startY;

  if (Math.abs(distance) < 2) {
    window.scrollTo(0, clampedTargetY);
    onComplete?.();
    return;
  }

  // Temporarily disable native CSS smooth scrolling so rAF frames never fight or stutter
  const htmlEl = document.documentElement;
  const prevScrollBehavior = htmlEl.style.scrollBehavior;
  htmlEl.style.scrollBehavior = "auto";

  const abortOnUserInput = () => {
    cancelSmoothScroll();
  };
  const abortOnKey = (e: KeyboardEvent) => {
    if (
      e.key === "ArrowUp" ||
      e.key === "ArrowDown" ||
      e.key === "PageUp" ||
      e.key === "PageDown" ||
      e.key === "Home" ||
      e.key === "End" ||
      e.key === " "
    ) {
      cancelSmoothScroll();
    }
  };

  window.addEventListener("wheel", abortOnUserInput, { passive: true });
  window.addEventListener("touchstart", abortOnUserInput, { passive: true });
  window.addEventListener("keydown", abortOnKey, { passive: true });

  activeCleanup = () => {
    htmlEl.style.scrollBehavior = prevScrollBehavior;
    window.removeEventListener("wheel", abortOnUserInput);
    window.removeEventListener("touchstart", abortOnUserInput);
    window.removeEventListener("keydown", abortOnKey);
  };

  const startTime = performance.now();
  const safeDuration = Math.max(250, durationMs);

  const tick = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / safeDuration);
    const eased = easeInOutQuint(progress);

    window.scrollTo(0, startY + distance * eased);

    if (progress < 1) {
      activeRafId = requestAnimationFrame(tick);
    } else {
      window.scrollTo(0, clampedTargetY);
      activeRafId = null;
      if (activeCleanup) {
        activeCleanup();
        activeCleanup = null;
      }
      onComplete?.();
    }
  };

  activeRafId = requestAnimationFrame(tick);
}

export function smoothScrollToElement(
  elementId: string,
  durationMs = 1050,
  onComplete?: () => void
): void {
  if (typeof window === "undefined") return;
  const target = document.getElementById(elementId);
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const targetY = rect.top + (window.scrollY || window.pageYOffset || 0);
  smoothScrollToY(targetY, durationMs, onComplete);
}
