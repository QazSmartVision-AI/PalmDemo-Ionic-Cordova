import type { AlertController } from '@ionic/angular';

/**
 * Shows a message with an OK button. Not window.alert(): on the iPhone it did not appear over the
 * live camera, and the page stayed blocked behind it.
 */
export async function notify(alerts: AlertController, message: string) {
  const dialog = await alerts.create({ message, buttons: ['OK'] });
  await dialog.present();
}
