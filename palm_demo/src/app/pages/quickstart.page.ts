import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { IONIC } from '../ui/ionic';

/** How to add the SDK and read a first result. Long-press the code to copy it. */
@Component({
  standalone: true,
  selector: 'app-quickstart',
  imports: [CommonModule, ...IONIC],
  template: `
  <ion-header>
    <ion-toolbar>
      <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
      <ion-title>Quickstart</ion-title>
    </ion-toolbar>
  </ion-header>
    <ion-content class="ion-padding">
      <p>Detect and compare palms on the device, in a photo or a camera frame.</p>
      <section *ngFor="let s of steps; let i = index">
        <h3>{{ i + 1 }}. {{ s[0] }}</h3>
        <small class="mute">{{ s[1] }}</small>
        <pre class="card">{{ s[2] }}</pre>
      </section>
    </ion-content>`,
  styles: [`h3 { font-size: 16px; margin-bottom: 4px; } pre { overflow: auto; font-size: 12px; user-select: text; -webkit-user-select: text; }`],
})
export class QuickstartPage {
  readonly steps = [
    ['Add the plugin', 'Then rebuild the app', `cordova plugin add ../cordova-plugin-qsvpalm`],
    ['Create the SDK', 'Once, after deviceready, with the license for your app ID', `await qsvpalm.create(license);`],
    ['Read a photo', 'A file or content URI', `const photo = await qsvpalm.analyzePhoto(uri);
if (photo.palm?.usable) {
  const template = photo.template;
}`],
    ['Camera frames', 'One frame at a time, until released. Make the page transparent', `qsvpalm.startCamera({
  facing: 'back',
  onFrame: async (frame) => {
    if (frame.palm?.usable) {
      const { template } =
        await qsvpalm.extractFrame();
    }
    qsvpalm.releaseFrame();
  },
});`],
    ['Compare', 'Scores above 0.71 are the same palm', `const score = await qsvpalm.verify(first, second);
const samePalm = score > 0.71;`],
  ];
}
