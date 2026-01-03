import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { WebSocketService } from './websocket.service';
import { KeycloakService } from './keycloak.service';
import { HttpClient, HttpHeaders } from '@angular/common/http';

export interface UserStatus {
  [username: string]: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class UserPresenceService {
  private usersSubject = new BehaviorSubject<UserStatus>({});
  public users$ = this.usersSubject.asObservable();
  private onlineUsersSubject = new BehaviorSubject<string[]>([]);
  public onlineUsers$ = this.onlineUsersSubject.asObservable();

  private get baseUrl(): string {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8081/api/users';
    } else {
      return 'http://' + hostname + ':8081/api/users';
    }
  }

  constructor(
    private wsService: WebSocketService,
    private keycloakService: KeycloakService,
    private http: HttpClient
  ) {
    this.setupWebSocketListeners();
  }

  private setupWebSocketListeners() {
    // Listen for user presence updates
    this.wsService.onlineUsersUpdate$.subscribe(users => {
      this.updateUsers(users);
    });
  }

  initialize(): void {
    // Send online status when connecting
    this.sendOnlineStatus();

    // Fetch all users initially
    this.fetchAllUsers();

    // Listen for connection to send presence
    setTimeout(() => {
      this.sendOnlineStatus();
    }, 1000);
  }

  private getAuthHeaders(): HttpHeaders {
    const token = this.keycloakService.getToken();
    if (!token) {
      throw new Error('No authentication token available');
    }
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
  }

  fetchAllUsers(): void {
    this.http.get<UserStatus>(`${this.baseUrl}/all`, {
      headers: this.getAuthHeaders()
    }).subscribe({
      next: (users) => {
        this.usersSubject.next(users);
        this.updateOnlineUsers(users);
      },
      error: (error) => {
        console.error('Failed to fetch users:', error);
      }
    });
  }

  sendOnlineStatus(): void {
    const username = this.keycloakService.getUsername();
    if (username && this.wsService.stompClient?.active) {
      this.wsService.stompClient.publish({
        destination: '/app/user.online',
        headers: { username: username }
      });
    }
  }

  sendOfflineStatus(): void {
    const username = this.keycloakService.getUsername();
    if (username && this.wsService.stompClient?.active) {
      this.wsService.stompClient.publish({
        destination: '/app/user.offline',
        headers: { username: username }
      });
    }
  }

  private updateUsers(users: UserStatus): void {
    this.usersSubject.next(users);
    this.updateOnlineUsers(users);
  }

  private updateOnlineUsers(users: UserStatus): void {
    const onlineUsers = Object.entries(users)
      .filter(([_, isOnline]) => isOnline)
      .map(([username, _]) => username);
    this.onlineUsersSubject.next(onlineUsers);
  }

  getUsers(): UserStatus {
    return this.usersSubject.value;
  }

  getOnlineUsers(): string[] {
    return this.onlineUsersSubject.value;
  }

  isUserOnline(username: string): boolean {
    return this.getUsers()[username] || false;
  }
}
