import { Injectable, computed, effect, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';

interface Preferences {
  theme: ThemePreference;
  enterToSend: boolean;
  reduceMotion: boolean;
  notifications: boolean;
}

const STORAGE_KEY = 'chat-mate-preferences';
const LEGACY_THEME_KEY = 'chat-theme';

const DEFAULTS: Preferences = {
  theme: 'system',
  enterToSend: true,
  reduceMotion: false,
  notifications: false,
};

/** User-level UI preferences, persisted in localStorage and applied to <html>. */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly prefs = signal<Preferences>(this.load());
  private readonly systemDark = signal(this.matchDark()?.matches ?? false);

  readonly theme = computed(() => this.prefs().theme);
  readonly enterToSend = computed(() => this.prefs().enterToSend);
  readonly reduceMotion = computed(() => this.prefs().reduceMotion);
  readonly notifications = computed(() => this.prefs().notifications);
  readonly resolvedTheme = computed<'light' | 'dark'>(() => {
    const t = this.prefs().theme;
    return t === 'system' ? (this.systemDark() ? 'dark' : 'light') : t;
  });

  private themeTimer?: ReturnType<typeof setTimeout>;
  private firstApply = true;

  constructor() {
    this.matchDark()?.addEventListener('change', e => this.systemDark.set(e.matches));

    effect(() => {
      const theme = this.resolvedTheme();
      const root = document.documentElement;
      if (!this.firstApply) {
        // Briefly enable colour transitions so switching themes feels smooth.
        root.classList.add('theme-transition');
        clearTimeout(this.themeTimer);
        this.themeTimer = setTimeout(() => root.classList.remove('theme-transition'), 400);
      }
      this.firstApply = false;
      root.setAttribute('data-theme', theme);
      document.querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'dark' ? '#0c1016' : '#f6f8fa');
    });

    effect(() => {
      document.documentElement.classList.toggle('reduce-motion', this.prefs().reduceMotion);
    });

    effect(() => {
      const p = this.prefs();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
        localStorage.setItem(LEGACY_THEME_KEY, this.resolvedTheme());
      } catch {
        /* storage unavailable (private mode) — preferences stay in memory */
      }
    });
  }

  setTheme(theme: ThemePreference) {
    this.update({ theme });
  }

  toggleTheme() {
    this.update({ theme: this.resolvedTheme() === 'dark' ? 'light' : 'dark' });
  }

  setEnterToSend(enterToSend: boolean) {
    this.update({ enterToSend });
  }

  setReduceMotion(reduceMotion: boolean) {
    this.update({ reduceMotion });
  }

  /** Asks the browser for permission when enabling; resolves to the final state. */
  async setNotifications(enabled: boolean): Promise<boolean> {
    if (!enabled) {
      this.update({ notifications: false });
      return false;
    }
    if (!('Notification' in window)) return false;
    let permission = Notification.permission;
    if (permission === 'default') permission = await Notification.requestPermission();
    const granted = permission === 'granted';
    this.update({ notifications: granted });
    return granted;
  }

  get notificationsSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
  }

  get notificationsBlocked(): boolean {
    return this.notificationsSupported && Notification.permission === 'denied';
  }

  private update(patch: Partial<Preferences>) {
    this.prefs.update(p => ({ ...p, ...patch }));
  }

  private matchDark(): MediaQueryList | null {
    return typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
  }

  private load(): Preferences {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
      const legacy = localStorage.getItem(LEGACY_THEME_KEY);
      if (legacy === 'light' || legacy === 'dark') return { ...DEFAULTS, theme: legacy };
    } catch {
      /* ignore malformed storage */
    }
    return { ...DEFAULTS };
  }
}
