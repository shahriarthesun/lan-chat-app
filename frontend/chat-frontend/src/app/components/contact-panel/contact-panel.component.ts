import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { Conversation } from '../../services/chat-store.service';
import { ChatMessage } from '../../services/message';
import { FILE_KIND_META, fileExtension, fileKind, formatFileSize, parseTimestamp } from '../../shared/utils';

@Component({
  selector: 'app-contact-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent],
  templateUrl: './contact-panel.component.html',
  styleUrl: './contact-panel.component.css',
})
export class ContactPanelComponent {
  readonly conversation = input.required<Conversation>();
  readonly messages = input.required<ChatMessage[]>();
  readonly fileUrlOf = input.required<(m: ChatMessage) => string>();

  readonly close = output<void>();
  readonly open = output<ChatMessage>();
  readonly download = output<ChatMessage>();

  protected readonly tab = signal<'media' | 'files'>('media');

  private readonly attachments = computed(() =>
    this.messages().filter(m => m.hasAttachment && m.fileUrl).slice().reverse());

  protected readonly media = computed(() =>
    this.attachments().filter(m => ['image', 'video'].includes(fileKind(m.fileType, m.fileName))));

  protected readonly docs = computed(() =>
    this.attachments().filter(m => !['image', 'video'].includes(fileKind(m.fileType, m.fileName))));

  protected readonly since = computed(() => {
    const first = parseTimestamp(this.messages()[0]?.timestamp);
    return first ? first.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '—';
  });

  protected readonly totalSize = computed(() =>
    formatFileSize(this.attachments().reduce((sum, m) => sum + (m.fileSize ?? 0), 0)));

  protected kindOf(m: ChatMessage) { return fileKind(m.fileType, m.fileName); }
  protected metaOf(m: ChatMessage) { return FILE_KIND_META[this.kindOf(m)]; }
  protected extOf(m: ChatMessage) { return fileExtension(m.fileName).toUpperCase().slice(0, 4) || 'FILE'; }
  protected sizeOf(m: ChatMessage) { return formatFileSize(m.fileSize); }
  protected dateOf(m: ChatMessage) {
    const d = parseTimestamp(m.timestamp);
    return d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
  }
}
