import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { KeycloakService } from './services/keycloak.service';

@Injectable({
  providedIn: 'root'
})
export class ApiService {

  private baseUrl = 'http://localhost:8081/api';

  constructor(
    private http: HttpClient,
    private keycloak: KeycloakService
  ) {}

  private getHeaders(): HttpHeaders {
    const token = this.keycloak.getToken();

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  // PUBLIC endpoint
  getPublic(): Observable<string> {
    return this.http.get(`${this.baseUrl}/public/hello`, {
      responseType: 'text'
    });
  }

  // SECURE endpoint
  getSecure(): Observable<string> {
    return this.http.get(`${this.baseUrl}/secure/hello`, {
      headers: this.getHeaders(),
      responseType: 'text'
    });
  }
}
