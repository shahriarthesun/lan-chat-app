import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { KeycloakService } from './keycloak.service';

export interface ChatMessage {
  id?: number;
  sender: string;
  receiver: string;
  message: string;
  timestamp?: string;

  // File attachment properties
  fileName?: string;
  fileUrl?: string;
  fileType?: string;
  fileSize?: number;
  hasAttachment?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class MessageService {
  private get baseUrl(): string {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8081/api';
    } else {
      return 'http://' + hostname + ':8081/api';
    }
  }

  constructor(
    private http: HttpClient,
    private keycloakService: KeycloakService
  ) {}

  private getAuthHeaders(): HttpHeaders {
    const token = this.keycloakService.getToken();
    if (!token) {
      throw new Error('No authentication token available');
    }
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
  }

  getHistory(sender: string, receiver: string): Observable<ChatMessage[]> {
    return this.http.get<ChatMessage[]>(
      `${this.baseUrl}/messages/history?sender=${sender}&receiver=${receiver}`,
      { headers: this.getAuthHeaders() }
    );
  }

  sendMessage(msg: ChatMessage): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(
      `${this.baseUrl}/messages/send`,
      msg,
      { headers: this.getAuthHeaders() }
    );
  }

  // File upload methods
  uploadFile(file: File, sender: string, receiver: string): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('sender', sender);
    formData.append('receiver', receiver);

    return this.http.post(
      `${this.baseUrl}/files/upload`,
      formData,
      {
        headers: new HttpHeaders({
          'Authorization': `Bearer ${this.keycloakService.getToken()}`
        })
      }
    );
  }

  // Fix: Add method to get complete file URL
  getCompleteFileUrl(relativeUrl: string): string {
    if (relativeUrl.startsWith('http')) {
      return relativeUrl; // Already a complete URL
    }

    const hostname = window.location.hostname;
    let baseUrl: string;

    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      baseUrl = 'http://localhost:8081';
    } else {
      baseUrl = 'http://' + hostname + ':8081';
    }

    // If relativeUrl already has the base path, don't duplicate it
    if (relativeUrl.includes('/api/files/download/')) {
      // Extract just the filename
      const filename = relativeUrl.split('/api/files/download/')[1];
      return baseUrl + '/api/files/download/' + filename;
    }

    // Ensure relativeUrl starts with /
    const path = relativeUrl.startsWith('/') ? relativeUrl : '/' + relativeUrl;
    return baseUrl + path;
  }

  getUserFiles(sender: string, receiver: string): Observable<ChatMessage[]> {
    return this.http.get<ChatMessage[]>(
      `${this.baseUrl}/files/user-files?sender=${sender}&receiver=${receiver}`,
      { headers: this.getAuthHeaders() }
    );
  }
}
