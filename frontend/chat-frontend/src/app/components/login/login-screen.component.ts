import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { IconComponent, IconName } from '../../shared/icon.component';
import { LogoComponent } from '../../shared/logo.component';

@Component({
  selector: 'app-login-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, LogoComponent],
  templateUrl: './login-screen.component.html',
  styleUrl: './login-screen.component.css',
})
export class LoginScreenComponent {
  readonly login = output<void>();
  readonly register = output<void>();

  protected readonly redirecting = signal<'login' | 'register' | null>(null);

  protected readonly features: { icon: IconName; title: string; text: string }[] = [
    { icon: 'zap', title: 'Real-time', text: 'Messages and typing indicators arrive instantly over WebSockets.' },
    { icon: 'paperclip', title: 'File sharing', text: 'Drop images, documents, audio and video up to 10 MB.' },
    { icon: 'lock', title: 'Single sign-on', text: 'Accounts are secured by your Keycloak identity server.' },
  ];

  protected go(kind: 'login' | 'register') {
    this.redirecting.set(kind);
    if (kind === 'login') this.login.emit();
    else this.register.emit();
  }
}
