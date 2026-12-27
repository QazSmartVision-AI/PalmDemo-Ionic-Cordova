import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NavController } from '@ionic/angular';
import { analyze } from '../sdk/analyze';
import { Config } from '../sdk/config';
import { errorText, people } from '../sdk/sdk';
import { Match, getStore } from '../sdk/store';
import { AvatarComponent } from '../ui/avatar.component';
import { IONIC } from '../ui/ionic';

/** Analyzes a photo and identifies its palm against the enrolled people (1:N). */
@Component({
  standalone: true,
  selector: 'app-identify',
  imports: [CommonModule, AvatarComponent, ...IONIC],
  template: `
  <ion-header>
    <ion-toolbar>
      <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
      <ion-title>Identify palm</ion-title>
    </ion-toolbar>
  </ion-header>
    <ion-content class="ion-padding">
      <div class="center" *ngIf="preview; else wait">
        <div class="pair">
          <div><img [src]="preview" /><p>Photo</p></div>
          <div><app-avatar [name]="match?.person?.name" [size]="120"></app-avatar><p>Best match</p></div>
        </div>
        <h2 [style.color]="match ? '#1B7F3B' : null">{{ enrolled === 0 ? 'No one is enrolled yet' : match?.person?.name ?? 'Unknown person' }}</h2>
        <p>{{ enrolled === 0 ? 'Enroll a palm first, then identify.'
          : match ? 'Match score ' + (match.score | number:'1.2-2') + ' (threshold ' + threshold + ')'
          : 'No enrolled person scored above ' + threshold + '.' }}</p>
        <div class="card" *ngIf="enrolled > 0">
          <b>Top matches · {{ countText }} searched in {{ millis }} ms</b>
          <div class="row" *ngFor="let c of candidates">
            <app-avatar [name]="c.person.name" [size]="40"></app-avatar>
            <span class="name">{{ c.person.name }}<meter min="0" max="1" [value]="c.score"></meter></span>
            <span>{{ c.score | number:'1.2-2' }}</span>
          </div>
        </div>
        <ion-button expand="block" (click)="nav.back()">Done</ion-button>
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
  styles: [`
    .pair { display: flex; justify-content: space-evenly; align-items: center; }
    .pair img { width: 140px; height: 140px; object-fit: cover; border-radius: 20px; }
    .row { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
    .name { flex: 1; text-align: left; } meter { display: block; width: 100%; }
  `],
})
export class IdentifyPage implements OnInit {
  readonly threshold = Config.matchThreshold.toFixed(2);
  preview = '';
  error = '';
  candidates: Match[] = [];
  match?: Match;
  enrolled = 0;
  countText = '';
  millis = 0;
  readonly nav = inject(NavController);
  private readonly route = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);

  async ngOnInit() {
    try {
      const result = await analyze(this.route.snapshot.queryParams['uri']);
      const store = await getStore();
      const start = Date.now();
      this.candidates = await store.search(result.template, Config.topMatches);
      this.millis = Date.now() - start;
      const best = this.candidates[0];
      this.match = best && best.score > Config.matchThreshold ? best : undefined;
      this.enrolled = store.people.length;
      this.countText = people(this.enrolled);
      this.preview = result.preview;
    } catch (e) {
      this.error = errorText(e);
    }
    this.cdr.detectChanges();
  }
}
