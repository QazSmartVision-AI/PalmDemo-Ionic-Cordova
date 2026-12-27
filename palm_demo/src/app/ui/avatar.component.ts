import { Component, Input } from '@angular/core';

const COLORS = ['#1F5FC9', '#00796B', '#2E7D32', '#8E24AA', '#C2185B', '#D84315', '#5D4037', '#455A64'];

/**
 * The round pictures that stand for people: the name's initial on a color, or a hand on gray
 * for a palm that matches nobody. A palm crop is biometric data, so none is shown or stored.
 */
@Component({
  standalone: true,
  selector: 'app-avatar',
  template: `<div [style.width.px]="size" [style.height.px]="size" [style.fontSize.px]="size * 0.46"
    [style.background]="color">{{ letter }}</div>`,
  styles: [`div { border-radius: 50%; display: flex; align-items: center; justify-content: center;
    color: #fff; font-weight: 700; margin: 0 auto; flex: none; }`],
})
export class AvatarComponent {
  @Input() name?: string;
  @Input() size = 96;

  get letter() {
    const clean = this.name?.trim();
    if (clean === undefined) return '✋';
    return clean ? String.fromCodePoint(clean.codePointAt(0)!).toUpperCase() : '?';
  }

  get color() {
    if (this.name === undefined) return '#8A9397';
    // The same string hash as the Android demo, so a name gets the same color there.
    let hash = 0;
    for (const ch of this.name.trim().toLowerCase()) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
    return COLORS[((hash % COLORS.length) + COLORS.length) % COLORS.length];
  }
}
