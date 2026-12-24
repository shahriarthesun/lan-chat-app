import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { IconComponent } from '../../shared/icon.component';
import { FILE_KIND_META, fileExtension, formatFileSize } from '../../shared/utils';
import { MessageItem } from './message-items';
import { ChatMessage } from '../../services/message';

@Component({
  selector: 'app-message-bubble',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  templateUrl: './message-bubble.component.html',
  styleUrl: './message-bubble.component.css',
  host: {
    '[class.out]': 'item().out',
    '[class.first]': 'item().first',
    '[class.last]': 'item().last',
    '[class.match]': 'item().match',
    '[class.current]': 'current()',
    '[class.actions-open]': 'actionsOpen()',
  },
})
export class MessageBubbleComponent {
  readonly item = input.required<MessageItem>();
  readonly fileUrl = input('');
  readonly current = input(false);
  readonly canDelete = input(false);

  readonly open = output<ChatMessage>();
  readonly download = output<ChatMessage>();
  readonly remove = output<ChatMessage>();
  readonly copy = output<string>();

  protected readonly imageLoaded = signal(false);
  protected readonly imageFailed = signal(false);
  protected readonly actionsOpen = signal(false);

  protected readonly meta = computed(() => {
    const kind = this.item().kind;
    return kind ? FILE_KIND_META[kind] : null;
  });

  protected readonly ext = computed(() => fileExtension(this.item().msg.fileName).toUpperCase().slice(0, 4) || 'FILE');
  protected readonly size = computed(() => formatFileSize(this.item().msg.fileSize));

  /** On touch screens there's no hover, so a tap toggles the action bar. */
  protected toggleActions(e: Event) {
    if (window.matchMedia('(hover: none)').matches) {
      const target = e.target as HTMLElement;
      if (target.closest('a, button, audio, video')) return;
      this.actionsOpen.update(v => !v);
    }
  }
}
