import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class OnlineUsersService {
  private onlineUsersSubject = new BehaviorSubject<string[]>(['bob', 'alice', 'charlie']);
  public onlineUsers$ = this.onlineUsersSubject.asObservable();

  constructor() {}

  getOnlineUsers(): string[] {
    return this.onlineUsersSubject.value;
  }

  addUser(username: string) {
    const currentUsers = this.onlineUsersSubject.value;
    if (!currentUsers.includes(username)) {
      this.onlineUsersSubject.next([...currentUsers, username]);
    }
  }

  removeUser(username: string) {
    const currentUsers = this.onlineUsersSubject.value;
    this.onlineUsersSubject.next(currentUsers.filter(user => user !== username));
  }
}
