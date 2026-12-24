import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/** Chat Mate brand mark: two interlocking speech bubbles on a lagoon tile. */
@Component({
  selector: 'app-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size()', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 40 40" fill="none">
      <defs>
        <linearGradient [attr.id]="gradientId" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop stop-color="#2fd0b8" />
          <stop offset="1" stop-color="#0b7a6b" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" [attr.fill]="'url(#' + gradientId + ')'" />
      <path d="M11 13.5A4.5 4.5 0 0 1 15.5 9h9a4.5 4.5 0 0 1 4.5 4.5v5a4.5 4.5 0 0 1-4.5 4.5H18l-4.2 3.3c-.6.5-1.5 0-1.4-.7l.4-2.9A4.5 4.5 0 0 1 11 18.5v-5Z" fill="#fff" />
      <path d="M31.5 17.6v4.4a4 4 0 0 1-1.6 3.2l.3 2.4c.1.6-.6 1-1.1.6L25.6 26H20a3 3 0 0 1-2.4-1.2" stroke="#fff" stroke-opacity=".62" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="16.3" cy="16" r="1.35" fill="#0e8a79" />
      <circle cx="20" cy="16" r="1.35" fill="#0e8a79" />
      <circle cx="23.7" cy="16" r="1.35" fill="#0e8a79" />
    </svg>
  `,
  styles: `
    :host { display: inline-flex; flex: none; filter: drop-shadow(0 6px 14px rgba(14, 138, 121, 0.28)); }
    svg { width: 100%; height: 100%; }
  `,
})
export class LogoComponent {
  readonly size = input(36);
  /** Unique per instance: a shared id would resolve to the first (possibly hidden) logo on the page. */
  protected readonly gradientId = `cm-logo-g-${nextId++}`;
}
