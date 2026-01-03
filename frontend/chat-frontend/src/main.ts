import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { KeycloakService } from './app/services/keycloak.service';

async function bootstrap() {
  try {
    const keycloak = new KeycloakService();

    // Initialize Keycloak but don't block startup on failure
    keycloak.init().then(success => {
      console.log('Keycloak init result:', success);
    }).catch(err => {
      console.warn('Keycloak init warning (non-fatal):', err);
    });

    bootstrapApplication(AppComponent, {
      providers: [
        provideHttpClient(withFetch()),
        { provide: KeycloakService, useValue: keycloak }
      ]
    }).catch(err => console.error('App bootstrap error:', err));

  } catch (err) {
    console.error('Bootstrap error:', err);
    // Even if Keycloak fails, bootstrap the app
    bootstrapApplication(AppComponent, {
      providers: [
        provideHttpClient(withFetch()),
        { provide: KeycloakService, useValue: null }
      ]
    });
  }
}

bootstrap().catch(err => console.error('Fatal bootstrap error:', err));
