import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { KeycloakService } from './keycloak.service';

export interface FileUploadResponse {
  message: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  chatMessage: ChatMessage;
}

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
      `${this.baseUrl}/messages/history?sender=${encodeURIComponent(sender)}&receiver=${encodeURIComponent(receiver)}`,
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
  uploadFile(file: File, sender: string, receiver: string): Observable<FileUploadResponse> {
    return this.http.post<FileUploadResponse>(
      `${this.baseUrl}/files/upload`,
      this.buildUploadForm(file, sender, receiver),
      { headers: this.getUploadHeaders() }
    );
  }

  /** Same endpoint as uploadFile, but streams HttpEvents so the UI can show real progress. */
  uploadFileWithProgress(file: File, sender: string, receiver: string): Observable<HttpEvent<FileUploadResponse>> {
    return this.http.post<FileUploadResponse>(
      `${this.baseUrl}/files/upload`,
      this.buildUploadForm(file, sender, receiver),
      { headers: this.getUploadHeaders(), reportProgress: true, observe: 'events' }
    );
  }

  deleteMessage(messageId: number, username: string): Observable<unknown> {
    return this.http.delete(
      `${this.baseUrl}/messages/${messageId}?username=${encodeURIComponent(username)}`,
      { headers: this.getAuthHeaders() }
    );
  }

  private buildUploadForm(file: File, sender: string, receiver: string): FormData {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('sender', sender);
    formData.append('receiver', receiver);
    return formData;
  }

  private getUploadHeaders(): HttpHeaders {
    const token = this.keycloakService.getToken();
    return new HttpHeaders(token ? { 'Authorization': `Bearer ${token}` } : {});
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
