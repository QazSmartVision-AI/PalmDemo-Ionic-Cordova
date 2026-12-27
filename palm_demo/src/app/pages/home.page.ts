import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { ActionSheetController, AlertController, NavController } from '@ionic/angular';
import { errorText, getSdk, people, pickPhoto } from '../sdk/sdk';
import { getStore } from '../sdk/store';
import { IONIC } from '../ui/ionic';

/** Home: Enroll, Identify, the list of enrolled palms, the quickstart and the license status. */
@Component({
  standalone: true,
  selector: 'app-home',
  imports: [CommonModule, ...IONIC],
  template: `
    <ion-content>
      <header>
        <div class="brand"><img src="assets/qazsmartvision-logo.png" alt="" /> QazSmartVision.AI</div>
        <h1>Palm Demo</h1>
        <p>On-device palm recognition</p>
      </header>
      <div class="ion-padding">
        <button class="card row" *ngFor="let c of cards" (click)="c.open()">
          <span class="icon"><ion-icon [name]="c.icon" [style.color]="c.color"></ion-icon></span>
          <span class="text"><b>{{ c.title }}</b><small [style.color]="c.color">{{ c.subtitle }}</small></span>
          <ion-icon name="chevron-forward-outline"></ion-icon>
        </button>
      </div>
    </ion-content>`,
  styles: [`
    header { color: #fff; padding: calc(env(safe-area-inset-top) + 14px) 24px 18px; background: linear-gradient(135deg, #0A2A5C, #2F74E0); }
    .brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; } .brand img { width: 40px; height: 40px; }
    h1 { font-size: 36px; font-weight: 700; margin: 12px 0 6px; } p { margin: 0; color: #A9D0F5; }
    .row { display: flex; align-items: center; gap: 16px; width: 100%; border: none; text-align: left; color: inherit; font: inherit; }
    .icon { width: 52px; height: 52px; border-radius: 14px; background: rgba(47,116,224,.15); display: flex; align-items: center; justify-content: center; font-size: 26px; color: #1F5FC9; flex: none; }
    .text { flex: 1; } .text b { display: block; } .text small { color: var(--ion-color-medium); font-size: 14px; }
  `],
})
export class HomePage {
  private license: { ok?: boolean; text: string } = { text: 'Checking…' };
  private count = 0;
  private readonly nav = inject(NavController);
  private readonly sheets = inject(ActionSheetController);
  private readonly alerts = inject(AlertController);
  private readonly cdr = inject(ChangeDetectorRef);
  cards = this.build();

  async ionViewWillEnter() {
    getStore().then((store) => this.update(() => (this.count = store.people.length)));
    try {
      await getSdk();
      this.update(() => (this.license = { ok: true, text: 'Activated' }));
    } catch (e) {
      this.update(() => (this.license = { ok: false, text: `Not activated · ${errorText(e)}` }));
    }
  }

  private update(change: () => void) {
    change();
    this.cards = this.build();
    this.cdr.detectChanges();
  }

  private build() {
    const { ok, text } = this.license;
    return [
      { icon: 'person-add-outline', title: 'Enroll palm', subtitle: 'From a photo or the camera', color: '', open: () => this.choose('Enroll palm', 'enroll') },
      { icon: 'hand-left-outline', title: 'Identify palm', subtitle: 'Live camera or a photo', color: '', open: () => this.choose('Identify palm', 'identify') },
      { icon: 'people-outline', title: 'Enrolled palms', subtitle: people(this.count), color: '', open: () => this.nav.navigateForward('/enrolled') },
      { icon: 'book-outline', title: 'Quickstart', subtitle: 'Add the SDK, read a first result', color: '', open: () => this.nav.navigateForward('/quickstart') },
      { icon: ok === false ? 'alert-circle-outline' : 'shield-checkmark-outline', title: 'License', subtitle: text,
        color: ok === undefined ? '' : ok ? '#1B7F3B' : '#BA1A1A', open: () => this.showLicense() },
    ];
  }

  private async choose(header: string, action: 'enroll' | 'identify') {
    const sheet = await this.sheets.create({
      header,
      buttons: [
        { text: 'Live camera', handler: () => void this.nav.navigateForward(`/live-${action}`) },
        { text: 'Choose from gallery', handler: () => void this.gallery(action) },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async gallery(action: string) {
    const uri = await pickPhoto();
    if (uri) this.nav.navigateForward(`/${action}`, { queryParams: { uri } });
  }

  private async showLicense() {
    const alert = await this.alerts.create({
      header: 'Palm SDK license',
      message: `Status: ${this.license.ok ? 'Activated' : this.license.text} · This app: ${await qsvpalm.applicationId()}`,
      buttons: ['OK'],
    });
    await alert.present();
  }
}
