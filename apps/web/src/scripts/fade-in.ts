/**
 * Shared fade-in reveal controller.
 *
 * Registers .fade-in elements with an IntersectionObserver, including nodes
 * inserted after initialization (for example blog cards rendered asynchronously).
 * Only one controller is active at a time; stopFadeIn() disconnects observers on
 * navigation so the next page-load initializes against the fresh DOM.
 */

const FADE_IN_SELECTOR = '.fade-in';
const ANIMATE_CLASS = 'animate';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const INTERSECTION_OBSERVER_OPTIONS: IntersectionObserverInit = {
  threshold: 0.1,
  rootMargin: '0px 0px -50px 0px',
};

const MUTATION_OBSERVER_OPTIONS: MutationObserverInit = {
  childList: true,
  subtree: true,
};

class FadeInSession {
  private readonly reducedMotion: boolean;
  private readonly seenElements = new WeakSet<Element>();
  private readonly intersectionObserver: IntersectionObserver | null;
  private readonly mutationObserver: MutationObserver;
  private stopped = false;

  constructor() {
    this.reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;

    this.intersectionObserver = this.reducedMotion
      ? null
      : new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            this.reveal(entry.target);
            this.intersectionObserver?.unobserve(entry.target);
          }
        }, INTERSECTION_OBSERVER_OPTIONS);

    this.mutationObserver = new MutationObserver((records) => {
      this.handleMutations(records);
    });

    this.observeTree(document.body);
    this.mutationObserver.observe(document.body, MUTATION_OBSERVER_OPTIONS);
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.intersectionObserver?.disconnect();
    this.mutationObserver.disconnect();
  }

  private observeTree(root: Element): void {
    if (this.stopped) return;
    if (root.matches(FADE_IN_SELECTOR)) {
      this.observeElement(root);
    }
    root.querySelectorAll(FADE_IN_SELECTOR).forEach((element) => {
      this.observeElement(element);
    });
  }

  private observeElement(element: Element): void {
    if (this.seenElements.has(element)) return;
    this.seenElements.add(element);

    if (this.reducedMotion || !this.intersectionObserver) {
      this.reveal(element);
      return;
    }

    this.intersectionObserver.observe(element);
  }

  private reveal(element: Element): void {
    element.classList.add(ANIMATE_CLASS);
  }

  private handleMutations(records: MutationRecord[]): void {
    if (this.stopped) return;
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          this.observeTree(node);
        }
      });
    }
  }
}

let activeSession: FadeInSession | null = null;

/** Starts the singleton fade-in session for the current DOM. Repeated calls are no-ops. */
export function startFadeIn(): void {
  if (activeSession) return;
  activeSession = new FadeInSession();
}

/** Disconnects observers and resets the singleton so a later page-load can reinitialize. */
export function stopFadeIn(): void {
  activeSession?.stop();
  activeSession = null;
}
