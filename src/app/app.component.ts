import { Component } from '@angular/core';
import { ProfileComponent } from './profile/profile.component';
import { EmailComposeDialogComponent } from './shared/email-compose-dialog/email-compose-dialog.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ProfileComponent, EmailComposeDialogComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'RLsite';
}
