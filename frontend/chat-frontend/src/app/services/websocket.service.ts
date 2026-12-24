import { Injectable, NgZone, signal } from '@angular/core';
import SockJS from 'sockjs-client';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { Subject } from 'rxjs';
import { ChatMessage } from './message';
import { KeycloakService } from './keycloak.service';

export interface TypingEvent {
  sender: string;
  receiver: string;
  typing: boolean;
}

export interface UserStatus {
  [username: string]: boolean;
}

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting';

@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  stompClient!: Client;

  private messagesSubject = new Subject<ChatMessage>();
  public messages$ = this.messagesSubject.asObservable();

  private typingSubject = new Subject<TypingEvent>();
  public typing$ = this.typingSubject.asObservable();

  /** Full list of known (registered) users, broadcast whenever someone comes online. */
  private userListSubject = new Subject<string[]>();
  public userList$ = this.userListSubject.asObservable();

  private userOfflineSubject = new Subject<string>();
  public userOffline$ = this.userOfflineSubject.asObservable();

  private deletedSubject = new Subject<number>();
  public deleted$ = this.deletedSubject.asObservable();

  /** Emits every time the STOMP session is (re-)established. */
  private connectedSubject = new Subject<void>();
  public connected$ = this.connectedSubject.asObservable();

  readonly state = signal<ConnectionState>('idle');

  private subscriptions: StompSubscription[] = [];
  private hasConnectedOnce = false;

  private get websocketUrl(): string {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8081/ws-chat';
    } else {
      return 'http://' + hostname + ':8081/ws-chat';
    }
  }

  constructor(private keycloakService: KeycloakService, private zone: NgZone) {}

  connect() {
    if (this.stompClient?.active) return;
    this.state.set('connecting');

    this.stompClient = new Client({
      brokerURL: undefined,
      // A fresh SockJS socket per attempt so automatic reconnects work.
      webSocketFactory: () => new SockJS(this.websocketUrl) as WebSocket,
      reconnectDelay: 4000,
      connectHeaders: {
        username: this.keycloakService.getUsername() || 'unknown'
      },
      debug: () => {}
    });

    this.stompClient.onConnect = () => this.zone.run(() => {
      this.hasConnectedOnce = true;
      this.state.set('connected');
      this.subscriptions.forEach(s => {
        try { s.unsubscribe(); } catch { /* connection already gone */ }
      });
      this.subscriptions = [
        this.stompClient.subscribe('/topic/messages', (msg: IMessage) =>
          this.emit(() => this.messagesSubject.next(JSON.parse(msg.body) as ChatMessage))),

        this.stompClient.subscribe('/topic/typing', (msg: IMessage) =>
          this.emit(() => this.typingSubject.next(JSON.parse(msg.body) as TypingEvent))),

        this.stompClient.subscribe('/topic/users.online', (msg: IMessage) =>
          this.emit(() => this.userListSubject.next(JSON.parse(msg.body) as string[]))),

        this.stompClient.subscribe('/topic/users.offline', (msg: IMessage) =>
          this.emit(() => {
            // Backend sends a raw string; tolerate both JSON-quoted and bare bodies.
            let name: string;
            try { name = JSON.parse(msg.body); } catch { name = msg.body; }
            if (name) this.userOfflineSubject.next(name);
          })),

        this.stompClient.subscribe('/topic/messages.deleted', (msg: IMessage) =>
          this.emit(() => this.deletedSubject.next(Number(JSON.parse(msg.body))))),
      ];

      this.sendUserOnline();
      this.connectedSubject.next();
    });

    this.stompClient.onWebSocketClose = () => this.zone.run(() => {
      if (this.stompClient?.active) {
        this.state.set(this.hasConnectedOnce ? 'reconnecting' : 'connecting');
      }
    });

    this.stompClient.onStompError = (frame) => {
      console.error('WebSocket error:', frame.headers['message']);
    };

    this.stompClient.activate();
  }

  private emit(fn: () => void) {
    this.zone.run(() => {
      try {
        fn();
      } catch (error) {
        console.error('Failed to handle WebSocket frame:', error);
      }
    });
  }

  get isConnected(): boolean {
    return !!this.stompClient?.connected;
  }

  sendUserOnline() {
    const username = this.keycloakService.getUsername();
    if (username && this.stompClient?.connected) {
      this.stompClient.publish({
        destination: '/app/user.online',
        headers: { username: username }
      });
    }
  }

  sendUserOffline() {
    const username = this.keycloakService.getUsername();
    if (username && this.stompClient?.connected) {
      this.stompClient.publish({
        destination: '/app/user.offline',
        headers: { username: username }
      });
    }
  }

  /** Returns false when the message could not be handed to the socket. */
  sendMessage(msg: ChatMessage): boolean {
    if (!this.stompClient?.connected) {
      console.warn('WebSocket not connected!');
      return false;
    }
    try {
      this.stompClient.publish({
        destination: '/app/sendMessage',
        body: JSON.stringify(msg)
      });
      return true;
    } catch (err) {
      console.error('WebSocket send failed:', err);
      return false;
    }
  }

  sendTypingEvent(typingEvent: TypingEvent) {
    if (!this.stompClient?.connected) return;
    try {
      this.stompClient.publish({
        destination: '/app/typing',
        body: JSON.stringify(typingEvent)
      });
    } catch (err) {
      console.error('WebSocket typing event failed:', err);
    }
  }

  /** Tells every client that a message was deleted (uses the existing /app/deleteMessage relay). */
  broadcastDeleted(messageId: number) {
    if (!this.stompClient?.connected) return;
    this.stompClient.publish({
      destination: '/app/deleteMessage',
      body: JSON.stringify(messageId)
    });
  }

  disconnect() {
    this.sendUserOffline();
    if (this.stompClient) {
      this.stompClient.deactivate();
    }
    this.state.set('idle');
  }
}
