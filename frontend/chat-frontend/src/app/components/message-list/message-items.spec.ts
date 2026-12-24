import { buildItems, segment, MessageItem } from './message-items';
import { ChatMessage } from '../../services/message';

const msg = (id: number, sender: string, minutes: number, text = 'hi', day = 18): ChatMessage => ({
  id, sender, receiver: sender === 'me' ? 'you' : 'me', message: text,
  timestamp: new Date(2025, 5, day, 10, minutes).toISOString(),
});
const text = (m: ChatMessage) => m.message;

describe('buildItems', () => {
  it('inserts a day separator and groups consecutive messages from one sender', () => {
    const items = buildItems([msg(1, 'you', 0), msg(2, 'you', 1), msg(3, 'me', 2)], 'me', text, '');
    expect(items[0].type).toBe('day');
    const [a, b, c] = items.slice(1) as MessageItem[];
    expect(a.first).toBeTrue();
    expect(a.last).toBeFalse();
    expect(b.first).toBeFalse();
    expect(b.last).toBeTrue();
    expect(c.out).toBeTrue();
    expect(c.first && c.last).toBeTrue();
  });

  it('breaks a group after five minutes and on a new day', () => {
    const items = buildItems([msg(1, 'you', 0), msg(2, 'you', 10), msg(3, 'you', 11, 'x', 19)], 'me', text, '');
    expect(items.filter(i => i.type === 'day').length).toBe(2);
    const msgs = items.filter((i): i is MessageItem => i.type === 'message');
    expect(msgs.map(m => m.first)).toEqual([true, true, true]);
  });

  it('flags search matches and emoji-only messages', () => {
    const items = buildItems([msg(1, 'you', 0, 'Build report ready'), msg(2, 'me', 1, '🎉🚀')], 'me', text, 'report')
      .filter((i): i is MessageItem => i.type === 'message');
    expect(items[0].match).toBeTrue();
    expect(items[0].segments.some(s => s.mark && s.text === 'report')).toBeTrue();
    expect(items[1].emojiOnly).toBeTrue();
  });
});

describe('segment', () => {
  it('turns URLs into links without swallowing trailing punctuation', () => {
    const parts = segment('See https://example.com/a, thanks', '');
    const link = parts.find(p => p.href);
    expect(link?.text).toBe('https://example.com/a');
    expect(parts.map(p => p.text).join('')).toBe('See https://example.com/a, thanks');
  });

  it('prefixes bare www links with http', () => {
    expect(segment('go to www.test.org now', '').find(p => p.href)?.href).toBe('http://www.test.org');
  });
});
