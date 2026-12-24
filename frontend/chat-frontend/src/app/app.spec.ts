import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app';
import { KeycloakService } from './services/keycloak.service';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('AppComponent', () => {
  beforeEach(async () => {
    // Keycloak never resolves here, so the app stays on its splash screen.
    const keycloak = jasmine.createSpyObj<KeycloakService>('KeycloakService',
      ['init', 'isAuthenticated', 'getUsername', 'getToken', 'login', 'logout', 'register']);
    keycloak.init.and.returnValue(new Promise<boolean>(() => {}));

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: KeycloakService, useValue: keycloak }],
    }).compileComponents();
  });

  it('should create the app and show the splash while authenticating', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).querySelector('.splash')).not.toBeNull();
  });
});
