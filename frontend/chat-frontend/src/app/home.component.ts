import { Component, OnInit } from '@angular/core';
import { ApiService } from './api.service';
import { KeycloakService } from './services/keycloak.service';
import { CommonModule, JsonPipe } from '@angular/common';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, JsonPipe],
  template: `
    <div style="padding: 20px;">
      <h1>LAN Chat App</h1>

      <!-- Authentication Section -->
      <div *ngIf="!isAuthenticated" style="margin-bottom: 20px;">
        <p>You are not logged in</p>
        <button (click)="login()">Login with Keycloak</button>
      </div>

      <div *ngIf="isAuthenticated" style="margin-bottom: 20px;">
        <p>Welcome, <strong>{{ username }}</strong>!</p>
        <button (click)="logout()">Logout</button>
      </div>

      <!-- Backend Test Section -->
      <div style="border-top: 1px solid #ccc; padding-top: 20px;">
        <h2>Backend Connection Test</h2>
        <button (click)="testPublicEndpoint()">Test Public Endpoint</button>
        <button (click)="testSecureEndpoint()" [disabled]="!isAuthenticated"
                style="margin-left: 10px;">Test Secure Endpoint</button>

        <div style="margin-top: 20px;">
          <p *ngIf="loading">Loading...</p>
          <pre *ngIf="apiResponse">{{ apiResponse | json }}</pre>
          <p *ngIf="error" style="color: red;">Error: {{ error }}</p>
        </div>
      </div>
    </div>
  `
})
export class HomeComponent implements OnInit {
  isAuthenticated = false;
  username?: string;
  apiResponse: any;
  loading = false;
  error = '';

  constructor(
    private api: ApiService,
    private keycloak: KeycloakService
  ) {}

  ngOnInit() {
    this.isAuthenticated = this.keycloak.isAuthenticated();
    this.username = this.keycloak.getUsername();
  }

  login(): void {
    this.keycloak.login();
  }

  logout(): void {
    this.keycloak.logout();
  }

  // PUBLIC endpoint
  testPublicEndpoint(): void {
    this.loading = true;
    this.error = '';

    this.api.getPublic().subscribe({
      next: (res: any) => {
        this.apiResponse = res;
        this.loading = false;
      },
      error: (err: any) => {
        this.error = err.message;
        this.loading = false;
      }
    });
  }

  // SECURE endpoint
  testSecureEndpoint(): void {
    this.loading = true;
    this.error = '';

    this.api.getSecure().subscribe({
      next: (res: any) => {
        this.apiResponse = res;
        this.loading = false;
      },
      error: (err: any) => {
        this.error = err.message;
        this.loading = false;
      }
    });
  }
}
