import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { avatarHue, initials } from './utils';

@Component({
  selector: 'app-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--size.px]': 'size()',
    '[style.--hue]': 'hue()',
    '[attr.title]': 'name()',
  },
  template: `
    <span class="face">{{ letters() }}</span>
    @if (presence() !== null) {
      <span class="presence" [class.online]="presence()" [attr.aria-label]="presence() ? 'Online' : 'Offline'"></span>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: inline-grid;
      place-items: center;
      flex: none;
      width: var(--size);
      height: var(--size);
    }
    .face {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      font-size: calc(var(--size) * 0.38);
      font-weight: 650;
      letter-spacing: 0.02em;
      color: hsl(var(--hue) 62% 30%);
      background: linear-gradient(145deg, hsl(var(--hue) 75% 90%), hsl(var(--hue) 62% 80%));
      box-shadow: inset 0 0 0 1px hsl(var(--hue) 40% 50% / 0.12);
      user-select: none;
    }
    :host-context([data-theme='dark']) .face {
      color: hsl(var(--hue) 85% 86%);
      background: linear-gradient(145deg, hsl(var(--hue) 38% 30%), hsl(var(--hue) 42% 22%));
      box-shadow: inset 0 0 0 1px hsl(var(--hue) 60% 70% / 0.12);
    }
    .presence {
      position: absolute;
      right: 0;
      bottom: 0;
      width: max(10px, calc(var(--size) * 0.28));
      height: max(10px, calc(var(--size) * 0.28));
      border-radius: 50%;
      background: var(--text-tertiary);
      border: 2.5px solid var(--avatar-ring, var(--surface-1));
      transition: background-color var(--dur-3) var(--ease-out), transform var(--dur-3) var(--ease-spring);
      transform: scale(0.85);
    }
    .presence.online {
      background: var(--online);
      transform: scale(1);
    }
  `,
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly size = input(40);
  /** true = online, false = offline, null = hide indicator */
  readonly presence = input<boolean | null>(null);

  protected readonly letters = computed(() => initials(this.name()));
  protected readonly hue = computed(() => avatarHue(this.name()));
}
