import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import type { Frame } from 'cordova-plugin-qsvpalm/types';
import { Config } from '../sdk/config';
import { HINT_NO_PALM, HINT_STILL, IDENTIFICATION, PalmGate } from '../sdk/gate';
import { getStore } from '../sdk/store';
import { AvatarComponent } from '../ui/avatar.component';
import { IONIC } from '../ui/ionic';
import { CameraPage } from './camera.page';

const STOP_ON_MATCH = 'stopOnMatch';

/**
 * Identifies from the live camera (1:N). "Real-time" keeps analyzing and updating the result;
 * "Stop on match" stops once a palm is identified as an enrolled person and shows the result.
 */
@Component({
  standalone: true,
  selector: 'app-live-identify',
  imports: [CommonModule, AvatarComponent, ...IONIC],
  template: `
  <ion-content [fullscreen]="true" [scrollY]="false">
    <div class="camera" *ngIf="!error">
      <div class="scrim"></div>
      <div class="guide" *ngIf="guideStyle as g" [ngStyle]="g"></div>
      <div class="box" *ngIf="boxStyle as b" [ngStyle]="b" [style.borderColor]="box!.color">
        <span *ngIf="box!.label" [style.background]="box!.color">{{ box!.label }}</span>
      </div>
      <div class="top">
        <button class="glass" aria-label="Close" (click)="close()"><ion-icon name="close-outline"></ion-icon></button>
        <b>Identify palm</b>
        <button class="glass" aria-label="Switch camera" (click)="switchCamera()"><ion-icon name="camera-reverse-outline"></ion-icon></button>
      </div>
      <div class="timing">{{ timing }}</div>
      <div class="bottom"><div class="panel" *ngIf="result as r">
       <app-avatar [name]="r.name" [size]="64"></app-avatar>
       <div>
         <b [style.color]="r.name ? '#6DD58C' : '#fff'">{{ r.name ?? (r.enrolled === 0 ? 'No one is enrolled yet' : 'Unknown person') }}</b>
         <small>{{ r.name ? 'Match score ' + (r.score | number:'1.2-2') + ' (threshold ' + threshold + ')'
             : r.enrolled === 0 ? 'Enroll a palm first, then identify.'
             : 'Closest score ' + (r.score | number:'1.2-2') + ' (threshold ' + threshold + ')' }}</small>
       </div>
     </div>
     <span class="hint" *ngIf="!result">{{ hint }}</span>
     <div class="modes">
       <button [class.on]="!stopOnMatch" (click)="setMode(false)">Real-time</button>
       <button [class.on]="stopOnMatch" (click)="setMode(true)">Stop on match</button>
     </div></div>
      <div class="sheet match" *ngIf="match as m">
       <div class="bar">
         <button aria-label="Scan again" (click)="scanAgain()"><ion-icon name="arrow-back-outline"></ion-icon></button>
         <b>Person identified</b>
       </div>
       <div class="who">
         <app-avatar [name]="m.name" [size]="144"></app-avatar>
         <ion-icon name="checkmark-circle"></ion-icon>
         <h1>{{ m.name }}</h1>
         <p class="mute">Match score {{ m.score | number:'1.2-2' }} (threshold {{ threshold }})</p>
       </div>
       <div class="actions">
         <ion-button fill="outline" (click)="close()">Done</ion-button>
         <ion-button (click)="scanAgain()">Scan again</ion-button>
       </div>
     </div>
    </div>
    <div class="sheet center" *ngIf="error">
      <p>{{ error }}</p>
      <ion-button fill="outline" (click)="close()">Back</ion-button>
    </div>
  </ion-content>`,
  styles: [`
    .panel { display: flex; align-items: center; gap: 16px; padding: 16px; border-radius: 20px; background: rgba(16,20,24,.85); text-align: left; }
    .panel b { display: block; font-size: 18px; } .panel small { opacity: .8; font-size: 13px; }
    .modes { display: flex; margin-top: 12px; padding: 4px; border-radius: 100px; background: rgba(16,20,24,.85); }
    .modes button { flex: 1; border: none; border-radius: 100px; padding: 10px; background: transparent; color: #fff; font-weight: 600; }
    .modes button.on { background: #fff; color: #0A2A5C; }
    .match { justify-content: flex-start; padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); text-align: center; }
    .bar { display: flex; align-items: center; gap: 16px; height: 56px; padding: 0 8px; text-align: left; font-size: 20px; flex: none; }
    .bar button { border: none; background: transparent; color: inherit; font-size: 24px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; }
    .who { flex: 1; padding: 56px 24px 24px; }
    .who > ion-icon { font-size: 40px; color: #1B7F3B; margin-top: 24px; }
    .who h1 { color: #1B7F3B; font-weight: 700; margin: 8px 0 4px; }
    .actions { display: flex; gap: 12px; padding: 8px 24px 24px; }
    .actions ion-button { flex: 1; height: 56px; margin: 0; }
  `],
})
export class LiveIdentifyPage extends CameraPage {
  readonly threshold = Config.matchThreshold.toFixed(2);
  stopOnMatch = localStorage.getItem(STOP_ON_MATCH) !== 'false';
  hint = HINT_NO_PALM;
  result?: { enrolled: number; score: number; name?: string };
  match?: { name: string; score: number };
  private readonly gate = new PalmGate(IDENTIFICATION);

  setMode(stop: boolean) {
    this.stopOnMatch = stop;
    localStorage.setItem(STOP_ON_MATCH, String(stop));
  }

  async onFrame(frame: Frame) {
    const message = this.gate.check(frame.palm, frame.width, frame.height);
    if (message) {
      this.timing = this.timingText(frame);
      this.box = { frame, color: '#A9D0F5' };
      // While the palm settles, keep the last result on screen.
      if (message !== HINT_STILL) {
        this.result = undefined;
        this.hint = message;
      }
      return false;
    }
    const got = await qsvpalm.extractFrame();
    const store = await getStore();
    const best = (await store.search(got.template!, 1))[0];
    const name = best && best.score > Config.matchThreshold ? best.person.name : undefined;
    const score = best?.score ?? 0;
    this.timing = this.timingText(frame, got.extractMs);
    this.box = { frame, color: name ? '#1B7F3B' : '#E39B00', label: name ?? 'Unknown person' };
    this.result = { enrolled: store.people.length, score, name };
    if (!this.stopOnMatch || !name) return false;
    this.holding = true;
    this.match = { name, score };
    return true;
  }

  protected restart() {
    this.gate.reset();
    this.result = undefined;
  }

  scanAgain() {
    this.match = this.result = this.box = undefined;
    this.hint = HINT_NO_PALM;
    this.gate.reset();
    this.resume();
  }
}
