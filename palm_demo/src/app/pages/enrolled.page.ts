import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { AlertController } from '@ionic/angular';
import { errorText, people } from '../sdk/sdk';
import { Person, getStore } from '../sdk/store';
import { AvatarComponent } from '../ui/avatar.component';
import { IONIC } from '../ui/ionic';
import { notify } from '../ui/notify';

/** Grid of enrolled people with their initials. */
@Component({
  standalone: true,
  selector: 'app-enrolled',
  imports: [CommonModule, AvatarComponent, ...IONIC],
  template: `
  <ion-header>
    <ion-toolbar>
      <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
      <ion-title>Enrolled palms</ion-title>
    </ion-toolbar>
  </ion-header>
    <ion-content class="ion-padding">
      <ng-container *ngIf="list">
        <div class="waiting" *ngIf="list.length === 0">
          <p>No palms enrolled</p><p>Use Enroll palm on the home screen to add people.</p>
        </div>
        <ng-container *ngIf="list.length > 0">
          <p class="center">{{ count }}</p>
          <div class="grid">
            <div class="card center" *ngFor="let p of list">
              <app-avatar [name]="p.name" [size]="80"></app-avatar>
              <p><b>{{ p.name }}</b></p>
              <small class="mute">{{ p.templates.length }} {{ p.templates.length === 1 ? 'photo' : 'photos' }}<br />{{ p.enrolledAt | date:'mediumDate' }}</small>
              <div><ion-button fill="clear" color="danger" [attr.aria-label]="'Delete ' + p.name" (click)="remove(p)"><ion-icon slot="icon-only" name="trash-outline"></ion-icon></ion-button></div>
            </div>
          </div>
          <ion-button expand="block" fill="outline" (click)="clear()">Delete all</ion-button>
        </ng-container>
      </ng-container>
    </ion-content>`,
  styles: [`.grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 12px; }`],
})
export class EnrolledPage {
  list?: Person[];
  count = '';
  private readonly alerts = inject(AlertController);
  private readonly cdr = inject(ChangeDetectorRef);

  ionViewWillEnter() {
    this.reload();
  }

  private async reload() {
    this.list = (await getStore()).people;
    this.count = people(this.list.length);
    this.cdr.detectChanges();
  }

  remove(person: Person) {
    this.confirm(`Delete ${person.name}?`, 'Their palm data will be removed from this device.', 'Delete',
      async () => (await getStore()).delete(person.id));
  }

  clear() {
    this.confirm('Delete all enrolled palms?', "Everyone's palm data will be removed from this device.", 'Delete all',
      async () => (await getStore()).clear());
  }

  private async confirm(header: string, message: string, text: string, run: () => Promise<void>) {
    const dialog = await this.alerts.create({
      header,
      message,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text, role: 'destructive', handler: () => void run().catch((e) => notify(this.alerts, errorText(e))).then(() => this.reload()) },
      ],
    });
    await dialog.present();
  }
}
