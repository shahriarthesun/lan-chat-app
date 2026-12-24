import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, effect, input, output,
  signal, untracked, viewChild,
} from '@angular/core';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { MessageBubbleComponent } from './message-bubble.component';
import { ListItem, MessageItem, buildItems } from './message-items';
import { ChatMessage } from '../../services/message';
import { HistoryState } from '../../services/chat-store.service';

@Component({
  selector: 'app-message-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent, MessageBubbleComponent],
  templateUrl: './message-list.component.html',
  styleUrl: './message-list.component.css',
})
export class MessageListComponent implements AfterViewInit, OnDestroy {
  readonly messages = input.required<ChatMessage[]>();
  readonly me = input.required<string>();
  readonly peer = input.required<string>();
  readonly state = input<HistoryState>('idle');
  readonly typing = input(false);
  readonly query = input('');
  readonly currentMatch = input<string | null>(null);
  readonly textOf = input.required<(m: ChatMessage) => string>();
  readonly fileUrlOf = input.required<(m: ChatMessage) => string>();

  readonly open = output<ChatMessage>();
  readonly download = output<ChatMessage>();
  readonly remove = output<ChatMessage>();
  readonly copy = output<string>();
  readonly retry = output<void>();
  readonly quickSend = output<string>();
  readonly matchesChange = output<string[]>();

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');

  protected readonly items = computed<ListItem[]>(() =>
    buildItems(this.messages(), this.me(), this.textOf(), this.query()));

  protected readonly matchKeys = computed(() =>
    this.items().filter((i): i is MessageItem => i.type === 'message' && i.match).map(i => i.key));

  /** Entrance animations are only enabled for messages that arrive after the history rendered. */
  protected readonly live = signal(false);
  protected readonly unseen = signal(0);
  protected readonly showJump = signal(false);

  protected readonly greetings = ['👋 Hey!', 'Hi there 🙂', 'Got a minute?'];
  protected readonly skeletons = [
    { out: false, w: 58 }, { out: false, w: 34 }, { out: true, w: 46 }, { out: false, w: 64 },
    { out: true, w: 28 }, { out: true, w: 52 },
  ];

  private stick = true;
  private prevCount = 0;
  private resizeObserver?: ResizeObserver;

  constructor() {
    // Track new messages: keep pinned to bottom, or count unseen ones.
    effect(() => {
      const msgs = this.messages();
      const state = this.state();
      untracked(() => {
        const added = msgs.length - this.prevCount;
        if (state !== 'ready') {
          this.live.set(false);
        } else if (!this.live()) {
          this.stick = true;
          requestAnimationFrame(() => {
            this.scrollToBottom(false);
            setTimeout(() => this.live.set(true), 60);
          });
        } else if (added > 0) {
          const last = msgs[msgs.length - 1];
          if (last?.sender === this.me()) this.stick = true;
          if (this.stick) {
            requestAnimationFrame(() => this.scrollToBottom(true));
          } else {
            this.unseen.update(n => n + added);
          }
        }
        this.prevCount = msgs.length;
      });
    });

    effect(() => {
      if (this.typing() && untracked(() => this.stick)) {
        requestAnimationFrame(() => this.scrollToBottom(true));
      }
    });

    effect(() => {
      const keys = this.matchKeys();
      untracked(() => this.matchesChange.emit(keys));
    });

    effect(() => {
      const key = this.currentMatch();
      if (!key) return;
      requestAnimationFrame(() => {
        const el = this.scroller().nativeElement.querySelector(`[data-key="${key}"]`);
        el?.scrollIntoView({ block: 'center', behavior: this.prefersMotion() ? 'smooth' : 'auto' });
      });
    });
  }

  ngAfterViewInit() {
    // Keeps the view pinned to the bottom while images/videos load and change height.
    this.resizeObserver = new ResizeObserver(() => {
      if (this.stick) this.scrollToBottom(false);
    });
    this.resizeObserver.observe(this.content().nativeElement);
  }

  ngOnDestroy() {
    this.resizeObserver?.disconnect();
  }

  protected onScroll() {
    const el = this.scroller().nativeElement;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.stick = distance < 80;
    this.showJump.set(distance > 320);
    if (this.stick && this.unseen()) this.unseen.set(0);
  }

  protected jumpToLatest() {
    this.stick = true;
    this.unseen.set(0);
    this.scrollToBottom(true);
  }

  private scrollToBottom(smooth: boolean) {
    const el = this.scroller().nativeElement;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && this.prefersMotion() ? 'smooth' : 'auto' });
  }

  private prefersMotion() {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !document.documentElement.classList.contains('reduce-motion');
  }

  protected canDelete(m: ChatMessage) {
    return m.sender === this.me() && m.id !== undefined;
  }

  protected asMessage(item: ListItem): MessageItem {
    return item as MessageItem;
  }
}
