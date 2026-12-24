import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';

const CATEGORIES = [
  {
    id: 'smileys', label: 'Smileys', icon: '😀',
    emojis: '😀 😃 😄 😁 😆 😅 😂 🤣 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😜 🤪 😝 🤗 🤭 🤫 🤔 🤐 😐 😑 😶 😏 😒 🙄 😬 😌 😔 😴 😷 🤒 🥵 🥶 😎 🤓 🧐 😕 😟 🙁 😮 😲 🥺 😢 😭 😱 😤 😡 🤯 😳 🥳 🤠 😈 💀 👻 🤖',
  },
  {
    id: 'gestures', label: 'People & gestures', icon: '👋',
    emojis: '👋 🤚 ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 💪 🫶 👀 🧠 🙋 🤷 🤦 🙆 🙅 💁 🧑‍💻',
  },
  {
    id: 'hearts', label: 'Hearts & symbols', icon: '❤️',
    emojis: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 💕 💞 💓 💗 💖 💘 💯 ✨ ⭐ 🌟 💫 🔥 💥 ⚡ ✅ ❌ ❗ ❓ 💬 💭 🎉 🎊 🏆 🥇 🎯',
  },
  {
    id: 'objects', label: 'Objects & activities', icon: '💡',
    emojis: '💡 💻 🖥️ ⌨️ 🖱️ 📱 📎 📌 📁 📂 📄 📊 📈 📅 ⏰ ⏳ 🔒 🔑 🛠️ ⚙️ 🧪 📚 ✏️ 📝 📦 🚀 ✈️ 🏠 ☕ 🍕 🍔 🍩 🍿 🎮 🎧 🎵 📷 🎬 ⚽ 🏀',
  },
  {
    id: 'nature', label: 'Nature', icon: '🌿',
    emojis: '🌞 🌝 🌙 ⛅ 🌧️ ⛈️ ❄️ 🌈 🌊 🌸 🌷 🌹 🌻 🌿 🍀 🍁 🌵 🌴 🐶 🐱 🦊 🐻 🐼 🐨 🐯 🦁 🐸 🐵 🐧 🐦 🦋 🐢 🐙 🦄',
  },
].map(c => ({ ...c, list: c.emojis.split(' ') }));

@Component({
  selector: 'app-emoji-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tabs" role="tablist">
      @for (c of categories; track c.id) {
        <button role="tab" [class.on]="active() === c.id" [attr.aria-selected]="active() === c.id"
          [attr.aria-label]="c.label" [title]="c.label" (click)="active.set(c.id)">{{ c.icon }}</button>
      }
    </div>
    @for (c of categories; track c.id) {
      @if (active() === c.id) {
        <div class="label">{{ c.label }}</div>
        <div class="grid" animate.enter="grid-in">
          @for (e of c.list; track $index) {
            <button (click)="pick.emit(e)" [attr.aria-label]="e">{{ e }}</button>
          }
        </div>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      width: 336px;
      max-width: calc(100vw - 24px);
      padding: var(--space-2);
      background: var(--surface-1);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-xl);
    }
    .tabs {
      display: flex;
      gap: 2px;
      padding-bottom: var(--space-2);
      border-bottom: 1px solid var(--border-subtle);
    }
    .tabs button {
      flex: 1;
      height: 34px;
      border-radius: var(--radius-sm);
      font-size: 18px;
      filter: grayscale(0.7);
      opacity: 0.7;
      transition: background-color var(--dur-2), filter var(--dur-2), opacity var(--dur-2);
    }
    .tabs button:hover { background: var(--surface-2); opacity: 1; }
    .tabs button.on { background: var(--accent-soft); filter: none; opacity: 1; }
    .label {
      padding: var(--space-2) var(--space-2) var(--space-1);
      font-size: var(--text-2xs);
      font-weight: var(--weight-semibold);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--text-tertiary);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      max-height: 220px;
      overflow-y: auto;
    }
    .grid button {
      aspect-ratio: 1;
      border-radius: var(--radius-sm);
      font-size: 22px;
      line-height: 1;
      transition: background-color var(--dur-1), transform var(--dur-2) var(--ease-spring);
    }
    .grid button:hover { background: var(--surface-2); transform: scale(1.18); }
    .grid button:active { transform: scale(0.95); }
    .grid-in { animation: cm-fade-in var(--dur-2) var(--ease-out) both; }
  `,
})
export class EmojiPickerComponent {
  readonly pick = output<string>();
  protected readonly categories = CATEGORIES;
  protected readonly active = signal(CATEGORIES[0].id);
}
