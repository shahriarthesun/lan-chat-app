import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, input, output, signal, viewChild } from '@angular/core';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent, IconName } from '../../shared/icon.component';
import { PreferencesService, ThemePreference } from '../../services/preferences.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-settings-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent],
  templateUrl: './settings-dialog.component.html',
  styleUrl: './settings-dialog.component.css',
})
export class SettingsDialogComponent implements AfterViewInit {
  protected readonly prefs = inject(PreferencesService);
  private readonly toast = inject(ToastService);

  readonly me = input.required<string>();
  readonly close = output<void>();
  readonly logout = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  protected readonly server = window.location.host;
  protected readonly requesting = signal(false);

  protected readonly themes: { value: ThemePreference; label: string; icon: IconName }[] = [
    { value: 'light', label: 'Light', icon: 'sun' },
    { value: 'dark', label: 'Dark', icon: 'moon' },
    { value: 'system', label: 'System', icon: 'monitor' },
  ];

  ngAfterViewInit() {
    this.dialog().nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.close.emit();
  }

  protected async toggleNotifications() {
    if (this.prefs.notifications()) {
      await this.prefs.setNotifications(false);
      return;
    }
    if (!this.prefs.notificationsSupported) {
      this.toast.error('Not supported', "This browser doesn't support desktop notifications.");
      return;
    }
    this.requesting.set(true);
    const granted = await this.prefs.setNotifications(true);
    this.requesting.set(false);
    if (!granted) {
      this.toast.error('Notifications blocked', 'Allow notifications for this site in your browser settings, then try again.');
    } else {
      this.toast.success('Notifications on', "You'll be notified about new messages while Chat Mate is in the background.");
    }
  }
}
