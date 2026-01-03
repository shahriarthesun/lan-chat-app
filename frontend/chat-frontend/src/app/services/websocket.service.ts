import { Injectable } from '@angular/core';
import SockJS from 'sockjs-client';
import { Client, Message } from '@stomp/stompjs';
import { BehaviorSubject, Subject } from 'rxjs';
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

@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  stompClient!: Client;
  private messagesSubject = new Subject<ChatMessage>();
  public messages$ = this.messagesSubject.asObservable();
  private typingSubject = new Subject<TypingEvent>();
  public typing$ = this.typingSubject.asObservable();
  private onlineUsersUpdateSubject = new BehaviorSubject<UserStatus>({});
  public onlineUsersUpdate$ = this.onlineUsersUpdateSubject.asObservable();

  private get websocketUrl(): string {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8081/ws-chat';
    } else {
      return 'http://' + hostname + ':8081/ws-chat';
    }
  }

  constructor(private keycloakService: KeycloakService) {}

  connect() {
    console.log('🔌 Connecting to WebSocket:', this.websocketUrl);
    const socket = new SockJS(this.websocketUrl);

    this.stompClient = new Client({
      brokerURL: undefined,
      webSocketFactory: () => socket as WebSocket,
      reconnectDelay: 5000,
      connectHeaders: {
        username: this.keycloakService.getUsername() || 'unknown'
      },
      debug: (str: string) => {
        console.log('WebSocket debug:', str);
      }
    });

    this.stompClient.onConnect = () => {
      console.log('✅ WebSocket connected to:', this.websocketUrl);

      // Subscribe to messages
      this.stompClient.subscribe('/topic/messages', (msg: Message) => {
        const chat: ChatMessage = JSON.parse(msg.body);
        console.log('📨 Received message:', chat);
        this.messagesSubject.next(chat);
      });

      // Subscribe to typing events
      this.stompClient.subscribe('/topic/typing', (msg: Message) => {
        const typingEvent: TypingEvent = JSON.parse(msg.body);
        console.log('⌨️ Received typing event:', typingEvent);
        this.typingSubject.next(typingEvent);
      });

      // Subscribe to online users updates
      this.stompClient.subscribe('/topic/users.online', (msg: Message) => {
        try {
          const users: string[] = JSON.parse(msg.body);
          console.log('👥 Received user list:', users);
          // Convert to UserStatus format
          const userStatus: UserStatus = {};
          const currentUser = this.keycloakService.getUsername();
          users.forEach(user => {
            if (user !== currentUser) {
              userStatus[user] = true; // All users in this list are online
            }
          });
          this.onlineUsersUpdateSubject.next(userStatus);
        } catch (error) {
          console.error('Failed to parse user list:', error);
        }
      });

      // Subscribe to user offline notifications
      this.stompClient.subscribe('/topic/users.offline', (msg: Message) => {
        try {
          const username: string = JSON.parse(msg.body);
          console.log('👋 User went offline:', username);
          // Get current status from subject value
          const currentStatus = { ...this.onlineUsersUpdateSubject.value };
          delete currentStatus[username];
          this.onlineUsersUpdateSubject.next(currentStatus);
        } catch (error) {
          console.error('Failed to handle offline notification:', error);
        }
      });

      // Notify server that we're online
      setTimeout(() => {
        this.sendUserOnline();
      }, 500);
    };

    this.stompClient.onStompError = (frame) => {
      console.error('❌ WebSocket error:', frame.headers['message']);
      console.error('Full frame:', frame);
    };

    this.stompClient.activate();
  }

  sendUserOnline() {
    const username = this.keycloakService.getUsername();
    if (username && this.stompClient?.active) {
      this.stompClient.publish({
        destination: '/app/user.online',
        headers: { username: username }
      });
    }
  }

  sendUserOffline() {
    const username = this.keycloakService.getUsername();
    if (username && this.stompClient?.active) {
      this.stompClient.publish({
        destination: '/app/user.offline',
        headers: { username: username }
      });
    }
  }

  sendMessage(msg: ChatMessage) {
    try {
      if (!this.stompClient || !this.stompClient.active) {
        console.warn('WebSocket not connected!');
        return;
      }

      this.stompClient.publish({
        destination: '/app/sendMessage',
        body: JSON.stringify(msg)
      });
      console.log('📤 Sent message:', msg);
    } catch (err) {
      console.error('WebSocket send failed:', err);
    }
  }

  sendTypingEvent(typingEvent: TypingEvent) {
    try {
      if (!this.stompClient || !this.stompClient.active) {
        console.warn('WebSocket not connected!');
        return;
      }

      this.stompClient.publish({
        destination: '/app/typing',
        body: JSON.stringify(typingEvent)
      });
      console.log('⌨️ Sent typing event:', typingEvent);
    } catch (err) {
      console.error('WebSocket typing event failed:', err);
    }
  }

  disconnect() {
    this.sendUserOffline();
    if (this.stompClient) {
      this.stompClient.deactivate();
    }
  }
}
