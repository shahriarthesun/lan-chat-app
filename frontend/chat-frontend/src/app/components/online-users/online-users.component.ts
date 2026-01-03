import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserPresenceService } from '../../services/user-presence.service';
import { Subscription } from 'rxjs';



@Component({
  selector: 'app-online-users',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="online-users">
      <h3>Users ({{ onlineCount }}/{{ totalCount }})</h3>
      <div *ngFor="let user of userList"
           class="user-item"
           [class.active]="user.username === selectedUser"
           (click)="selectUser(user.username)">
        <span class="status-dot" [class.online]="user.online" [class.offline]="!user.online"></span>
        {{ user.username }}
        <span *ngIf="user.username === currentUser" class="you-badge">(You)</span>
      </div>
      <div *ngIf="userList.length === 0" class="no-users">
        Loading users...
      </div>
    </div>
  `,
    styles: [`
      .online-users {
        width: 200px;
        background: #f8f9fa;
        border-right: 1px solid #dee2e6;
        padding: 15px;
        height: 100%;
        overflow-y: auto;
        transition: all 0.3s ease;
      }

      h3 {
        margin: 0 0 15px 0;
        color: #333;
        font-size: 1.1em;
        font-weight: 600;
        transition: color 0.3s ease;
      }

      .user-item {
        padding: 10px;
        cursor: pointer;
        border-radius: 5px;
        margin-bottom: 5px;
        display: flex;
        align-items: center;
        transition: all 0.2s ease;
      }

      .user-item:hover {
        background: #e9ecef;
      }

      .user-item.active {
        background: #007bff;
        color: white;
      }

      .user-item.active .status-dot.online {
        background: #ffffff;
        box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3);
      }

      .status-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        margin-right: 10px;
        display: inline-block;
        transition: all 0.3s ease;
      }

      .status-dot.online {
        background: #28a745;
        box-shadow: 0 0 0 2px rgba(40, 167, 69, 0.2);
      }

      .status-dot.offline {
        background: #6c757d;
        box-shadow: 0 0 0 2px rgba(108, 117, 125, 0.2);
      }

      .you-badge {
        margin-left: auto;
        font-size: 0.8em;
        color: #6c757d;
        font-style: italic;
        transition: color 0.3s ease;
      }

      .user-item.active .you-badge {
        color: rgba(255, 255, 255, 0.8);
      }

      .no-users {
        color: #6c757d;
        font-style: italic;
        text-align: center;
        padding: 10px;
        transition: color 0.3s ease;
      }

      /* ===== DARK THEME STYLES ===== */
      :host-context(.dark-theme) .online-users {
        background: #2d2d2d !important;
        border-right-color: #444 !important;
      }

      :host-context(.dark-theme) h3 {
        color: #e0e0e0 !important;
      }

      :host-context(.dark-theme) .user-item {
        color: #e0e0e0 !important;
      }

      :host-context(.dark-theme) .user-item:hover {
        background: #3d3d3d !important;
      }

      :host-context(.dark-theme) .user-item.active {
        background: #1e88e5 !important;
        color: white !important;
      }

      :host-context(.dark-theme) .user-item.active .status-dot.online {
        background: #ffffff !important;
        box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3) !important;
      }

      :host-context(.dark-theme) .status-dot.online {
        background: #4caf50 !important;
        box-shadow: 0 0 0 2px rgba(76, 175, 80, 0.3) !important;
      }

      :host-context(.dark-theme) .status-dot.offline {
        background: #888 !important;
        box-shadow: 0 0 0 2px rgba(136, 136, 136, 0.3) !important;
      }

      :host-context(.dark-theme) .you-badge {
        color: #aaa !important;
      }

      :host-context(.dark-theme) .user-item.active .you-badge {
        color: rgba(255, 255, 255, 0.8) !important;
      }

      :host-context(.dark-theme) .no-users {
        color: #aaa !important;
      }
    `]
})
export class OnlineUsersComponent implements OnInit, OnDestroy {
  @Input() selectedUser: string = '';
  @Input() currentUser: string = '';
  @Output() userSelected = new EventEmitter<string>();

  userList: Array<{username: string, online: boolean}> = [];
  onlineCount: number = 0;
  totalCount: number = 0;
  private subscription!: Subscription;

  constructor(private userPresenceService: UserPresenceService) {}

  ngOnInit() {
    // Subscribe to user updates
    this.subscription = this.userPresenceService.users$.subscribe(users => {
      this.updateUserList(users);
    });
  }

  ngOnDestroy() {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }

  private updateUserList(users: { [username: string]: boolean }) {
    // Filter out current user
    const filteredUsers = Object.entries(users)
      .filter(([username]) => username !== this.currentUser)
      .map(([username, online]) => ({ username, online }));

    // Count statistics
    this.onlineCount = filteredUsers.filter(user => user.online).length;
    this.totalCount = filteredUsers.length;

    // Sort: online first, then alphabetically
    this.userList = filteredUsers.sort((a, b) => {
      if (a.online && !b.online) return -1;
      if (!a.online && b.online) return 1;
      return a.username.localeCompare(b.username);
    });
  }

  selectUser(user: string) {
    if (user !== this.currentUser) {
      this.userSelected.emit(user);
    }
  }
}
