import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AlertController, NavController } from '@ionic/angular';
import { analyze } from '../sdk/analyze';
import { Config } from '../sdk/config';
import { errorText } from '../sdk/sdk';
import { Match, getStore, randomName } from '../sdk/store';
import { IONIC } from '../ui/ionic';
import { notify } from '../ui/notify';

/** Analyzes a photo and enrolls its palm under a name. */
@Component({
  standalone: true,
  selector: 'app-enroll',
  imports: [CommonModule, FormsModule, ...IONIC],
  template: `
  <ion-header>
    <ion-toolbar>
      <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
      <ion-title>Enroll palm</ion-title>
    </ion-toolbar>
  </ion-header>
    <ion-content class="ion-padding">
      <div class="center" *ngIf="result; else wait">
        <img [src]="result.preview" style="width: 220px; height: 220px; object-fit: cover; border-radius: 30px" />
        <p *ngIf="similar">This looks like {{ similar.person.name }} (score {{ similar.score | number:'1.2-2' }}).
          Saving under the same name adds this photo to them.</p>
        <ion-input fill="outline" label="Name" labelPlacement="floating" class="ion-margin-vertical" [(ngModel)]="name"></ion-input>
        <ion-button expand="block" [disabled]="!name.trim() || saving" (click)="enroll()">Enroll</ion-button>
      </div>
      <ng-template #wait>
  <div class="waiting">
    <ng-container *ngIf="error; else busy">
      <p>{{ error }}</p>
      <ion-button fill="outline" (click)="nav.back()">Choose another photo</ion-button>
    </ng-container>
    <ng-template #busy><ion-spinner></ion-spinner><p>Analyzing palm…</p></ng-template>
  </div></ng-template>
    </ion-content>`,
})
export class EnrollPage implements OnInit {
  result?: { template: string; preview: string };
  similar?: Match;
  name = '';
  error = '';
  saving = false;
  readonly nav = inject(NavController);
  private readonly route = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly alerts = inject(AlertController);

  async ngOnInit() {
    try {
      const result = await analyze(this.route.snapshot.queryParams['uri'], true);
      const store = await getStore();
      const best = (await store.search(result.template, 1))[0];
      // Probably someone already enrolled: suggest adding this photo to them.
      this.similar = best && best.score > Config.matchThreshold ? best : undefined;
      this.name = this.similar?.person.name ?? randomName(store.people.map((p) => p.name));
      this.result = result;
    } catch (e) {
      this.error = errorText(e);
    }
    this.cdr.detectChanges();
  }

  async enroll() {
    this.saving = true;
    try {
      const store = await getStore();
      const existing = store.find(this.name) !== undefined;
      const person = await store.enroll(this.name, [this.result!.template]);
      await notify(this.alerts, existing ? `Added photo ${person.templates.length} for ${person.name}` : `${person.name} enrolled`);
      this.nav.back();
    } catch (e) {
      await notify(this.alerts, errorText(e));
      this.saving = false;
    }
  }
}
