import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { Toast, ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-host',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent],
  template: `
    <div class="stack" aria-live="polite" aria-relevant="additions">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [attr.data-kind]="t.kind" role="status"
          [class.clickable]="!!t.onClick"
          (mouseenter)="toasts.hold(t.id)" (mouseleave)="toasts.release(t.id)"
          (click)="activate(t)"
          animate.enter="toast-in" animate.leave="toast-out">
          @if (t.avatar) {
            <app-avatar [name]="t.avatar" [size]="36" />
          } @else if (t.icon) {
            <span class="icon"><app-icon [name]="t.icon" [size]="20" /></span>
          }
          <div class="text">
            <b>{{ t.title }}</b>
            @if (t.body) { <span>{{ t.body }}</span> }
          </div>
          @if (t.action) {
            <button class="action" (click)="run(t, $event)">{{ t.action.label }}</button>
          }
          <button class="close" (click)="dismiss(t, $event)" aria-label="Dismiss"><app-icon name="x" [size]="15" /></button>
          @if (t.duration > 0) {
            <span class="timer" [style.animation-duration.ms]="t.duration"></span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      top: calc(var(--space-4) + env(safe-area-inset-top));
      right: var(--space-4);
      z-index: var(--z-toast);
      pointer-events: none;
    }
    .stack { display: flex; flex-direction: column; gap: var(--space-2); align-items: flex-end; }
    .toast {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--space-3);
      width: 360px;
      max-width: calc(100vw - 32px);
      padding: var(--space-3) var(--space-2) var(--space-3) var(--space-3);
      overflow: hidden;
      border-radius: var(--radius-lg);
      background: var(--surface-1);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-lg);
      pointer-events: auto;
      --avatar-ring: var(--surface-1);
    }
    .toast.clickable { cursor: pointer; }
    .toast-in { animation: toast-in var(--dur-4) var(--ease-spring) both; }
    .toast-out { animation: toast-out var(--dur-2) var(--ease-out) both; }
    @keyframes toast-in { from { opacity: 0; transform: translateX(24px) scale(0.96); } to { opacity: 1; transform: none; } }
    @keyframes toast-out { to { opacity: 0; transform: translateX(16px) scale(0.97); } }
    .icon {
      display: grid; place-items: center; width: 36px; height: 36px; flex: none;
      border-radius: var(--radius-md); background: var(--accent-soft); color: var(--accent-text);
    }
    [data-kind='error'] .icon { background: var(--danger-soft); color: var(--danger); }
    [data-kind='success'] .icon { background: color-mix(in srgb, var(--online) 14%, transparent); color: var(--online); }
    .text { display: grid; flex: 1; min-width: 0; line-height: 1.35; }
    .text b { font-size: var(--text-sm); font-weight: var(--weight-semibold); }
    .text span {
      font-size: var(--text-sm); color: var(--text-secondary);
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .action {
      flex: none; height: 30px; padding: 0 12px; border-radius: var(--radius-sm);
      background: var(--accent-soft); color: var(--accent-text);
      font-size: var(--text-xs); font-weight: var(--weight-semibold);
      transition: background-color var(--dur-2);
    }
    .action:hover { background: var(--accent-soft-2); }
    .close {
      display: grid; place-items: center; width: 26px; height: 26px; flex: none; border-radius: var(--radius-sm);
      color: var(--text-tertiary); align-self: flex-start;
      transition: background-color var(--dur-2), color var(--dur-2);
    }
    .close:hover { background: var(--surface-2); color: var(--text-primary); }
    .timer {
      position: absolute; left: 0; bottom: 0; height: 2px; width: 100%;
      background: var(--accent); opacity: 0.5; transform-origin: left;
      animation: timer linear forwards;
    }
    [data-kind='error'] .timer { background: var(--danger); }
    .toast:hover .timer { animation-play-state: paused; }
    @keyframes timer { from { transform: scaleX(1); } to { transform: scaleX(0); } }
    @media (max-width: 640px) {
      :host { left: var(--space-3); right: var(--space-3); top: calc(var(--space-3) + env(safe-area-inset-top)); }
      .stack { align-items: stretch; }
      .toast { width: auto; max-width: none; }
      @keyframes toast-in { from { opacity: 0; transform: translateY(-16px) scale(0.97); } to { opacity: 1; transform: none; } }
    }
  `,
})
export class ToastHostComponent {
  protected readonly toasts = inject(ToastService);

  protected activate(t: Toast) {
    if (!t.onClick) return;
    t.onClick();
    this.toasts.dismiss(t.id);
  }

  protected run(t: Toast, e: Event) {
    e.stopPropagation();
    t.action?.run();
    this.toasts.dismiss(t.id);
  }

  protected dismiss(t: Toast, e: Event) {
    e.stopPropagation();
    this.toasts.dismiss(t.id);
  }
}
