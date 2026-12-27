// Shared Ionic standalone components and icons, so each page can `imports: [CommonModule, ...IONIC]`.
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonButton, IonContent, IonIcon,
  IonSpinner, IonInput,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline, arrowBackOutline, bookOutline, cameraReverseOutline, checkmarkCircle, chevronForwardOutline, closeOutline,
  handLeftOutline, peopleOutline, personAddOutline, shieldCheckmarkOutline, trashOutline,
} from 'ionicons/icons';

export const IONIC = [
  IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonButton, IonContent, IonIcon,
  IonSpinner, IonInput,
];

/** Registers the ionicons the app uses (call once at bootstrap). */
export function registerAppIcons(): void {
  addIcons({
    alertCircleOutline, arrowBackOutline, bookOutline, cameraReverseOutline, checkmarkCircle, chevronForwardOutline, closeOutline,
    handLeftOutline, peopleOutline, personAddOutline, shieldCheckmarkOutline, trashOutline,
  });
}
