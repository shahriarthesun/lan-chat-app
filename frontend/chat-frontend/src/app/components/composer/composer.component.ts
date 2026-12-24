import {
  ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, effect, input, output, signal, viewChild,
} from '@angular/core';
import { IconComponent } from '../../shared/icon.component';
import { EmojiPickerComponent } from './emoji-picker.component';
import { UploadItem } from '../../services/chat-store.service';
import { ALLOWED_EXTENSIONS, FILE_KIND_META, fileExtension, formatFileSize } from '../../shared/utils';

@Component({
  selector: 'app-composer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, EmojiPickerComponent],
  templateUrl: './composer.component.html',
  styleUrl: './composer.component.css',
})
export class ComposerComponent {
  readonly peer = input.required<string>();
  readonly uploads = input<UploadItem[]>([]);
  readonly enterToSend = input(true);
  readonly connected = input(true);
  readonly draft = input('');
  /** Returns true when the text was sent (so the input can be cleared). */
  readonly submit = input.required<(text: string) => boolean>();

  readonly typing = output<void>();
  readonly files = output<File[]>();
  readonly sendFiles = output<void>();
  readonly removeUpload = output<number>();
  readonly retryUpload = output<number>();
  readonly draftChange = output<string>();

  private readonly textarea = viewChild.required<ElementRef<HTMLTextAreaElement>>('input');
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('root');

  protected readonly text = signal('');
  protected readonly emojiOpen = signal(false);
  protected readonly accept = ALLOWED_EXTENSIONS.join(',');

  protected readonly staged = computed(() => this.uploads().filter(u => u.status === 'staged' || u.status === 'error'));
  protected readonly canSend = computed(() => !!this.text().trim() || this.staged().length > 0);
  protected readonly placeholder = computed(() =>
    this.connected() ? `Message ${this.peer()}` : 'Reconnecting to server…');

  constructor() {
    effect(() => {
      this.text.set(this.draft());
      queueMicrotask(() => this.autosize());
    });
  }

  focus() {
    // Avoid popping the on-screen keyboard on touch devices.
    if (window.matchMedia('(hover: hover)').matches) this.textarea().nativeElement.focus();
  }

  protected onInput(value: string) {
    this.text.set(value);
    this.draftChange.emit(value);
    this.autosize();
    if (value.trim()) this.typing.emit();
  }

  protected onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.isComposing) return;
    const wantsSend = this.enterToSend() ? !e.shiftKey : (e.ctrlKey || e.metaKey);
    if (wantsSend) {
      e.preventDefault();
      this.send();
    }
  }

  protected send() {
    if (!this.canSend()) return;
    const value = this.text();
    if (this.staged().length) this.sendFiles.emit();
    if (value.trim()) {
      if (!this.submit()(value)) return;
    }
    this.text.set('');
    this.draftChange.emit('');
    this.textarea().nativeElement.value = '';
    this.autosize();
    this.emojiOpen.set(false);
  }

  protected openFilePicker() {
    this.fileInput().nativeElement.click();
  }

  protected onFilesPicked(input: HTMLInputElement) {
    if (input.files?.length) this.files.emit(Array.from(input.files));
    input.value = '';
  }

  protected onPaste(e: ClipboardEvent) {
    const files = Array.from(e.clipboardData?.files ?? []);
    if (files.length) {
      e.preventDefault();
      // Clipboard images are usually named "image.png"; give them a unique, readable name.
      const named = files.map(f => f.name && f.name !== 'image.png' ? f
        : new File([f], `pasted-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${fileExtension(f.name) || 'png'}`, { type: f.type }));
      this.files.emit(named);
    }
  }

  protected insertEmoji(emoji: string) {
    const el = this.textarea().nativeElement;
    const start = el.selectionStart ?? this.text().length;
    const end = el.selectionEnd ?? start;
    const value = this.text().slice(0, start) + emoji + this.text().slice(end);
    this.onInput(value);
    el.value = value;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  @HostListener('document:pointerdown', ['$event'])
  protected onDocPointer(e: PointerEvent) {
    if (this.emojiOpen() && !this.host().nativeElement.contains(e.target as Node)) this.emojiOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.emojiOpen.set(false);
  }

  private autosize() {
    const el = this.textarea()?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 168) + 'px';
  }

  /* template helpers */
  protected meta(u: UploadItem) { return FILE_KIND_META[u.kind]; }
  protected size(u: UploadItem) { return formatFileSize(u.file.size); }
  protected ext(u: UploadItem) { return fileExtension(u.file.name).toUpperCase().slice(0, 4) || 'FILE'; }
  protected ring(u: UploadItem) { return 2 * Math.PI * 15 * (1 - u.progress); }
  protected readonly circumference = 2 * Math.PI * 15;
}
