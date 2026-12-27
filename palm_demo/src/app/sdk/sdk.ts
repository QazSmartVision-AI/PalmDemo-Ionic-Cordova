import { Config } from './config';

let loaded: Promise<void> | undefined;

/** Resolves once Cordova and its plugins are ready. */
export const ready = new Promise<void>((resolve) => document.addEventListener('deviceready', () => resolve()));

/** Loads the SDK on first use with this app's license; rejects if the license can't be used. */
export const getSdk = () =>
  (loaded ??= ready
    .then(() => qsvpalm.create(Config.license))
    .catch((error) => {
      loaded = undefined; // try again next time
      throw error;
    }));

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : `Something went wrong: ${String(error)}`;

export const people = (count: number) => `${count} ${count === 1 ? 'person' : 'people'}`;

/** Picks a photo from the gallery; null if cancelled. */
export function pickPhoto(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    (navigator as any).camera.getPicture(
      (uri: string) => resolve(uri || null),
      (message: string) =>
        /cancel|no image|selected/i.test(String(message)) ? resolve(null) : reject(new Error(String(message))),
      // 1 = a file URI, from the photo library (0). The native side scales it down.
      { destinationType: 1, sourceType: 0, mediaType: 0 },
    );
  });
}
