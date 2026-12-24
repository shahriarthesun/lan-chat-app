import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy, computed, effect, inject, input,
  output, signal, untracked, viewChild,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { NgTemplateOutlet } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { ChatMessage } from '../../services/message';
import { FILE_KIND_META, fileExtension, fileKind, formatFileSize, parseTimestamp } from '../../shared/utils';

@Component({
  selector: 'app-media-viewer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, AvatarComponent, IconComponent],
  templateUrl: './media-viewer.component.html',
  styleUrl: './media-viewer.component.css',
  host: { role: 'dialog', 'aria-modal': 'true', '[attr.aria-label]': 'current().fileName' },
})
export class MediaViewerComponent implements AfterViewInit, OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly http = inject(HttpClient);

  readonly current = input.required<ChatMessage>();
  /** All attachments in the conversation, oldest first; used for previous/next navigation. */
  readonly gallery = input<ChatMessage[]>([]);
  readonly fileUrlOf = input.required<(m: ChatMessage) => string>();

  readonly close = output<void>();
  readonly download = output<ChatMessage>();
  readonly navigate = output<ChatMessage>();

  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  protected readonly zoomed = signal(false);
  protected readonly origin = signal('50% 50%');
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  protected readonly direction = signal<'next' | 'prev' | null>(null);

  protected readonly kind = computed(() => fileKind(this.current().fileType, this.current().fileName));
  protected readonly meta = computed(() => FILE_KIND_META[this.kind()]);
  protected readonly url = computed(() => this.fileUrlOf()(this.current()));
  /**
   * PDFs and text files are shown in an iframe from a same-origin blob: URL. Loading the
   * backend URL directly is refused because Spring Security sends `X-Frame-Options: DENY`.
   */
  protected readonly docUrl = signal<SafeResourceUrl | null>(null);
  protected readonly docState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  private objectUrl: string | null = null;
  private docSub?: Subscription;
  protected readonly ext = computed(() => fileExtension(this.current().fileName).toUpperCase() || 'FILE');
  protected readonly size = computed(() => formatFileSize(this.current().fileSize));
  protected readonly when = computed(() => {
    const d = parseTimestamp(this.current().timestamp);
    return d ? d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';
  });

  /** Navigation is limited to visual media so arrow keys flip through photos & videos. */
  private readonly media = computed(() =>
    this.gallery().filter(m => ['image', 'video'].includes(fileKind(m.fileType, m.fileName))));
  protected readonly index = computed(() => this.media().findIndex(m => this.same(m, this.current())));
  protected readonly hasPrev = computed(() => this.index() > 0);
  protected readonly hasNext = computed(() => this.index() >= 0 && this.index() < this.media().length - 1);
  protected readonly position = computed(() =>
    this.index() >= 0 && this.media().length > 1 ? `${this.index() + 1} / ${this.media().length}` : '');

  constructor() {
    effect(() => {
      this.current();
      this.zoomed.set(false);
      this.loaded.set(false);
      this.failed.set(false);
      const kind = this.kind();
      const url = this.url();
      untracked(() => this.loadDocument(kind === 'pdf' || kind === 'text' ? url : null, kind));
    });
  }

  ngOnDestroy() {
    this.docSub?.unsubscribe();
    this.revoke();
  }

  private loadDocument(url: string | null, kind: string) {
    this.docSub?.unsubscribe();
    this.revoke();
    this.docUrl.set(null);
    if (!url) {
      this.docState.set('idle');
      return;
    }
    this.docState.set('loading');
    this.docSub = this.http.get(url, { responseType: 'blob' }).subscribe({
      next: blob => {
        const type = kind === 'pdf' ? 'application/pdf' : 'text/plain;charset=utf-8';
        this.objectUrl = URL.createObjectURL(new Blob([blob], { type }));
        // Trusted: a blob URL we just created from our own backend's file.
        this.docUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl));
        this.docState.set('ready');
      },
      error: () => this.docState.set('error'),
    });
  }

  private revoke() {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
  }

  ngAfterViewInit() {
    this.closeBtn()?.nativeElement.focus();
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') this.close.emit();
    else if (e.key === 'ArrowRight') this.go(1);
    else if (e.key === 'ArrowLeft') this.go(-1);
    else if ((e.key === '+' || e.key === '=') && this.kind() === 'image') this.zoomed.set(true);
    else if (e.key === '-' && this.kind() === 'image') this.zoomed.set(false);
  }

  protected go(step: 1 | -1) {
    const list = this.media();
    const target = list[this.index() + step];
    if (!target || this.index() < 0) return;
    this.direction.set(step > 0 ? 'next' : 'prev');
    this.navigate.emit(target);
  }

  protected toggleZoom(e?: MouseEvent) {
    if (e && !this.zoomed()) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      this.origin.set(`${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`);
    }
    this.zoomed.update(z => !z);
  }

  protected onBackdrop(e: MouseEvent) {
    if (e.target === e.currentTarget) this.close.emit();
  }

  protected openExternal() {
    window.open(this.url(), '_blank', 'noopener');
  }

  private same(a: ChatMessage, b: ChatMessage) {
    return a.id !== undefined ? a.id === b.id : a.fileUrl === b.fileUrl;
  }
}
