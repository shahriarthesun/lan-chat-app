import { dayLabel, fileKind, formatFileSize, initials, validateFile, avatarHue, relativeShort } from './utils';

describe('shared utils', () => {
  it('detects file kinds from MIME type, falling back to the extension', () => {
    expect(fileKind('image/png', 'a.png')).toBe('image');
    expect(fileKind('application/pdf', 'x')).toBe('pdf');
    expect(fileKind('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'r.docx')).toBe('document');
    expect(fileKind('', 'song.mp3')).toBe('audio');
    expect(fileKind(null, 'archive.zip')).toBe('archive');
    expect(fileKind(undefined, 'unknown.bin')).toBe('other');
  });

  it('formats file sizes', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(10 * 1024 * 1024)).toBe('10 MB');
  });

  it('validates size and type like the backend', () => {
    expect(validateFile(new File(['x'], 'ok.pdf'))).toBeNull();
    expect(validateFile(new File(['x'], 'bad.exe'))).toContain('supported');
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.png');
    expect(validateFile(big)).toContain('10 MB');
  });

  it('builds initials from usernames', () => {
    expect(initials('alice')).toBe('AL');
    expect(initials('john.doe')).toBe('JD');
    expect(initials('maryJane')).toBe('MJ');
    expect(initials('')).toBe('?');
  });

  it('gives every username a stable avatar hue', () => {
    expect(avatarHue('alice')).toBe(avatarHue('alice'));
  });

  it('labels days relative to now', () => {
    const now = new Date(2025, 5, 18, 12);
    expect(dayLabel(new Date(2025, 5, 18, 8), now)).toBe('Today');
    expect(dayLabel(new Date(2025, 5, 17, 8), now)).toBe('Yesterday');
    expect(relativeShort(new Date(2025, 0, 2), now)).toContain('2');
  });
});
