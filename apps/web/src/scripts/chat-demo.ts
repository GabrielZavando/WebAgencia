export const CHAT_DEMO_STEP_MS = 1500;

export const CHAT_DEMO_SEQUENCE = [
  ['client-1'],
  ['client-1', 'typing-1'],
  ['client-1', 'bot-1'],
  ['client-1', 'bot-1', 'client-2'],
  ['client-1', 'bot-1', 'client-2', 'typing-2'],
  ['client-1', 'bot-1', 'client-2', 'bot-2'],
  [],
] as const;

export const CHAT_DEMO_REDUCED_MOTION_VISIBLE = [
  'client-1',
  'bot-1',
  'client-2',
  'bot-2',
] as const;

let cleanupActiveChatDemo: (() => void) | null = null;

export function applyChatStep(
  container: HTMLElement,
  visibleIds: readonly string[],
): void {
  const visible = new Set(visibleIds);

  container.querySelectorAll<HTMLElement>('[data-chat-message]').forEach((element) => {
    const id = element.dataset.chatMessage;
    element.hidden = !id || !visible.has(id);
  });
}

export function initChatDemo(): void {
  cleanupActiveChatDemo?.();
  cleanupActiveChatDemo = null;

  const demo = document.querySelector<HTMLElement>('[data-chat-demo]');
  const container = demo?.querySelector<HTMLElement>('[data-chat-messages]');
  if (!demo || !container) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion) {
    applyChatStep(container, CHAT_DEMO_REDUCED_MOTION_VISIBLE);
    demo.dataset.chatReady = 'true';
    return;
  }

  let stepIndex = 0;
  const renderStep = (): void => {
    applyChatStep(container, CHAT_DEMO_SEQUENCE[stepIndex]);
  };

  renderStep();
  demo.dataset.chatReady = 'true';

  const timerId = window.setInterval(() => {
    stepIndex = (stepIndex + 1) % CHAT_DEMO_SEQUENCE.length;
    renderStep();
  }, CHAT_DEMO_STEP_MS);

  const cleanup = (): void => {
    window.clearInterval(timerId);
    document.removeEventListener('astro:before-preparation', cleanup);
    if (cleanupActiveChatDemo === cleanup) {
      cleanupActiveChatDemo = null;
    }
  };

  cleanupActiveChatDemo = cleanup;
  document.addEventListener('astro:before-preparation', cleanup, { once: true });
}
