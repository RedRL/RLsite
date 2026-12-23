import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { EmailComposeDirective } from '../shared/email-compose.directive';
import { ScrollRevealDirective } from '../shared/scroll-reveal.directive';
import { ContactApiService } from './contact-api.service';

@Component({
  selector: 'app-contact-me',
  standalone: true,
  imports: [ReactiveFormsModule, ScrollRevealDirective, EmailComposeDirective],
  templateUrl: './contact-me.component.html',
  styleUrl: './contact-me.component.scss'
})
export class ContactMeComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly contactApi = inject(ContactApiService);

  readonly isSubmitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly submitSuccess = signal(false);

  readonly form = this.fb.group({
    name: this.fb.control('', [Validators.required, Validators.maxLength(120)]),
    email: this.fb.control('', [Validators.required, Validators.email, Validators.maxLength(200)]),
    message: this.fb.control('', [Validators.required, Validators.maxLength(5000)]),
    company: this.fb.control(''),
  });

  async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isSubmitting() || this.submitSuccess()) return;

    if (!this.contactApi.isConfigured()) {
      this.submitError.set('The contact form is not connected yet. Please use email or WhatsApp.');
      return;
    }

    this.isSubmitting.set(true);
    this.submitError.set(null);

    try {
      const value = this.form.getRawValue();
      await firstValueFrom(
        this.contactApi.submitMessage({
          name: value.name.trim(),
          email: value.email.trim(),
          message: value.message.trim(),
          company: value.company.trim(),
        }),
      );
      this.submitSuccess.set(true);
      this.form.reset({ name: '', email: '', message: '', company: '' });
    } catch (error) {
      this.submitError.set(this.readError(error));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  sendAnother(): void {
    this.submitSuccess.set(false);
    this.submitError.set(null);
  }

  private readError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const apiError = error.error && typeof error.error === 'object' ? error.error.error : null;
      if (typeof apiError === 'string' && apiError.trim()) {
        return apiError;
      }
    }
    return 'Could not send the message. Please try again, or use email / WhatsApp.';
  }
}
