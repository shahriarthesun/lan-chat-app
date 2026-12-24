import { ChatMessage } from '../../services/message';
import { FileKind, dayLabel, fileKind, isSameDay, parseTimestamp, timeLabel } from '../../shared/utils';

export interface Segment {
  text: string;
  href?: string;
  mark?: boolean;
}

export interface MessageItem {
  type: 'message';
  key: string;
  msg: ChatMessage;
  out: boolean;
  /** Position within a run of consecutive messages from the same sender. */
  first: boolean;
  last: boolean;
  time: string;
  fullTime: string;
  kind: FileKind | null;
  text: string;
  segments: Segment[];
  emojiOnly: boolean;
  match: boolean;
}

export interface DayItem {
  type: 'day';
  key: string;
  label: string;
}

export type ListItem = MessageItem | DayItem;

const GROUP_WINDOW_MS = 5 * 60 * 1000;
const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi;

export function buildItems(
  messages: ChatMessage[],
  me: string,
  textOf: (m: ChatMessage) => string,
  query: string,
): ListItem[] {
  const items: ListItem[] = [];
  const now = new Date();
  const q = query.trim().toLowerCase();
  let prev: { msg: ChatMessage; at: Date | null } | null = null;
  let lastMsgItem: MessageItem | null = null;

  for (let index = 0; index < messages.length; index++) {
    const msg = messages[index];
    const at = parseTimestamp(msg.timestamp);

    if (at && (!prev?.at || !isSameDay(prev.at, at))) {
      items.push({ type: 'day', key: `day-${at.toDateString()}`, label: dayLabel(at, now) });
      if (lastMsgItem) lastMsgItem.last = true;
      prev = null;
    }

    const continues = !!prev && prev.msg.sender === msg.sender &&
      (!at || !prev.at || at.getTime() - prev.at.getTime() < GROUP_WINDOW_MS);
    if (!continues && lastMsgItem) lastMsgItem.last = true;

    const text = textOf(msg);
    const item: MessageItem = {
      type: 'message',
      key: msg.id !== undefined ? `m-${msg.id}` : `i-${index}-${msg.timestamp ?? ''}`,
      msg,
      out: msg.sender === me,
      first: !continues,
      last: false,
      time: at ? timeLabel(at) : '',
      fullTime: at ? at.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' }) : '',
      kind: msg.hasAttachment ? fileKind(msg.fileType, msg.fileName) : null,
      text,
      segments: segment(text, q),
      emojiOnly: !msg.hasAttachment && isEmojiOnly(text),
      match: !!q && (text.toLowerCase().includes(q) || (msg.fileName ?? '').toLowerCase().includes(q)),
    };
    items.push(item);
    lastMsgItem = item;
    prev = { msg, at };
  }

  if (lastMsgItem) lastMsgItem.last = true;
  return items;
}

/** Splits text into plain / link / highlighted segments without using innerHTML. */
export function segment(text: string, query: string): Segment[] {
  if (!text) return [];
  const out: Segment[] = [];
  let lastIndex = 0;
  for (const m of text.matchAll(URL_RE)) {
    const start = m.index ?? 0;
    if (start > lastIndex) out.push(...highlight(text.slice(lastIndex, start), query));
    const raw = m[0];
    out.push({ text: raw, href: raw.startsWith('http') ? raw : `http://${raw}` });
    lastIndex = start + raw.length;
  }
  if (lastIndex < text.length) out.push(...highlight(text.slice(lastIndex), query));
  return out;
}

function highlight(text: string, query: string): Segment[] {
  if (!query) return [{ text }];
  const lower = text.toLowerCase();
  const out: Segment[] = [];
  let i = 0;
  while (i < text.length) {
    const hit = lower.indexOf(query, i);
    if (hit === -1) {
      out.push({ text: text.slice(i) });
      break;
    }
    if (hit > i) out.push({ text: text.slice(i, hit) });
    out.push({ text: text.slice(hit, hit + query.length), mark: true });
    i = hit + query.length;
  }
  return out;
}

const EMOJI_RE = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u;

function isEmojiOnly(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 24 || !EMOJI_RE.test(t) || /^[\d#*\s]+$/.test(t)) return false;
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(s: string): Iterable<unknown> } }).Segmenter;
  const count = Seg ? [...new Seg(undefined, { granularity: 'grapheme' }).segment(t.replace(/\s/g, ''))].length : t.length / 2;
  return count <= 3;
}
