import { Component } from '@angular/core';
import { HttpClientModule, HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-backend-test',
  templateUrl: './backend-test.html',
  standalone: true,
  imports: [HttpClientModule], // so we can use HttpClient
})
export class BackendTest {
  message = '';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.http
      .get('http://localhost:8080/api/hello', { responseType: 'text' })
      .subscribe((data) => {
        this.message = data;
      });
  }
}
