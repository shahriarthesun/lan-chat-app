import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { WebSocketService } from './websocket.service';
import { KeycloakService } from './keycloak.service';
import { HttpClient, HttpHeaders } from '@angular/common/http';

export interface UserStatus {
  [username: string]: boolean;
}

/**
 * Tracks which users exist and which are online.
 *
 * The backend broadcasts the full list of *registered* users on `/topic/users.online`
 * (not only the online ones), so the online state is resolved through `GET /api/users/online`.
 */
@Injectable({
  providedIn: 'root'
})
export class UserPresenceService {
  private usersSubject = new BehaviorSubject<UserStatus>({});
  public users$ = this.usersSubject.asObservable();
  private onlineUsersSubject = new BehaviorSubject<string[]>([]);
  public onlineUsers$ = this.onlineUsersSubject.asObservable();

  /** True once the first user list has been received (drives loading states). */
  private loadedSubject = new BehaviorSubject<boolean>(false);
  public loaded$ = this.loadedSubject.asObservable();

  private initialized = false;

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
    this.wsService.userList$.subscribe(users => {
      const next: UserStatus = {};
      const current = this.usersSubject.value;
      users.forEach(u => (next[u] = current[u] ?? false));
      // Keep users we already know about (e.g. from /all) that the broadcast omitted.
      Object.keys(current).forEach(u => {
        if (!(u in next)) next[u] = current[u];
      });
      this.updateUsers(next);
      this.refreshOnlineStatus();
    });

    this.wsService.userOffline$.subscribe(username => {
      const current = this.usersSubject.value;
      if (username in current) {
        this.updateUsers({ ...current, [username]: false });
      }
    });

    // After a reconnect, statuses may be stale.
    this.wsService.connected$.subscribe(() => {
      if (this.initialized) this.refreshOnlineStatus();
    });
  }

  initialize(): void {
    this.initialized = true;
    this.fetchAllUsers();
  }

  private getAuthHeaders(): HttpHeaders {
    const token = this.keycloakService.getToken();
    return new HttpHeaders({
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      'Content-Type': 'application/json'
    });
  }

  fetchAllUsers(): void {
    this.http.get<UserStatus>(`${this.baseUrl}/all`, {
      headers: this.getAuthHeaders()
    }).subscribe({
      next: (users) => {
        this.updateUsers({ ...this.usersSubject.value, ...users });
      },
      error: (error) => {
        console.error('Failed to fetch users:', error);
        this.loadedSubject.next(true);
      }
    });
  }

  /** Resolves online/offline for every known user from the backend's online set. */
  refreshOnlineStatus(): void {
    this.http.get<Record<string, string>>(`${this.baseUrl}/online`, {
      headers: this.getAuthHeaders()
    }).subscribe({
      next: (online) => {
        const next: UserStatus = {};
        const current = this.usersSubject.value;
        Object.keys(current).forEach(u => (next[u] = u in online));
        Object.keys(online).forEach(u => (next[u] = true));
        this.updateUsers(next);
      },
      error: (error) => console.error('Failed to fetch online users:', error)
    });
  }

  sendOnlineStatus(): void {
    this.wsService.sendUserOnline();
  }

  sendOfflineStatus(): void {
    this.wsService.sendUserOffline();
  }

  private updateUsers(users: UserStatus): void {
    const me = this.keycloakService.getUsername();
    if (me) delete users[me];
    this.usersSubject.next(users);
    this.updateOnlineUsers(users);
    if (!this.loadedSubject.value) this.loadedSubject.next(true);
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
