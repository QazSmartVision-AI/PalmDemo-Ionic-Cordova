import { ChangeDetectorRef, Directive, NgZone, inject } from '@angular/core';
import { NavController } from '@ionic/angular';
import type { Frame } from 'cordova-plugin-qsvpalm/types';
import type { Zone } from '../sdk/gate';
import { errorText, getSdk } from '../sdk/sdk';

export interface Box {
  frame: Frame;
  color: string;
  label?: string;
}

/**
 * The live camera screens. onFrame gets one frame at a time; the next waits for releaseFrame(),
 * called when onFrame returns unless it returns true to hold the camera.
 */
@Directive()
export abstract class CameraPage {
  box?: Box;
  timing = '';
  error = '';
  front = false;
  guide?: Zone['guide'];
  protected holding = false;
  private visible = false;
  private readonly zone = inject(NgZone);
  protected readonly cdr = inject(ChangeDetectorRef);
  protected readonly nav = inject(NavController);
  private readonly onVisibility = () => (document.hidden ? this.stop() : this.start());

  abstract onFrame(frame: Frame): Promise<boolean>;
  protected abstract restart(): void;

  ionViewDidEnter() {
    this.visible = true;
    document.body.classList.add('camera-active');
    document.addEventListener('visibilitychange', this.onVisibility);
    this.start();
  }

  ionViewWillLeave() {
    this.visible = false;
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.stop();
    document.body.classList.remove('camera-active');
  }

  private async start() {
    try {
      await getSdk();
      if (!this.visible) return;
      qsvpalm.startCamera({
        facing: this.front ? 'front' : 'back',
        onFrame: (frame) => this.zone.run(() => this.handle(frame)),
        onError: (e) => this.zone.run(() => {
          this.error = e.message;
          this.cdr.detectChanges();
        }),
      });
    } catch (e) {
      this.error = errorText(e);
    }
    this.cdr.detectChanges();
  }

  private stop() {
    qsvpalm.stopCamera().catch(() => {});
  }

  private async handle(frame: Frame) {
    if (!this.visible || this.holding) return;
    let hold = false;
    try {
      hold = await this.onFrame(frame);
    } catch (e) {
      console.warn(errorText(e)); // a frame released under us (camera switch)
    }
    this.cdr.detectChanges();
    if (!hold) await qsvpalm.releaseFrame();
  }

  switchCamera() {
    this.front = !this.front;
    this.box = undefined;
    this.restart();
    this.stop();
    this.start();
  }

  /** Continues after onFrame held the camera. */
  protected resume() {
    this.holding = false;
    qsvpalm.releaseFrame();
  }

  close() {
    this.nav.back();
  }

  protected timingText(frame: Frame, extractMs?: number) {
    return `Detect ${frame.detectMs} ms · Extract ${extractMs === undefined ? '-' : `${extractMs} ms`}`;
  }

  // The preview fills the screen, so the frame is scaled to cover it and cropped.
  private scale(width: number, height: number) {
    const k = Math.max(window.innerWidth / width, window.innerHeight / height);
    return { k, dx: (window.innerWidth - width * k) / 2, dy: (window.innerHeight - height * k) / 2 };
  }

  get guideStyle() {
    const g = this.guide;
    if (!g) return null;
    const width = this.box?.frame.width ?? 720;
    const height = this.box?.frame.height ?? 1280;
    const { k, dx, dy } = this.scale(width, height);
    return {
      left: `${g.left * width * k + dx}px`, top: `${g.top * height * k + dy}px`,
      width: `${(g.right - g.left) * width * k}px`, height: `${(g.bottom - g.top) * height * k}px`,
    };
  }

  get boxStyle() {
    const palm = this.box?.frame.palm;
    if (!palm) return null;
    const { frame } = this.box!;
    const { k, dx, dy } = this.scale(frame.width, frame.height);
    const left = palm.left * k + dx;
    const right = palm.right * k + dx;
    return {
      left: `${frame.mirrored ? window.innerWidth - right : left}px`, top: `${palm.top * k + dy}px`,
      width: `${right - left}px`, height: `${(palm.bottom - palm.top) * k}px`,
    };
  }
}
