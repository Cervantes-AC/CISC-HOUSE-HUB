import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { EASE_QUINT } from "@/lib/motion";

/** Scroll depth (px) before the control is worth offering. */
const THRESHOLD = 720;

/**
 * Floating "return to the top" control for the long pages.
 *
 * It only mounts its button once the reader has actually scrolled, so a short
 * screen (sign-in, 404) never shows a control that would do nothing.
 */
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function onScroll() {
      const next = window.scrollY > THRESHOLD;
      setVisible((previous) => (previous === next ? previous : next));
    }

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function scrollToTop() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    // Return focus to the shell so the keyboard carries on from the top.
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="back-to-top"
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          title="Back to top"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.22, ease: EASE_QUINT }}
          className="fixed bottom-5 right-4 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-1/85 text-muted-foreground shadow-elev-2 backdrop-blur-xl transition-colors duration-200 ease-quint hover:border-primary/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring print:hidden sm:bottom-7 sm:right-6"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
