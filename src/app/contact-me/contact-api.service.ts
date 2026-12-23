import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ContactMessagePayload {
  name: string;
  email: string;
  message: string;
  company?: string;
}

export interface ContactMessageResponse {
  ok: true;
  delivered?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ContactApiService {
  private readonly http = inject(HttpClient);

  submitMessage(payload: ContactMessagePayload): Observable<ContactMessageResponse> {
    return this.http.post<ContactMessageResponse>(`${environment.apiBaseUrl}/contact`, payload);
  }

  isConfigured(): boolean {
    return Boolean(environment.apiBaseUrl);
  }
}
