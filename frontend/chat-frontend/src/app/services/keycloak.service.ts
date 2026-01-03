import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class KeycloakService {
  private keycloak: any;
  public authenticated = false;
  public isBrowser: boolean;
  private initializationPromise: Promise<boolean> | null = null;

  constructor() {
    this.isBrowser = typeof window !== 'undefined' && typeof window.document !== 'undefined';
  }

  async init(): Promise<boolean> {
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    if (!this.isBrowser) {
      return false;
    }

    this.initializationPromise = new Promise(async (resolve) => {
      try {
        const KeycloakModule = await import('keycloak-js');
        const Keycloak = KeycloakModule.default;

        // Always use IP address for HTTP to avoid CORS issues
        const currentHost = window.location.hostname;

        // Use IP address directly, not hostname
        const keycloakHost = '192.168.0.102'; // Your laptop's IP
        const keycloakUrl = `http://${keycloakHost}:8080`;

        console.log('🔑 Keycloak URL:', keycloakUrl);

        this.keycloak = new Keycloak({
          url: keycloakUrl,
          realm: 'ChatRealm',
          clientId: 'chat-app'
        });

        // Configure with simpler settings for HTTP
        const authenticated = await this.keycloak.init({
          onLoad: 'check-sso',
          silentCheckSsoRedirectUri: undefined, // Disable silent check for HTTP
          checkLoginIframe: false,
          pkceMethod: 'S256',
          enableLogging: true
        });

        this.authenticated = authenticated;
        console.log('🔑 Keycloak authenticated:', authenticated);
        console.log('🔑 Keycloak token:', this.keycloak.token);

        resolve(authenticated);
      } catch (error) {
        console.error('❌ Keycloak initialization failed:', error);
        this.authenticated = false;
        resolve(false);
      }
    });

    return this.initializationPromise;
  }

  login(): void {
    if (!this.isBrowser) return;

    // Always use IP for redirect
    const redirectUri = window.location.origin;

    if (this.keycloak) {
      this.keycloak.login({
        redirectUri: redirectUri,
        locale: 'en'
      }).catch((error: any) => {
        console.error('❌ Login failed:', error);
        // Fallback direct redirect
        const keycloakHost = '192.168.0.102';
        const loginUrl = `http://${keycloakHost}:8080/realms/ChatRealm/protocol/openid-connect/auth?client_id=chat-app&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid`;
        console.log('🔑 Fallback redirect to:', loginUrl);
        window.location.href = loginUrl;
      });
    } else {
      // Direct redirect if keycloak not initialized
      const keycloakHost = '192.168.0.102';
      const loginUrl = `http://${keycloakHost}:8080/realms/ChatRealm/protocol/openid-connect/auth?client_id=chat-app&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid`;
      window.location.href = loginUrl;
    }
  }

  register(): void {
    if (!this.isBrowser) return;

    const redirectUri = window.location.origin;
    const keycloakHost = '192.168.0.102';

    const registerUrl = `http://${keycloakHost}:8080/realms/ChatRealm/protocol/openid-connect/registrations?client_id=chat-app&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid`;
    console.log('🔑 Redirecting to register:', registerUrl);
    window.location.href = registerUrl;
  }

  getToken(): string | undefined {
    return this.isBrowser ? this.keycloak?.token : undefined;
  }

  isAuthenticated(): boolean {
    return this.isBrowser ? (this.keycloak?.authenticated || false) : false;
  }

  getUsername(): string | undefined {
    return this.isBrowser ? this.keycloak?.tokenParsed?.['preferred_username'] : undefined;
  }

  logout(): void {
    if (this.isBrowser && this.keycloak) {
      this.keycloak.logout({
        redirectUri: window.location.origin
      });
    }
  }
}
