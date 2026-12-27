import { Config } from './config';
import { isCut } from './gate';
import { getSdk } from './sdk';

/** The template and a small copy of one photo. Enrolling also rejects cut-off and blurred palms. */
export async function analyze(uri: string, enrolling = false) {
  await getSdk();
  const photo = await qsvpalm.analyzePhoto(uri, Config.maxImageEdge);
  const { palm } = photo;
  if (!palm) throw new Error('No palm was found in this photo.');
  if (!palm.usable) throw new Error('Show the inner side of the hand, flat and facing the camera.');
  if (enrolling && isCut(palm, photo.width, photo.height)) {
    throw new Error('Part of the palm is cut off. Use a photo with the whole palm inside it.');
  }
  if (enrolling && photo.sharpness! < Config.minSharpness) {
    throw new Error('This photo is too blurry to enroll. Use a sharper one.');
  }
  return { template: photo.template!, preview: `data:image/jpeg;base64,${photo.preview}` };
}
