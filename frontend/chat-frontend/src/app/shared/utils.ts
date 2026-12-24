import { IconName } from './icon.component';

/* ---------- Files ---------- */

export type FileKind = 'image' | 'video' | 'audio' | 'pdf' | 'document' | 'archive' | 'text' | 'other';

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // mirrors backend limit (10MB)
export const ALLOWED_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.gif', '.pdf', '.doc', '.docx', '.txt', '.mp3', '.mp4', '.zip',
];

const EXT_KIND: Record<string, FileKind> = {
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image',
  mp4: 'video', webm: 'video', mov: 'video',
  mp3: 'audio', wav: 'audio', ogg: 'audio',
  pdf: 'pdf',
  doc: 'document', docx: 'document',
  zip: 'archive', rar: 'archive', '7z': 'archive',
  txt: 'text', md: 'text', csv: 'text',
};

export function fileExtension(name: string | undefined | null): string {
  if (!name || !name.includes('.')) return '';
  return name.split('.').pop()!.toLowerCase();
}

export function fileKind(type?: string | null, name?: string | null): FileKind {
  const t = (type || '').toLowerCase();
  if (t.startsWith('image/')) return 'image';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('audio/')) return 'audio';
  if (t === 'application/pdf') return 'pdf';
  if (t.includes('word') || t.includes('officedocument')) return 'document';
  if (t.includes('zip') || t.includes('compressed')) return 'archive';
  if (t.startsWith('text/')) return 'text';
  return EXT_KIND[fileExtension(name)] ?? 'other';
}

export const FILE_KIND_META: Record<FileKind, { icon: IconName; label: string; hue: number }> = {
  image: { icon: 'image', label: 'Image', hue: 268 },
  video: { icon: 'video', label: 'Video', hue: 330 },
  audio: { icon: 'music', label: 'Audio', hue: 28 },
  pdf: { icon: 'fileText', label: 'PDF document', hue: 2 },
  document: { icon: 'fileText', label: 'Document', hue: 215 },
  archive: { icon: 'archive', label: 'Archive', hue: 40 },
  text: { icon: 'fileText', label: 'Text file', hue: 172 },
  other: { icon: 'file', label: 'File', hue: 210 },
};

export function formatFileSize(bytes: number | undefined | null): string {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1))} ${sizes[i]}`;
}

/** Returns an error message, or null when the file is acceptable for upload. */
export function validateFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE) {
    return `“${file.name}” is ${formatFileSize(file.size)} — the limit is 10 MB.`;
  }
  const ext = '.' + fileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return `“${file.name}” isn't a supported file type.`;
  }
  return null;
}

/* ---------- People ---------- */

export function initials(name: string | undefined | null): string {
  if (!name) return '?';
  const parts = name
    .replace(/[_.\-]+/g, ' ')
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Stable hue for a username, from a curated set that reads well in both themes. */
const AVATAR_HUES = [172, 200, 218, 248, 268, 292, 322, 350, 14, 32, 140, 188];
export function avatarHue(name: string | undefined | null): number {
  let h = 0;
  for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_HUES[h % AVATAR_HUES.length];
}

/* ---------- Dates ---------- */

/** Backend sends LocalDateTime without zone ("2025-01-02T10:11:12.123456"); treat as local time. */
export function parseTimestamp(ts: string | undefined | null): Date | null {
  if (!ts) return null;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? null : d;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function dayLabel(d: Date, now = new Date()): string {
  if (isSameDay(d, now)) return 'Today';
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (isSameDay(d, y)) return 'Yesterday';
  const diffDays = (now.getTime() - d.getTime()) / 86_400_000;
  if (diffDays < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  return d.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function timeLabel(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** Compact label for conversation lists: time today, weekday this week, else short date. */
export function relativeShort(d: Date, now = new Date()): string {
  if (isSameDay(d, now)) return timeLabel(d);
  const diffDays = (now.getTime() - d.getTime()) / 86_400_000;
  if (diffDays < 7) return d.toLocaleDateString(undefined, { weekday: 'short' });
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
