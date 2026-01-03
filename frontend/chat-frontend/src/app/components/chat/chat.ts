import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MessageService, ChatMessage } from '../../services/message';
import { KeycloakService } from '../../services/keycloak.service';
import { WebSocketService, TypingEvent } from '../../services/websocket.service';
import { UserPresenceService } from '../../services/user-presence.service';
import { OnlineUsersComponent } from '../online-users/online-users.component';
import { Subscription } from 'rxjs';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { HttpClient, HttpHeaders } from '@angular/common/http';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, OnlineUsersComponent],
  templateUrl: './chat.html',
  styleUrls: ['./chat.css']
})
export class ChatComponent implements OnInit, AfterViewChecked, OnDestroy {
  @ViewChild('messageContainer') private messageContainer!: ElementRef;
  @ViewChild('messageInput') private messageInput!: ElementRef;
  @ViewChild('fileInput') private fileInput!: ElementRef;

  messages: ChatMessage[] = [];
  newMessage = '';
  isAuthenticated = false;
  username: string = '';

  sender = '';
  receiver = '';
  private shouldScroll = false;

  onlineUsers: { [username: string]: boolean } = {};
  selectedUser: string = '';

  isTyping: boolean = false;
  typingUsers: Set<string> = new Set();
  private typingSubscription!: Subscription;
  private userPresenceSubscription!: Subscription;
  private typingTimeout: any;

  // File upload variables
  selectedFile: File | null = null;
  isUploading = false;
  uploadProgress = 0;
  allowedFileTypes = '.jpg,.jpeg,.png,.gif,.pdf,.doc,.docx,.txt,.mp3,.mp4,.zip';

  // File preview
  selectedFileForPreview: ChatMessage | null = null;
  showFilePreview = false;

  // Theme
  theme: 'light' | 'dark' = 'light';

  constructor(
    private messageService: MessageService,
    private keycloakService: KeycloakService,
    private wsService: WebSocketService,
    private userPresenceService: UserPresenceService,
    private sanitizer: DomSanitizer,
    private http: HttpClient
  ) {}

  async ngOnInit(): Promise<void> {
    await this.checkAuthentication();
    this.loadTheme();
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  ngOnDestroy() {
    if (this.typingSubscription) {
      this.typingSubscription.unsubscribe();
    }
    if (this.userPresenceSubscription) {
      this.userPresenceSubscription.unsubscribe();
    }
    if (this.typingTimeout) {
      clearTimeout(this.typingTimeout);
    }
    this.wsService.sendUserOffline();
  }

  // ============ AUTHENTICATION METHODS ============
  login(): void {
    this.keycloakService.login();
  }

  register(): void {
    this.keycloakService.register();
  }

  logout(): void {
    this.wsService.sendUserOffline();
    this.keycloakService.logout();
  }

  // ============ THEME METHODS ============
  private loadTheme() {
    const savedTheme = localStorage.getItem('chat-theme') as 'light' | 'dark';
    if (savedTheme) {
      this.theme = savedTheme;
    }
    this.applyTheme();
  }

  toggleTheme() {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    this.applyTheme();
    localStorage.setItem('chat-theme', this.theme);
  }

  private applyTheme() {
    const body = document.body;

    if (this.theme === 'dark') {
      body.classList.add('dark-theme');
      // This helps child components detect dark theme
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      body.classList.remove('dark-theme');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }

  // ============ FILE UPLOAD METHODS ============
  triggerFileInput() {
    if (this.fileInput) {
      this.fileInput.nativeElement.click();
    }
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      // Check file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        alert('File size exceeds 10MB limit');
        return;
      }

      // Check file type
      const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!this.allowedFileTypes.split(',').includes(fileExtension)) {
        alert('File type not allowed. Allowed types: ' + this.allowedFileTypes);
        return;
      }

      this.selectedFile = file;
    }
  }

  cancelFileUpload() {
    this.selectedFile = null;
    if (this.fileInput) {
      this.fileInput.nativeElement.value = '';
    }
  }

  uploadFile() {
    if (!this.selectedFile || !this.selectedUser || !this.sender) {
      return;
    }

    this.isUploading = true;
    this.uploadProgress = 0;

    // Simulate progress
    const progressInterval = setInterval(() => {
      if (this.uploadProgress < 90) {
        this.uploadProgress += 10;
      }
    }, 200);

    this.messageService.uploadFile(this.selectedFile, this.sender, this.selectedUser)
      .subscribe({
        next: (response: any) => {
          clearInterval(progressInterval);
          this.uploadProgress = 100;

          setTimeout(() => {
            this.isUploading = false;
            this.selectedFile = null;
            if (this.fileInput) {
              this.fileInput.nativeElement.value = '';
            }
            this.uploadProgress = 0;

            console.log('File uploaded successfully:', response);
          }, 500);
        },
        error: (error) => {
          clearInterval(progressInterval);
          this.isUploading = false;
          alert('Failed to upload file: ' + error.message);
          console.error('Upload error:', error);
        }
      });
  }

  // ============ FILE PREVIEW & DOWNLOAD ============
  getFixedImageUrl(fileUrl: string | undefined): string {
    if (!fileUrl) return '';
    return this.messageService.getCompleteFileUrl(fileUrl);
  }

  sanitizeUrl(url: string): SafeUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  previewFile(message: ChatMessage) {
    if (message.hasAttachment && message.fileUrl) {
      this.selectedFileForPreview = message;
      this.showFilePreview = true;
    }
  }

  closePreview() {
    this.showFilePreview = false;
    this.selectedFileForPreview = null;
  }

  isImageFile(fileType: string): boolean {
    return fileType?.startsWith('image/');
  }

  isVideoFile(fileType: string): boolean {
    return fileType?.startsWith('video/');
  }

  isAudioFile(fileType: string): boolean {
    return fileType?.startsWith('audio/');
  }

  isPdfFile(fileType: string): boolean {
    return fileType === 'application/pdf';
  }

  downloadFile(message: ChatMessage) {
    if (message.hasAttachment && message.fileUrl) {
      const url = this.getFixedImageUrl(message.fileUrl);
      const link = document.createElement('a');
      link.href = url;
      link.download = message.fileName || 'file';
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  handleImageError(event: any) {
    console.error('Image failed to load:', event.target.src);
    const img = event.target;
    const parent = img.parentElement;

    if (parent && parent.classList.contains('image-message')) {
      parent.innerHTML = `
        <div class="image-fallback">
          <span>🖼️</span>
        </div>
        <div class="image-caption">
          <span class="file-name">${img.alt || 'Image'}</span>
          <span class="file-size">Failed to load</span>
        </div>
      `;
    }
  }

  // ============ MESSAGE DELETE ============
  deleteMessage(message: ChatMessage) {
    if (!confirm('Delete this message?')) return;

    if (message.sender !== this.username) {
      alert('You can only delete your own messages');
      return;
    }

    if (!message.id) {
      alert('Cannot delete message: No message ID');
      return;
    }

    // Get base URL from MessageService
    const baseUrl = (this.messageService as any).baseUrl;
    const token = this.keycloakService.getToken();

    if (!token) {
      alert('Authentication required');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    this.http.delete(
      `${baseUrl}/messages/${message.id}?username=${this.username}`,
      { headers: headers }
    ).subscribe({
      next: () => {
        console.log('Message deleted:', message.id);
        // Remove from local array
        this.messages = this.messages.filter(m => m.id !== message.id);
      },
      error: (error) => {
        console.error('Failed to delete message:', error);
        alert('Failed to delete message: ' + error.message);
      }
    });
  }

  // ============ FILE UTILITIES ============
  getFileIcon(fileType: string): string {
    if (!fileType) return '📎';
    if (fileType.includes('image')) return '🖼️';
    if (fileType.includes('pdf')) return '📕';
    if (fileType.includes('word') || fileType.includes('document')) return '📝';
    if (fileType.includes('audio')) return '🎵';
    if (fileType.includes('video')) return '🎬';
    if (fileType.includes('zip') || fileType.includes('compressed')) return '📦';
    if (fileType.includes('text')) return '📄';
    return '📎';
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  // ============ CHAT METHODS ============
  private scrollToBottom(): void {
    try {
      if (this.messageContainer && this.messageContainer.nativeElement) {
        const element = this.messageContainer.nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    } catch(err) {
      console.error('Scroll error:', err);
    }
  }

  async checkAuthentication() {
    await this.keycloakService.init();
    this.isAuthenticated = this.keycloakService.isAuthenticated();

    if (this.isAuthenticated) {
      this.username = this.keycloakService.getUsername() || 'user';
      this.sender = this.username;

      this.userPresenceService.initialize();

      this.userPresenceSubscription = this.userPresenceService.users$.subscribe(users => {
        this.onlineUsers = users;
        console.log('Updated online users:', this.onlineUsers);

        if (!this.selectedUser) {
          const onlineUser = Object.keys(this.onlineUsers)
            .filter(user => user !== this.username && this.onlineUsers[user])
            .shift();
          if (onlineUser) {
            this.onUserSelected(onlineUser);
          }
        }
      });

      this.wsService.connect();

      // Listen for new messages
      this.wsService.messages$.subscribe((msg: ChatMessage) => {
        if (
          (msg.sender === this.sender && msg.receiver === this.receiver) ||
          (msg.sender === this.receiver && msg.receiver === this.sender)
        ) {
          this.messages.push(msg);
          this.shouldScroll = true;
        }
      });

      // Listen for typing events
      this.typingSubscription = this.wsService.typing$.subscribe((typingEvent: TypingEvent) => {
        if (typingEvent.sender === this.receiver && typingEvent.receiver === this.sender) {
          if (typingEvent.typing) {
            this.typingUsers.add(typingEvent.sender);
          } else {
            this.typingUsers.delete(typingEvent.sender);
          }
        }
      });

      // Listen for deleted messages via WebSocket
      this.wsService.stompClient.subscribe('/topic/messages.deleted', (msg: any) => {
        try {
          const deletedMessageId = JSON.parse(msg.body);
          console.log('Message deleted via WebSocket:', deletedMessageId);
          this.messages = this.messages.filter(m => m.id !== deletedMessageId);
        } catch (error) {
          console.error('Error parsing deleted message:', error);
        }
      });
    }
  }

  onUserSelected(user: string) {
    if (user === this.sender) return;

    this.selectedUser = user;
    this.receiver = user;
    this.messages = [];
    this.typingUsers.clear();
    this.selectedFile = null;

    console.log(`Chatting with: ${this.receiver}`);
    this.loadMessages();
  }

  loadMessages() {
    if (!this.selectedUser) return;

    this.messageService.getHistory(this.sender, this.receiver)
      .subscribe({
        next: (data: ChatMessage[]) => {
          this.messages = data;
          this.shouldScroll = true;
        },
        error: (error) => {
          console.error('Failed to load messages:', error);
        }
      });
  }

  sendMessage() {
    if (!this.selectedUser) {
      alert('Please select a user to chat with first!');
      return;
    }

    if (!this.newMessage.trim()) return;

    if (!this.isAuthenticated) {
      alert('Please login first!');
      this.login();
      return;
    }

    const msg: ChatMessage = {
      sender: this.sender,
      receiver: this.receiver,
      message: this.newMessage
    };

    this.wsService.sendMessage(msg);
    this.shouldScroll = true;
    this.newMessage = '';

    if (this.isTyping) {
      this.isTyping = false;
      this.sendTypingEvent(false);
    }
  }

  onInputChange() {
    if (!this.selectedUser) return;

    if (!this.isTyping) {
      this.isTyping = true;
      this.sendTypingEvent(true);
    }

    if (this.typingTimeout) {
      clearTimeout(this.typingTimeout);
    }

    this.typingTimeout = setTimeout(() => {
      if (this.isTyping) {
        this.isTyping = false;
        this.sendTypingEvent(false);
      }
    }, 1000);
  }

  getTypingUsersText(): string {
    const users = Array.from(this.typingUsers);
    if (users.length === 1) return users[0];
    if (users.length === 2) return users.join(' and ');
    if (users.length > 2) return users.slice(0, -1).join(', ') + ' and ' + users[users.length - 1];
    return '';
  }

  private sendTypingEvent(typing: boolean) {
    if (!this.selectedUser) return;

    const typingEvent: TypingEvent = {
      sender: this.sender,
      receiver: this.receiver,
      typing: typing
    };
    this.wsService.sendTypingEvent(typingEvent);
  }
}
