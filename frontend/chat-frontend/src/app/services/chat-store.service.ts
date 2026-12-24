import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { ChatMessage, MessageService } from './message';
import { KeycloakService } from './keycloak.service';
import { TypingEvent, WebSocketService } from './websocket.service';
import { UserPresenceService, UserStatus } from './user-presence.service';
import { ToastService } from './toast.service';
import { PreferencesService } from './preferences.service';
import { FileKind, fileKind, parseTimestamp, validateFile } from '../shared/utils';

export type AuthState = 'checking' | 'authenticated' | 'anonymous';
export type HistoryState = 'idle' | 'loading' | 'ready' | 'error';

export interface Conversation {
  username: string;
  online: boolean;
  last?: ChatMessage;
  lastAt?: Date;
  unread: number;
  typing: boolean;
}

export type UploadStatus = 'staged' | 'uploading' | 'done' | 'error';

export interface UploadItem {
  id: number;
  receiver: string;
  file: File;
  kind: FileKind;
  previewUrl?: string;
  progress: number; // 0..1
  status: UploadStatus;
  error?: string;
}

const LAST_CONVERSATION_KEY = 'chat-mate-last-conversation';

/**
 * Application state for messaging: presence, conversations, history, typing,
 * unread counts and file uploads. Components read signals and call methods;
 * all backend/WebSocket interaction lives here.
 */
@Injectable({ providedIn: 'root' })
export class ChatStore {
  private readonly keycloak = inject(KeycloakService);
  private readonly api = inject(MessageService);
  private readonly ws = inject(WebSocketService);
  private readonly presence = inject(UserPresenceService);
  private readonly toast = inject(ToastService);
  private readonly prefs = inject(PreferencesService);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  /* ---------- state ---------- */
  readonly auth = signal<AuthState>('checking');
  readonly me = signal('');
  readonly users = signal<UserStatus>({});
  readonly usersLoaded = signal(false);
  readonly selected = signal<string | null>(null);
  readonly messages = signal<ChatMessage[]>([]);
  readonly historyState = signal<HistoryState>('idle');
  readonly uploads = signal<UploadItem[]>([]);
  readonly connection = this.ws.state;

  private readonly lastMessages = signal<Record<string, ChatMessage>>({});
  private readonly unread = signal<Record<string, number>>({});
  private readonly typingPeers = signal<Record<string, boolean>>({});

  private readMarks: Record<string, number> = {};
  private previewed = new Set<string>();
  private typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private uploadSubs = new Map<number, Subscription>();
  private historySub?: Subscription;
  private nextUploadId = 1;
  private isTyping = false;
  private typingStopTimer?: ReturnType<typeof setTimeout>;

  /* ---------- derived ---------- */
  readonly conversations = computed<Conversation[]>(() => {
    const users = this.users();
    const last = this.lastMessages();
    const unread = this.unread();
    const typing = this.typingPeers();
    const me = this.me();
    const names = new Set([...Object.keys(users), ...Object.keys(last)]);
    names.delete(me);

    return [...names]
      .map(username => {
        const msg = last[username];
        return {
          username,
          online: !!users[username],
          last: msg,
          lastAt: parseTimestamp(msg?.timestamp) ?? undefined,
          unread: unread[username] ?? 0,
          typing: !!typing[username],
        };
      })
      .sort((a, b) => {
        const at = a.lastAt?.getTime() ?? 0;
        const bt = b.lastAt?.getTime() ?? 0;
        if (at !== bt) return bt - at;
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.username.localeCompare(b.username);
      });
  });

  readonly activeConversation = computed(() => {
    const sel = this.selected();
    return sel ? this.conversations().find(c => c.username === sel) ?? {
      username: sel, online: !!this.users()[sel], unread: 0, typing: false,
    } : null;
  });

  readonly onlineCount = computed(() => Object.values(this.users()).filter(Boolean).length);
  readonly totalUnread = computed(() => Object.values(this.unread()).reduce((a, b) => a + b, 0));

  readonly currentUploads = computed(() => {
    const sel = this.selected();
    return this.uploads().filter(u => u.receiver === sel);
  });

  readonly sharedFiles = computed(() =>
    this.messages().filter(m => m.hasAttachment && m.fileUrl));

  /* ---------- lifecycle ---------- */
  async init(): Promise<void> {
    await this.keycloak.init();
    if (!this.keycloak.isAuthenticated()) {
      this.auth.set('anonymous');
      return;
    }

    const me = this.keycloak.getUsername() || 'user';
    this.me.set(me);
    this.readMarks = this.loadReadMarks();
    this.auth.set('authenticated');

    this.presence.users$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(users => {
      this.users.set(users);
      this.loadPreviews(Object.keys(users));
    });
    this.presence.loaded$.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(loaded => this.usersLoaded.set(loaded));

    this.ws.messages$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(m => this.onIncoming(m));
    this.ws.typing$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(e => this.onTyping(e));
    this.ws.deleted$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id => this.onDeleted(id));

    this.presence.initialize();
    this.ws.connect();

    window.addEventListener('pagehide', () => this.ws.sendUserOffline());
    document.addEventListener('visibilitychange', () => {
      const sel = this.selected();
      if (!document.hidden && sel) this.markRead(sel);
    });
  }

  /** Conversation to open automatically on large screens (last opened, else first online). */
  suggestedConversation(): string | null {
    let last: string | null = null;
    try { last = localStorage.getItem(this.scopedKey(LAST_CONVERSATION_KEY)); } catch { /* ignore */ }
    const users = this.users();
    if (last && last in users) return last;
    return Object.keys(users).find(u => users[u]) ?? null;
  }

  login() { this.keycloak.login(); }
  register() { this.keycloak.register(); }

  logout() {
    this.ws.sendUserOffline();
    this.keycloak.logout();
  }

  /* ---------- conversations ---------- */
  select(username: string | null) {
    if (username === this.me()) return;
    if (username === this.selected()) return;
    this.stopTyping();
    this.selected.set(username);
    this.messages.set([]);
    this.historySub?.unsubscribe();
    if (!username) {
      this.historyState.set('idle');
      return;
    }
    try { localStorage.setItem(this.scopedKey(LAST_CONVERSATION_KEY), username); } catch { /* ignore */ }
    this.loadHistory();
  }

  loadHistory() {
    const peer = this.selected();
    if (!peer) return;
    this.historyState.set('loading');
    this.historySub?.unsubscribe();
    this.historySub = this.api.getHistory(this.me(), peer).subscribe({
      next: data => {
        if (this.selected() !== peer) return;
        this.messages.set(data);
        this.historyState.set('ready');
        this.previewed.add(peer);
        const last = data[data.length - 1];
        this.setLast(peer, last);
        this.markRead(peer);
      },
      error: err => {
        console.error('Failed to load messages:', err);
        if (this.selected() === peer) this.historyState.set('error');
      },
    });
  }

  /** Fetch the latest message for each conversation so the list shows previews & unread counts. */
  private loadPreviews(usernames: string[]) {
    for (const peer of usernames) {
      if (peer === this.me() || this.previewed.has(peer)) continue;
      this.previewed.add(peer);
      this.api.getHistory(this.me(), peer).subscribe({
        next: data => {
          const last = data[data.length - 1];
          if (!last) return;
          this.setLast(peer, last);
          const mark = this.readMarks[peer];
          if (mark === undefined) {
            // First time we see this conversation on this device: treat history as read.
            this.readMarks[peer] = last.id ?? 0;
            this.saveReadMarks();
          } else if (this.selected() !== peer) {
            const count = data.filter(m => m.sender === peer && (m.id ?? 0) > mark).length;
            this.unread.update(u => ({ ...u, [peer]: count }));
          }
        },
        error: () => this.previewed.delete(peer),
      });
    }
  }

  private markRead(peer: string) {
    const last = this.selected() === peer
      ? this.messages()[this.messages().length - 1]
      : this.lastMessages()[peer];
    if (last?.id !== undefined) {
      this.readMarks[peer] = Math.max(this.readMarks[peer] ?? 0, last.id);
      this.saveReadMarks();
    }
    if (this.unread()[peer]) this.unread.update(u => ({ ...u, [peer]: 0 }));
  }

  private setLast(peer: string, msg: ChatMessage | undefined) {
    this.lastMessages.update(map => {
      const next = { ...map };
      if (msg) next[peer] = msg;
      else delete next[peer];
      return next;
    });
  }

  /* ---------- realtime ---------- */
  private onIncoming(msg: ChatMessage) {
    const me = this.me();
    if (msg.sender !== me && msg.receiver !== me) return;
    const peer = msg.sender === me ? msg.receiver : msg.sender;
    const incoming = msg.sender === peer;

    this.setLast(peer, msg);
    if (incoming) this.clearTyping(peer);

    if (peer === this.selected()) {
      this.appendMessage(msg);
      if (incoming) {
        if (document.hidden) {
          this.unread.update(u => ({ ...u, [peer]: (u[peer] ?? 0) + 1 }));
          this.notifyDesktop(msg);
        } else {
          this.markRead(peer);
        }
      }
    } else if (incoming) {
      this.unread.update(u => ({ ...u, [peer]: (u[peer] ?? 0) + 1 }));
      this.notifyDesktop(msg);
      if (!document.hidden) {
        this.toast.show({
          kind: 'message',
          title: peer,
          body: this.previewText(msg),
          avatar: peer,
          onClick: () => this.select(peer),
          action: { label: 'Open', run: () => this.select(peer) },
        });
      }
    }
  }

  private appendMessage(msg: ChatMessage) {
    this.messages.update(list =>
      msg.id !== undefined && list.some(m => m.id === msg.id) ? list : [...list, msg]);
  }

  private onTyping(e: TypingEvent) {
    if (e.receiver !== this.me()) return;
    if (e.typing) {
      this.typingPeers.update(t => ({ ...t, [e.sender]: true }));
      clearTimeout(this.typingTimers.get(e.sender));
      // Safety net in case the "stopped typing" event is lost.
      this.typingTimers.set(e.sender, setTimeout(() => this.clearTyping(e.sender), 6000));
    } else {
      this.clearTyping(e.sender);
    }
  }

  private clearTyping(peer: string) {
    clearTimeout(this.typingTimers.get(peer));
    this.typingTimers.delete(peer);
    if (this.typingPeers()[peer]) {
      this.typingPeers.update(t => {
        const next = { ...t };
        delete next[peer];
        return next;
      });
    }
  }

  private onDeleted(id: number) {
    const had = this.messages().some(m => m.id === id);
    if (had) this.messages.update(list => list.filter(m => m.id !== id));

    const last = this.lastMessages();
    for (const peer of Object.keys(last)) {
      if (last[peer].id !== id) continue;
      if (peer === this.selected()) {
        const list = this.messages();
        this.setLast(peer, list[list.length - 1]);
      } else {
        this.previewed.delete(peer);
        this.setLast(peer, undefined);
        this.loadPreviews([peer]);
      }
    }
  }

  /* ---------- sending ---------- */
  /** Returns true when the message was handed to the socket. */
  send(text: string): boolean {
    const peer = this.selected();
    const body = text.trim();
    if (!peer || !body) return false;
    const ok = this.ws.sendMessage({ sender: this.me(), receiver: peer, message: body });
    if (!ok) {
      this.toast.error('Message not sent', "You're disconnected from the server. We'll keep trying to reconnect.");
      return false;
    }
    this.stopTyping();
    return true;
  }

  /** Call on every keystroke in the composer; emits start/stop typing events. */
  notifyTyping() {
    const peer = this.selected();
    if (!peer) return;
    if (!this.isTyping) {
      this.isTyping = true;
      this.ws.sendTypingEvent({ sender: this.me(), receiver: peer, typing: true });
    }
    clearTimeout(this.typingStopTimer);
    this.typingStopTimer = setTimeout(() => this.stopTyping(), 1500);
  }

  stopTyping() {
    clearTimeout(this.typingStopTimer);
    const peer = this.selected();
    if (this.isTyping && peer) {
      this.ws.sendTypingEvent({ sender: this.me(), receiver: peer, typing: false });
    }
    this.isTyping = false;
  }

  /* ---------- deleting ---------- */
  deleteMessage(msg: ChatMessage): Promise<boolean> {
    return new Promise(resolve => {
      if (msg.id === undefined || msg.sender !== this.me()) {
        this.toast.error("Can't delete this message", 'You can only delete messages you sent.');
        return resolve(false);
      }
      const id = msg.id;
      this.api.deleteMessage(id, this.me()).subscribe({
        next: () => {
          this.onDeleted(id);
          this.ws.broadcastDeleted(id);
          resolve(true);
        },
        error: (err: HttpErrorResponse) => {
          this.toast.error('Delete failed', this.errorText(err));
          resolve(false);
        },
      });
    });
  }

  /* ---------- uploads ---------- */
  /** Validates and stages files for the current conversation. Returns how many were staged. */
  stageFiles(files: Iterable<File>): number {
    const peer = this.selected();
    if (!peer) return 0;
    const staged: UploadItem[] = [];
    for (const file of files) {
      const problem = validateFile(file);
      if (problem) {
        this.toast.error("Can't attach file", problem);
        continue;
      }
      const kind = fileKind(file.type, file.name);
      staged.push({
        id: this.nextUploadId++,
        receiver: peer,
        file,
        kind,
        previewUrl: kind === 'image' ? URL.createObjectURL(file) : undefined,
        progress: 0,
        status: 'staged',
      });
    }
    if (staged.length) this.uploads.update(list => [...list, ...staged]);
    return staged.length;
  }

  removeUpload(id: number) {
    this.uploadSubs.get(id)?.unsubscribe();
    this.uploadSubs.delete(id);
    const item = this.uploads().find(u => u.id === id);
    if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
    this.uploads.update(list => list.filter(u => u.id !== id));
  }

  /** Uploads every staged (or failed) file for the current conversation. */
  sendStagedFiles() {
    for (const item of this.currentUploads()) {
      if (item.status === 'staged' || item.status === 'error') this.startUpload(item.id);
    }
  }

  retryUpload(id: number) {
    this.startUpload(id);
  }

  private startUpload(id: number) {
    const item = this.uploads().find(u => u.id === id);
    if (!item) return;
    this.patchUpload(id, { status: 'uploading', progress: 0, error: undefined });

    const sub = this.api.uploadFileWithProgress(item.file, this.me(), item.receiver).subscribe({
      next: event => {
        if (event.type === HttpEventType.UploadProgress) {
          const total = event.total ?? item.file.size;
          // Hold at 96% until the server has stored the file and replied.
          this.patchUpload(id, { progress: Math.min(0.96, total ? event.loaded / total : 0) });
        } else if (event.type === HttpEventType.Response) {
          const saved = event.body?.chatMessage;
          this.patchUpload(id, { status: 'done', progress: 1 });
          if (saved) {
            this.setLast(item.receiver, saved);
            if (this.selected() === item.receiver) this.appendMessage(saved);
          }
          setTimeout(() => this.removeUpload(id), 900);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.uploadSubs.delete(id);
        this.patchUpload(id, { status: 'error', error: this.errorText(err) });
      },
      complete: () => this.uploadSubs.delete(id),
    });
    this.uploadSubs.set(id, sub);
  }

  private patchUpload(id: number, patch: Partial<UploadItem>) {
    this.uploads.update(list => list.map(u => (u.id === id ? { ...u, ...patch } : u)));
  }

  /* ---------- files ---------- */
  fileUrl(msg: ChatMessage): string {
    return msg.fileUrl ? this.api.getCompleteFileUrl(msg.fileUrl) : '';
  }

  /**
   * Downloads with the original file name. The backend serves files inline under a
   * generated name, so we fetch the blob and save it client-side; falls back to a new tab.
   */
  download(msg: ChatMessage): Promise<void> {
    const url = this.fileUrl(msg);
    if (!url) return Promise.resolve();
    return new Promise(resolve => {
      this.http.get(url, { responseType: 'blob' }).subscribe({
        next: blob => {
          const objectUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = objectUrl;
          a.download = msg.fileName || 'file';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
          resolve();
        },
        error: () => {
          window.open(url, '_blank', 'noopener');
          resolve();
        },
      });
    });
  }

  /* ---------- helpers ---------- */
  /** Text body of a message, hiding the auto-generated "📎 filename" caption of file messages. */
  displayText(msg: ChatMessage): string {
    const text = msg.message ?? '';
    if (msg.hasAttachment && msg.fileName && text.trim() === `📎 ${msg.fileName}`) return '';
    return text;
  }

  previewText(msg: ChatMessage): string {
    if (msg.hasAttachment) {
      const kind = fileKind(msg.fileType, msg.fileName);
      const label = kind === 'image' ? 'Photo' : kind === 'video' ? 'Video' : kind === 'audio' ? 'Audio' : msg.fileName || 'File';
      return this.displayText(msg) || label;
    }
    return msg.message ?? '';
  }

  private notifyDesktop(msg: ChatMessage) {
    if (!this.prefs.notifications() || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (!document.hidden) return;
    try {
      const n = new Notification(msg.sender, { body: this.previewText(msg), tag: `chat-${msg.sender}` });
      n.onclick = () => {
        window.focus();
        this.select(msg.sender);
        n.close();
      };
    } catch { /* some browsers only allow notifications from a service worker */ }
  }

  private errorText(err: HttpErrorResponse): string {
    if (err.status === 0) return "Couldn't reach the server. Check your connection.";
    if (typeof err.error === 'string' && err.error.length < 200) return err.error;
    if (err.error?.error) return String(err.error.error);
    return err.message || 'Something went wrong.';
  }

  private scopedKey(key: string) {
    return `${key}:${this.me()}`;
  }

  private loadReadMarks(): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(this.scopedKey('chat-mate-read')) || '{}');
    } catch {
      return {};
    }
  }

  private saveReadMarks() {
    try {
      localStorage.setItem(this.scopedKey('chat-mate-read'), JSON.stringify(this.readMarks));
    } catch { /* ignore */ }
  }
}
