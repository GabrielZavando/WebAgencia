import { describe, expect, it } from 'vitest';
import {
  CHAT_DEMO_REDUCED_MOTION_VISIBLE,
  CHAT_DEMO_SEQUENCE,
  CHAT_DEMO_STEP_MS,
  applyChatStep,
} from './chat-demo';

describe('chat demo sequence', () => {
  it('defines the timed conversation sequence and reduced-motion visibility', () => {
    expect(CHAT_DEMO_STEP_MS).toBe(1500);
    expect(CHAT_DEMO_SEQUENCE).toEqual([
      ['client-1'],
      ['client-1', 'typing-1'],
      ['client-1', 'bot-1'],
      ['client-1', 'bot-1', 'client-2'],
      ['client-1', 'bot-1', 'client-2', 'typing-2'],
      ['client-1', 'bot-1', 'client-2', 'bot-2'],
      [],
    ]);
    expect(CHAT_DEMO_REDUCED_MOTION_VISIBLE).toEqual([
      'client-1',
      'bot-1',
      'client-2',
      'bot-2',
    ]);
  });

  it('toggles hidden state for each chat message slot', () => {
    document.body.innerHTML = `
      <div data-chat-messages>
        <div data-chat-message="client-1"></div>
        <div data-chat-message="typing-1"></div>
        <div data-chat-message="bot-1"></div>
        <div data-chat-message="client-2"></div>
        <div data-chat-message="typing-2"></div>
        <div data-chat-message="bot-2"></div>
      </div>
    `;
    const container = document.querySelector<HTMLElement>('[data-chat-messages]');
    if (!container) throw new Error('Missing chat container fixture');

    applyChatStep(container, CHAT_DEMO_SEQUENCE[2]);
    const visibleIds = Array.from(
      container.querySelectorAll<HTMLElement>('[data-chat-message]'),
      (element) =>
        !element.hidden ? element.getAttribute('data-chat-message') : null,
    ).filter((id): id is string => id !== null);

    expect(visibleIds).toEqual(['client-1', 'bot-1']);
  });
});
