import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, viewChild } from '@angular/core';
import { IconComponent } from '../../shared/icon.component';
import { ConfirmService } from '../../services/confirm.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (confirm.pending(); as p) {
      <div class="scrim" (click)="confirm.settle(false)" animate.enter="anim-fade-in"></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-msg"
        animate.enter="dialog-in">
        <span class="icon" [class.danger]="p.danger"><app-icon [name]="p.danger ? 'trash' : 'info'" [size]="22" /></span>
        <h2 id="confirm-title">{{ p.title }}</h2>
        <p id="confirm-msg">{{ p.message }}</p>
        <div class="actions">
          <button class="btn" (click)="confirm.settle(false)">{{ p.cancelLabel || 'Cancel' }}</button>
          <button #ok class="btn" [class.btn-danger]="p.danger" [class.btn-primary]="!p.danger" (click)="confirm.settle(true)">
            {{ p.confirmLabel || 'Confirm' }}
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: var(--z-modal); display: grid; place-items: center; padding: var(--space-4); }
    .scrim { position: absolute; inset: 0; background: var(--scrim); backdrop-filter: blur(4px); }
    .dialog {
      position: relative;
      width: min(400px, 100%);
      padding: var(--space-6);
      border-radius: var(--radius-xl);
      background: var(--surface-1);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-xl);
      text-align: center;
    }
    .dialog-in { animation: cm-pop-in var(--dur-3) var(--ease-spring) both; }
    .icon {
      display: inline-grid; place-items: center; width: 52px; height: 52px; margin-bottom: var(--space-4);
      border-radius: var(--radius-lg); background: var(--accent-soft); color: var(--accent-text);
    }
    .icon.danger { background: var(--danger-soft); color: var(--danger); }
    h2 { font-size: var(--text-lg); font-weight: var(--weight-semibold); }
    p { margin-top: var(--space-2); font-size: var(--text-sm); color: var(--text-secondary); }
    .actions { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin-top: var(--space-6); }
  `,
})
export class ConfirmDialogComponent implements AfterViewInit {
  protected readonly confirm = inject(ConfirmService);
  private readonly ok = viewChild<ElementRef<HTMLButtonElement>>('ok');

  ngAfterViewInit() {
    this.ok()?.nativeElement.focus();
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent) {
    if (!this.confirm.pending()) return;
    // Enter is handled natively by whichever button has focus (the confirm button by default).
    if (e.key === 'Escape') this.confirm.settle(false);
  }
}
