import {
  ChangeDetectionStrategy, Component, ElementRef, effect, input, output, signal, viewChild,
} from '@angular/core';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { Conversation } from '../../services/chat-store.service';

@Component({
  selector: 'app-chat-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent],
  template: `
    <header class="header">
      <button class="icon-btn back" (click)="back.emit()" aria-label="Back to conversations">
        <app-icon name="chevronLeft" [size]="24" />
      </button>

      @if (!searching()) {
        <button class="who" (click)="togglePanel.emit()" [attr.aria-label]="'View ' + conversation().username + ' details'"
          animate.enter="anim-fade-in">
          <app-avatar [name]="conversation().username" [size]="40" [presence]="conversation().online" />
          <span class="who-text">
            <b>{{ conversation().username }}</b>
            <span class="status" [class.online]="conversation().online" [class.typing]="conversation().typing">
              @if (conversation().typing) { typing… } @else { {{ conversation().online ? 'Online' : 'Offline' }} }
            </span>
          </span>
        </button>

        <div class="actions" animate.enter="anim-fade-in">
          <button class="icon-btn" (click)="openSearch()" data-tip="Search messages" aria-label="Search in conversation">
            <app-icon name="search" [size]="19" />
          </button>
          <button class="icon-btn" [class.is-active]="panelOpen()" (click)="togglePanel.emit()" data-tip="Details" data-tip-pos="end"
            aria-label="Toggle conversation details" [attr.aria-pressed]="panelOpen()">
            <app-icon name="info" [size]="20" />
          </button>
        </div>
      } @else {
        <div class="search" animate.enter="search-in">
          <label class="field">
            <app-icon name="search" [size]="17" />
            <input #searchInput type="search" placeholder="Search this conversation" aria-label="Search this conversation"
              [value]="query()" (input)="setQuery(searchInput.value)" (keydown)="onSearchKey($event)" />
            @if (query()) {
              <span class="count" aria-live="polite">{{ matchCount() ? (matchIndex() + 1) + ' of ' + matchCount() : 'No results' }}</span>
            }
          </label>
          <button class="icon-btn" (click)="prev.emit()" [disabled]="!matchCount()" aria-label="Previous match" data-tip="Previous">
            <app-icon name="chevronDown" [size]="20" class="up" />
          </button>
          <button class="icon-btn" (click)="next.emit()" [disabled]="!matchCount()" aria-label="Next match" data-tip="Next">
            <app-icon name="chevronDown" [size]="20" />
          </button>
          <button class="icon-btn" (click)="closeSearch()" aria-label="Close search" data-tip="Close" data-tip-pos="end">
            <app-icon name="x" [size]="19" />
          </button>
        </div>
      }
    </header>
  `,
  styles: `
    :host { display: block; flex: none; position: relative; z-index: 5; }
    .header {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: var(--header-height);
      padding: 0 var(--space-4) 0 var(--space-3);
      background: var(--surface-overlay);
      backdrop-filter: blur(16px) saturate(1.5);
      border-bottom: 1px solid var(--border-subtle);
    }
    .back { display: none; margin-left: -4px; }
    .who {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      flex: 1;
      min-width: 0;
      padding: 4px 10px 4px 4px;
      border-radius: var(--radius-full);
      text-align: left;
      --avatar-ring: var(--surface-1);
      transition: background-color var(--dur-2);
    }
    .who:hover { background: var(--surface-2); --avatar-ring: var(--surface-2); }
    .who-text { display: grid; min-width: 0; line-height: 1.25; }
    .who-text b {
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-size: var(--text-md); font-weight: var(--weight-semibold);
    }
    .status { font-size: var(--text-xs); color: var(--text-tertiary); transition: color var(--dur-2); }
    .status.online { color: var(--online); }
    .status.typing { color: var(--accent-text); font-weight: var(--weight-medium); }
    .actions { display: flex; gap: 2px; }
    .search { display: flex; align-items: center; gap: 2px; flex: 1; min-width: 0; }
    .search .field { flex: 1; min-width: 0; margin-right: var(--space-1); }
    .search input::-webkit-search-cancel-button { display: none; }
    .count { flex: none; font-size: var(--text-xs); color: var(--text-tertiary); font-variant-numeric: tabular-nums; }
    .up { transform: rotate(180deg); }
    .search-in { animation: search-in var(--dur-3) var(--ease-out) both; }
    @keyframes search-in { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: none; } }
    @media (max-width: 760px) {
      .back { display: inline-grid; }
      .header { padding: 0 var(--space-2); }
    }
  `,
})
export class ChatHeaderComponent {
  readonly conversation = input.required<Conversation>();
  readonly panelOpen = input(false);
  readonly matchCount = input(0);
  readonly matchIndex = input(0);

  readonly back = output<void>();
  readonly togglePanel = output<void>();
  readonly queryChange = output<string>();
  readonly next = output<void>();
  readonly prev = output<void>();

  protected readonly searching = signal(false);
  protected readonly query = signal('');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  constructor() {
    effect(() => {
      if (this.searching()) queueMicrotask(() => this.searchInput()?.nativeElement.focus());
    });
  }

  openSearch() {
    this.searching.set(true);
  }

  protected closeSearch() {
    this.searching.set(false);
    this.setQuery('');
  }

  protected setQuery(q: string) {
    this.query.set(q);
    this.queryChange.emit(q);
  }

  protected onSearchKey(e: KeyboardEvent) {
    if (e.key === 'Escape') this.closeSearch();
    else if (e.key === 'Enter') (e.shiftKey ? this.prev : this.next).emit();
  }
}
