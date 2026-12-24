import {
  ChangeDetectionStrategy, Component, HostListener, OnDestroy, OnInit, computed, effect, inject, signal, viewChild,
} from '@angular/core';
import { ChatStore } from '../../services/chat-store.service';
import { PreferencesService } from '../../services/preferences.service';
import { ToastService } from '../../services/toast.service';
import { ConfirmService } from '../../services/confirm.service';
import { ChatMessage } from '../../services/message';
import { LoginScreenComponent } from '../login/login-screen.component';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { ChatHeaderComponent } from '../conversation/chat-header.component';
import { MessageListComponent } from '../message-list/message-list.component';
import { ComposerComponent } from '../composer/composer.component';
import { ContactPanelComponent } from '../contact-panel/contact-panel.component';
import { MediaViewerComponent } from '../media-viewer/media-viewer.component';
import { SettingsDialogComponent } from '../settings/settings-dialog.component';
import { ToastHostComponent } from '../overlays/toast-host.component';
import { ConfirmDialogComponent } from '../overlays/confirm-dialog.component';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { LogoComponent } from '../../shared/logo.component';

const MOBILE_QUERY = '(max-width: 760px)';
const PANEL_INLINE_QUERY = '(min-width: 1280px)';

/**
 * Application shell: decides between splash / sign-in / messenger and lays out the
 * sidebar, conversation and details panel. State lives in ChatStore.
 */
@Component({
  selector: 'app-chat',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LoginScreenComponent, SidebarComponent, ChatHeaderComponent, MessageListComponent, ComposerComponent,
    ContactPanelComponent, MediaViewerComponent, SettingsDialogComponent, ToastHostComponent,
    ConfirmDialogComponent, AvatarComponent, IconComponent, LogoComponent,
  ],
  templateUrl: './chat.html',
  styleUrls: ['./chat.css'],
})
export class ChatComponent implements OnInit, OnDestroy {
  protected readonly store = inject(ChatStore);
  protected readonly prefs = inject(PreferencesService);
  protected readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  private readonly composer = viewChild(ComposerComponent);

  protected readonly isMobile = signal(window.matchMedia(MOBILE_QUERY).matches);
  protected readonly panelInline = signal(window.matchMedia(PANEL_INLINE_QUERY).matches);
  protected readonly panelOpen = signal(this.loadPanelPref());
  protected readonly settingsOpen = signal(false);
  protected readonly viewing = signal<ChatMessage | null>(null);
  protected readonly dragging = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly matches = signal<string[]>([]);
  protected readonly matchIndex = signal(0);

  protected readonly currentMatch = computed(() => this.matches()[this.matchIndex()] ?? null);
  protected readonly onlinePeople = computed(() => this.store.conversations().filter(c => c.online).slice(0, 6));
  protected readonly connected = computed(() => this.store.connection() === 'connected');
  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  });

  /** Drafts survive switching conversations. */
  private readonly drafts = new Map<string, string>();
  private dragDepth = 0;
  private autoSelected = false;
  private mediaListeners: Array<() => void> = [];

  // Stable function references for child inputs.
  protected readonly textOf = (m: ChatMessage) => this.store.displayText(m);
  protected readonly previewOf = (m: ChatMessage) => this.store.previewText(m);
  protected readonly fileUrlOf = (m: ChatMessage) => this.store.fileUrl(m);
  protected readonly submit = (text: string) => this.store.send(text);

  constructor() {
    // Open a sensible conversation on wide screens once people are known.
    effect(() => {
      if (this.autoSelected || this.isMobile() || !this.store.usersLoaded() || this.store.selected()) return;
      const suggestion = this.store.suggestedConversation();
      if (suggestion) {
        this.autoSelected = true;
        this.store.select(suggestion);
      }
    });

    // Unread count in the tab title.
    effect(() => {
      const n = this.store.totalUnread();
      document.title = n ? `(${n}) Chat Mate` : 'Chat Mate';
    });

    // Reset in-conversation search when switching.
    effect(() => {
      this.store.selected();
      this.searchQuery.set('');
      this.matchIndex.set(0);
      this.viewing.set(null);
    });
  }

  async ngOnInit() {
    this.watchMedia(MOBILE_QUERY, v => this.isMobile.set(v));
    this.watchMedia(PANEL_INLINE_QUERY, v => this.panelInline.set(v));
    await this.store.init();
  }

  ngOnDestroy() {
    this.mediaListeners.forEach(off => off());
  }

  /* ---------- navigation ---------- */
  protected openConversation(username: string) {
    if (this.isMobile() && !this.store.selected()) {
      history.pushState({ chat: username }, '');
    }
    this.store.select(username);
    if (!this.panelInline()) this.panelOpen.set(false);
    queueMicrotask(() => this.composer()?.focus());
  }

  protected back() {
    if (history.state?.chat) history.back();
    else this.store.select(null);
  }

  @HostListener('window:popstate')
  protected onPopState() {
    if (this.viewing()) this.viewing.set(null);
    else if (this.settingsOpen()) this.settingsOpen.set(false);
    else if (this.store.selected() && this.isMobile()) this.store.select(null);
  }

  protected togglePanel() {
    this.panelOpen.update(v => !v);
    if (this.panelInline()) {
      try { localStorage.setItem('chat-mate-panel', String(this.panelOpen())); } catch { /* ignore */ }
    }
  }

  /* ---------- messages ---------- */
  protected async deleteMessage(msg: ChatMessage) {
    const ok = await this.confirm.ask({
      title: 'Delete message?',
      message: msg.hasAttachment
        ? `“${msg.fileName}” will be removed from this conversation for everyone.`
        : 'This message will be removed from the conversation for everyone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) await this.store.deleteMessage(msg);
  }

  protected async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.show({ kind: 'success', title: 'Copied to clipboard', icon: 'copy', duration: 1800 });
    } catch {
      this.toast.error("Couldn't copy", 'Clipboard access is blocked on this connection.');
    }
  }

  protected download(msg: ChatMessage) {
    this.store.download(msg);
  }

  protected openViewer(msg: ChatMessage) {
    if (this.isMobile()) history.pushState({ ...history.state, viewer: true }, '');
    this.viewing.set(msg);
  }

  protected closeViewer() {
    if (history.state?.viewer) history.back();
    else this.viewing.set(null);
  }

  /* ---------- search ---------- */
  protected onSearch(q: string) {
    this.searchQuery.set(q);
    this.matchIndex.set(0);
  }

  protected onMatches(keys: string[]) {
    this.matches.set(keys);
    // Default to the most recent match.
    this.matchIndex.set(Math.max(0, keys.length - 1));
  }

  protected stepMatch(step: 1 | -1) {
    const n = this.matches().length;
    if (!n) return;
    this.matchIndex.update(i => (i + step + n) % n);
  }

  /* ---------- drafts & files ---------- */
  protected draftFor(peer: string) {
    return this.drafts.get(peer) ?? '';
  }

  protected saveDraft(peer: string, text: string) {
    if (text) this.drafts.set(peer, text);
    else this.drafts.delete(peer);
  }

  protected stage(files: File[]) {
    if (this.store.stageFiles(files)) queueMicrotask(() => this.composer()?.focus());
  }

  protected onDragEnter(e: DragEvent) {
    if (!this.hasFiles(e) || !this.store.selected()) return;
    e.preventDefault();
    this.dragDepth++;
    this.dragging.set(true);
  }

  protected onDragOver(e: DragEvent) {
    if (!this.hasFiles(e) || !this.store.selected()) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  }

  protected onDragLeave() {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (!this.dragDepth) this.dragging.set(false);
  }

  protected onDrop(e: DragEvent) {
    if (!this.hasFiles(e)) return;
    e.preventDefault();
    this.dragDepth = 0;
    this.dragging.set(false);
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (files.length) this.stage(files);
  }

  private hasFiles(e: DragEvent) {
    return !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
  }

  /* ---------- misc ---------- */
  protected logout() {
    this.settingsOpen.set(false);
    this.store.logout();
  }

  private watchMedia(query: string, apply: (matches: boolean) => void) {
    const mq = window.matchMedia(query);
    const handler = (e: MediaQueryListEvent) => apply(e.matches);
    mq.addEventListener('change', handler);
    this.mediaListeners.push(() => mq.removeEventListener('change', handler));
  }

  private loadPanelPref() {
    try { return localStorage.getItem('chat-mate-panel') === 'true'; } catch { return false; }
  }
}
