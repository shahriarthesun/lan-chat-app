import {
  ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, input, output, signal, viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { LogoComponent } from '../../shared/logo.component';
import { Conversation } from '../../services/chat-store.service';
import { ConnectionState } from '../../services/websocket.service';
import { fileKind, FILE_KIND_META, relativeShort } from '../../shared/utils';
import { ChatMessage } from '../../services/message';

type Filter = 'all' | 'online' | 'unread';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, AvatarComponent, IconComponent, LogoComponent],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
})
export class SidebarComponent {
  readonly conversations = input.required<Conversation[]>();
  readonly selected = input<string | null>(null);
  readonly me = input.required<string>();
  readonly loaded = input(false);
  readonly connection = input<ConnectionState>('idle');
  readonly theme = input<'light' | 'dark'>('light');
  readonly previewText = input.required<(m: ChatMessage) => string>();

  readonly select = output<string>();
  readonly openSettings = output<void>();
  readonly toggleTheme = output<void>();
  readonly logout = output<void>();

  protected readonly query = signal('');
  protected readonly filter = signal<Filter>('all');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('search');

  protected readonly onlineCount = computed(() => this.conversations().filter(c => c.online).length);
  protected readonly unreadCount = computed(() => this.conversations().filter(c => c.unread > 0).length);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const f = this.filter();
    return this.conversations().filter(c =>
      (!q || c.username.toLowerCase().includes(q)) &&
      (f === 'all' || (f === 'online' && c.online) || (f === 'unread' && c.unread > 0)));
  });

  protected readonly recent = computed(() => this.filtered().filter(c => c.last));
  protected readonly people = computed(() => this.filtered().filter(c => !c.last));

  protected readonly statusLabel = computed(() => {
    switch (this.connection()) {
      case 'connected': return 'Online';
      case 'reconnecting': return 'Reconnecting…';
      case 'connecting': return 'Connecting…';
      default: return 'Offline';
    }
  });

  protected readonly skeletons = [0, 1, 2, 3, 4, 5];

  /** "/" or Ctrl/Cmd+K focuses search, like most desktop messengers. */
  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    const typing = target.closest('input, textarea, [contenteditable="true"]');
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
      e.preventDefault();
      this.searchInput()?.nativeElement.focus();
    }
  }

  protected onSearchKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      this.query.set('');
      (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Enter') {
      const first = this.filtered()[0];
      if (first) this.select.emit(first.username);
    }
  }

  protected time(c: Conversation): string {
    return c.lastAt ? relativeShort(c.lastAt) : '';
  }

  protected preview(c: Conversation): string {
    if (!c.last) return c.online ? 'Online — say hello' : 'Offline';
    const prefix = c.last.sender === this.me() ? 'You: ' : '';
    return prefix + this.previewText()(c.last);
  }

  protected previewIcon(c: Conversation) {
    return c.last?.hasAttachment ? FILE_KIND_META[fileKind(c.last.fileType, c.last.fileName)].icon : null;
  }
}
