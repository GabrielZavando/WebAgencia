import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startFadeIn, stopFadeIn } from './fade-in';

/**
 * Unit tests for the shared fade-in reveal controller.
 *
 * jsdom does not implement IntersectionObserver, and MutationObserver
 * delivery is asynchronous, so both are replaced with controllable test
 * doubles. The fakes below are the only place where structural casts are
 * used; they exist to drive the controller deterministically.
 */

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];

  readonly observed: Element[] = [];
  disconnected = false;
  private readonly callback: IntersectionObserverCallback;

  constructor(
    callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe(target: Element): void {
    this.observed.push(target);
  }

  unobserve(target: Element): void {
    const index = this.observed.indexOf(target);
    if (index >= 0) this.observed.splice(index, 1);
  }

  disconnect(): void {
    this.disconnected = true;
  }

  emit(entries: Array<Pick<IntersectionObserverEntry, 'target' | 'isIntersecting'>>): void {
    // Test fake: partial entries are sufficient for the controller contract.
    this.callback(entries as IntersectionObserverEntry[], this as unknown as IntersectionObserver);
  }
}

class MockMutationObserver {
  static instances: MockMutationObserver[] = [];

  readonly observedTargets: Node[] = [];
  readonly options: MutationObserverInit | undefined;
  disconnected = false;
  private readonly callback: MutationObserverCallback;

  constructor(callback: MutationObserverCallback) {
    this.callback = callback;
    MockMutationObserver.instances.push(this);
  }

  observe(target: Node, options?: MutationObserverInit): void {
    this.observedTargets.push(target);
    this.options = options;
  }

  disconnect(): void {
    this.disconnected = true;
  }

  emit(records: MutationRecord[]): void {
    this.callback(records, this as unknown as MutationObserver);
  }
}

function stubIntersectionObserver(): void {
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
}

function stubMutationObserver(): void {
  vi.stubGlobal('MutationObserver', MockMutationObserver);
}

function stubMatchMedia(reducedMotion: boolean): void {
  const matchMedia = (query: string): MediaQueryList => ({
    matches: reducedMotion && query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  vi.stubGlobal('matchMedia', matchMedia);
}

/** Test fake for a child-list mutation carrying the given added element nodes. */
function insertionRecord(addedNodes: Element[]): MutationRecord {
  return {
    addedNodes: addedNodes as unknown as NodeList,
    removedNodes: [] as unknown as NodeList,
    previousSibling: null,
    nextSibling: null,
    attributeName: null,
    attributeNamespace: null,
    oldValue: null,
    target: document.body,
    type: 'childList',
  } as MutationRecord;
}

beforeEach(() => {
  MockIntersectionObserver.instances = [];
  MockMutationObserver.instances = [];
  document.body.innerHTML = '';
  stubIntersectionObserver();
  stubMutationObserver();
  stubMatchMedia(false);
});

afterEach(() => {
  stopFadeIn();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fade-in controller', () => {
  it('observes existing .fade-in elements on start', () => {
    document.body.innerHTML = `
      <h1 class="blog-page-title fade-in">Blog</h1>
      <article class="post-card fade-in"></article>
    `;

    startFadeIn();

    expect(MockIntersectionObserver.instances).toHaveLength(1);
    const observer = MockIntersectionObserver.instances[0];
    expect(observer.options).toEqual({ threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    expect(observer.observed).toHaveLength(2);
  });

  it('does not create duplicate observers when start is called repeatedly', () => {
    document.body.innerHTML = '<div class="fade-in"></div>';

    startFadeIn();
    startFadeIn();
    startFadeIn();

    expect(MockIntersectionObserver.instances).toHaveLength(1);
    expect(MockMutationObserver.instances).toHaveLength(1);
    expect(MockIntersectionObserver.instances[0].observed).toHaveLength(1);
  });

  it('reveals intersecting elements and stops observing them', () => {
    document.body.innerHTML = '<article class="post-card fade-in"></article>';
    const card = document.querySelector('.post-card') as Element;

    startFadeIn();
    const observer = MockIntersectionObserver.instances[0];
    observer.emit([{ target: card, isIntersecting: true }]);

    expect(card.classList.contains('animate')).toBe(true);
    expect(observer.observed).not.toContain(card);
  });

  it('keeps observing elements that are not intersecting', () => {
    document.body.innerHTML = '<article class="post-card fade-in"></article>';
    const card = document.querySelector('.post-card') as Element;

    startFadeIn();
    const observer = MockIntersectionObserver.instances[0];
    observer.emit([{ target: card, isIntersecting: false }]);

    expect(card.classList.contains('animate')).toBe(false);
    expect(observer.observed).toContain(card);
  });

  it('observes nested .fade-in nodes inserted after start', () => {
    startFadeIn();
    const wrapper = document.createElement('div');
    wrapper.innerHTML = '<article class="post-card fade-in"></article>';
    document.body.appendChild(wrapper);

    const mutationObserver = MockMutationObserver.instances[0];
    expect(mutationObserver.observedTargets).toContain(document.body);
    expect(mutationObserver.options).toEqual({ childList: true, subtree: true });

    mutationObserver.emit([insertionRecord([wrapper])]);

    const card = wrapper.querySelector('.post-card') as Element;
    const intersectionObserver = MockIntersectionObserver.instances[0];
    expect(intersectionObserver.observed).toContain(card);
  });

  it('does not double-observe dynamically inserted nodes on repeated mutation delivery', () => {
    startFadeIn();
    const wrapper = document.createElement('div');
    wrapper.innerHTML = '<article class="post-card fade-in"></article>';
    document.body.appendChild(wrapper);

    const mutationObserver = MockMutationObserver.instances[0];
    const record = insertionRecord([wrapper]);
    mutationObserver.emit([record]);
    mutationObserver.emit([record]);

    const card = wrapper.querySelector('.post-card') as Element;
    const intersectionObserver = MockIntersectionObserver.instances[0];
    expect(intersectionObserver.observed.filter(el => el === card)).toHaveLength(1);
  });

  it('immediately reveals content when reduced motion is preferred', () => {
    stubMatchMedia(true);
    document.body.innerHTML = '<article class="post-card fade-in"></article>';

    startFadeIn();

    const card = document.querySelector('.post-card') as Element;
    expect(card.classList.contains('animate')).toBe(true);
    // Reduced motion must not depend on an async intersection callback.
    expect(MockIntersectionObserver.instances).toHaveLength(0);

    const wrapper = document.createElement('div');
    wrapper.innerHTML = '<section class="fade-in late"></section>';
    document.body.appendChild(wrapper);
    MockMutationObserver.instances[0].emit([insertionRecord([wrapper])]);

    const late = wrapper.querySelector('.fade-in.late') as Element;
    expect(late.classList.contains('animate')).toBe(true);
  });

  it('stop disconnects observers and restart observes fresh nodes', () => {
    document.body.innerHTML = '<div class="fade-in"></div>';
    startFadeIn();

    stopFadeIn();

    expect(MockIntersectionObserver.instances[0].disconnected).toBe(true);
    expect(MockMutationObserver.instances[0].disconnected).toBe(true);

    const wrapper = document.createElement('div');
    wrapper.innerHTML = '<article class="fade-in late"></article>';
    document.body.appendChild(wrapper);
    MockMutationObserver.instances[0].emit([insertionRecord([wrapper])]);

    const late = wrapper.querySelector('.fade-in.late') as Element;
    expect(MockIntersectionObserver.instances[0].observed).not.toContain(late);
    expect(late.classList.contains('animate')).toBe(false);

    startFadeIn();

    expect(MockIntersectionObserver.instances).toHaveLength(2);
    const restarted = MockIntersectionObserver.instances[1];
    expect(restarted.observed).toContain(late);
  });
});
