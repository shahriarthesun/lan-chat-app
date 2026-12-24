import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app';
import { provideHttpClient } from '@angular/common/http';
import { provideZoneChangeDetection } from '@angular/core';
import { KeycloakService } from './app/services/keycloak.service';

// Note: the default XHR backend is used on purpose (instead of withFetch) because
// only XHR reports upload progress, which powers the file-sharing progress UI.
async function bootstrap() {
  try {
    const keycloak = new KeycloakService();

    // Initialize Keycloak but don't block startup on failure
    keycloak.init().catch(err => {
      console.warn('Keycloak init warning (non-fatal):', err);
    });

    bootstrapApplication(AppComponent, {
      providers: [
        provideZoneChangeDetection({ eventCoalescing: true }),
        provideHttpClient(),
        { provide: KeycloakService, useValue: keycloak }
      ]
    }).catch(err => console.error('App bootstrap error:', err));

  } catch (err) {
    console.error('Bootstrap error:', err);
    // Even if Keycloak fails, bootstrap the app
    bootstrapApplication(AppComponent, {
      providers: [
        provideHttpClient(),
        { provide: KeycloakService, useValue: null }
      ]
    });
  }
}

bootstrap().catch(err => console.error('Fatal bootstrap error:', err));
