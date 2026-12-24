import { Injectable, signal } from '@angular/core';
import { IconName } from '../shared/icon.component';

export type ToastKind = 'info' | 'success' | 'error' | 'message';

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  body?: string;
  /** Username shown as an avatar (for message toasts). */
  avatar?: string;
  icon?: IconName;
  action?: { label: string; run: () => void };
  /** Clicking the toast itself. */
  onClick?: () => void;
  duration: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;
  private timers = new Map<number, ReturnType<typeof setTimeout>>();

  show(toast: Omit<Toast, 'id' | 'duration'> & { duration?: number }): number {
    const id = this.nextId++;
    const t: Toast = { duration: 4200, ...toast, id };
    // Keep the stack short — oldest leaves first.
    this.toasts.update(list => [...list.slice(-3), t]);
    if (t.duration > 0) this.schedule(id, t.duration);
    return id;
  }

  success(title: string, body?: string) {
    return this.show({ kind: 'success', title, body, icon: 'checkCircle' });
  }

  error(title: string, body?: string, action?: Toast['action']) {
    return this.show({ kind: 'error', title, body, icon: 'alert', action, duration: 6500 });
  }

  info(title: string, body?: string) {
    return this.show({ kind: 'info', title, body, icon: 'info' });
  }

  dismiss(id: number) {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.toasts.update(list => list.filter(t => t.id !== id));
  }

  /** Pause auto-dismiss while hovered. */
  hold(id: number) {
    clearTimeout(this.timers.get(id));
  }

  release(id: number) {
    const t = this.toasts().find(x => x.id === id);
    if (t && t.duration > 0) this.schedule(id, 2200);
  }

  private schedule(id: number, ms: number) {
    clearTimeout(this.timers.get(id));
    this.timers.set(id, setTimeout(() => this.dismiss(id), ms));
  }
}
