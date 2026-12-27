import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlertController } from '@ionic/angular';
import type { Frame } from 'cordova-plugin-qsvpalm/types';
import { Config } from '../sdk/config';
import { ENROLLMENT, HINT_NO_PALM, HINT_STILL, PalmGate } from '../sdk/gate';
import { errorText } from '../sdk/sdk';
import { getStore, randomName } from '../sdk/store';
import { IONIC } from '../ui/ionic';
import { notify } from '../ui/notify';
import { CameraPage } from './camera.page';

const SAMPLES = 3;
const SAMPLE_GAP_MS = 400;

/**
 * Enrolls from the live camera without a shutter: takes SAMPLES templates of the same palm while
 * it is held still, then asks for a name.
 */
@Component({
  standalone: true,
  selector: 'app-live-enroll',
  imports: [CommonModule, FormsModule, ...IONIC],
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
        <b>Enroll palm</b>
        <button class="glass" aria-label="Switch camera" (click)="switchCamera()"><ion-icon name="camera-reverse-outline"></ion-icon></button>
      </div>
      <div class="timing">{{ timing }}</div>
      <div class="bottom"><span class="hint">{{ hint }}</span></div>
      <div class="sheet dim" *ngIf="naming as n">
       <div class="card">
         <h2>Name</h2>
         <p class="mute" *ngIf="n.similar">This palm looks like {{ n.similar }}. Saving under the same name adds these scans to them.</p>
         <ion-input fill="outline" aria-label="Name" [(ngModel)]="name"></ion-input>
         <ion-button expand="block" (click)="save()">Enroll</ion-button>
         <ion-button expand="block" fill="outline" (click)="scanAgain()">Scan again</ion-button>
         <ion-button expand="block" fill="outline" (click)="close()">Cancel</ion-button>
       </div>
     </div>
    </div>
    <div class="sheet center" *ngIf="error">
      <p>{{ error }}</p>
      <ion-button fill="outline" (click)="close()">Back</ion-button>
    </div>
  </ion-content>`,
})
export class LiveEnrollPage extends CameraPage {
  override guide = ENROLLMENT.guide;
  hint = HINT_NO_PALM;
  name = '';
  naming?: { samples: string[]; similar?: string; taken: string[] };
  private readonly gate = new PalmGate(ENROLLMENT);
  private templates: string[] = [];
  private lastSample = 0;
  private readonly alerts = inject(AlertController);

  async onFrame(frame: Frame) {
    let message = this.gate.check(frame.palm, frame.width, frame.height);
    let extractMs: number | undefined;
    // A short pause between samples so they are not the same instant.
    if (!message && Date.now() - this.lastSample >= SAMPLE_GAP_MS) {
      // A blurred scan would be stored and weaken every later match.
      const got = await qsvpalm.extractFrame(true, Config.minSharpness);
      extractMs = got.extractMs;
      const first = this.templates[0];
      if (!got.template) message = 'Image is blurry. Hold still';
      else if (first && (await qsvpalm.verify(first, got.template)) <= Config.matchThreshold) {
        message = 'Keep showing the same palm';
      } else {
        this.templates.push(got.template);
        this.lastSample = Date.now();
      }
    }
    const count = this.templates.length;
    this.timing = this.timingText(frame, extractMs);
    this.box = { frame, color: message ? '#A9D0F5' : '#6DD58C' };
    this.hint = message && count === 0 ? message : `${message ?? HINT_STILL}  ${count}/${SAMPLES}`;
    if (count < SAMPLES) return false;

    this.holding = true;
    const store = await getStore();
    const best = (await store.search(this.templates[0]!, 1))[0];
    const similar = best && best.score > Config.matchThreshold ? best.person.name : undefined;
    const taken = store.people.map((p) => p.name);
    this.name = similar ?? randomName(taken);
    this.naming = { samples: [...this.templates], similar, taken };
    return true;
  }

  protected restart() {
    this.gate.reset();
  }

  scanAgain() {
    this.templates = [];
    this.gate.reset();
    this.naming = undefined;
    this.resume();
  }

  async save() {
    if (!this.naming) return; // already saving
    const { samples, taken } = this.naming;
    this.naming = undefined;
    const value = this.name.trim() || randomName(taken);
    let message = `${value} enrolled`;
    try {
      await (await getStore()).enroll(value, samples);
    } catch (e) {
      message = errorText(e);
    }
    // Leave the camera first, so the message is shown on a normal page.
    this.close();
    await notify(this.alerts, message);
  }
}
