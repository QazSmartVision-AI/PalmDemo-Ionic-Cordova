<div align="center">

<img src="https://github.com/user-attachments/assets/68c41b0f-2298-420b-b847-31165faaa502" alt="QazSmartVision.AI" width="480">

# Palm SDK — Ionic / Cordova samples

**Palm detection and palm recognition for Ionic / Cordova, on Android and iOS.**<br>
Everything runs on the device, with no network connection.

![Android 7.0+](https://img.shields.io/badge/Android-7.0%2B-3DDC84?logo=android&logoColor=white)
![iOS 16+](https://img.shields.io/badge/iOS-16%2B-000000?logo=apple&logoColor=white)
![Cordova 13](https://img.shields.io/badge/Cordova-13-4C4C4C?logo=apachecordova&logoColor=white)
![On-device](https://img.shields.io/badge/runs-100%25%20on--device-success)

[Screenshots and video](#sample-app-screenshots-and-video) · [Sample app](#sample-app) · [Cordova plugin](#cordova-plugin) · [Requirements](#requirements) · [Build and run](#build-and-run) · [Licenses](#licenses)

</div>

## Sample app screenshots and video

<p align="center">
  <a href="https://pub-61ba5c5d7d794c4bbe52260a9e3aec89.r2.dev/palm-sdk/phone-demo.mp4"><img src="https://github.com/user-attachments/assets/fe3457bd-76e6-4989-a06f-10ed3e4cf421" width="280" alt="Palm Demo enrolling a palm and identifying it with the live camera"></a><br>
  <em>Recorded on an iPhone with the iOS sample app. <a href="https://pub-61ba5c5d7d794c4bbe52260a9e3aec89.r2.dev/palm-sdk/phone-demo.mp4">Watch the full video</a>.</em>
</p>

<p align="center">
  <a href="https://github.com/user-attachments/assets/79f4c765-9e09-49e2-beef-a8818319edcb"><img src="https://github.com/user-attachments/assets/79f4c765-9e09-49e2-beef-a8818319edcb" width="24%" alt="Palm Demo home screen with enroll, identify, enrolled palms and Quickstart options"></a>
  <a href="https://github.com/user-attachments/assets/74a17a93-7dfc-4c7c-bde0-12e4554f7174"><img src="https://github.com/user-attachments/assets/74a17a93-7dfc-4c7c-bde0-12e4554f7174" width="24%" alt="Enrolling a palm from the live camera, with the palm outlined in the frame"></a>
  <a href="https://github.com/user-attachments/assets/37bf2b6a-9cd1-47a5-9a75-0536285664dc"><img src="https://github.com/user-attachments/assets/37bf2b6a-9cd1-47a5-9a75-0536285664dc" width="24%" alt="Live camera identifying an enrolled palm with a match score of 0.86"></a>
  <a href="https://github.com/user-attachments/assets/7c96e9cc-be2a-4f9b-b5bc-7a8fc932465b"><img src="https://github.com/user-attachments/assets/7c96e9cc-be2a-4f9b-b5bc-7a8fc932465b" width="24%" alt="Photo identified as an enrolled person with a match score of 0.92"></a><br>
  <em>Home, live enrollment, live identification, and identification from a photo.</em>
</p>

## Sample app

This repository contains the Palm SDK plugin (`cordova-plugin-qsvpalm/`) and the sample app (`palm_demo/`).

```text
PalmDemo-Ionic-Cordova/
├── palm_demo/                        Palm Demo sample, with the in-app Quickstart (Ionic, Angular)
└── cordova-plugin-qsvpalm/           Palm SDK plugin, with the Android AAR and iOS XCFramework
```

- **Palm Demo:** enroll palms from the photo library or the live camera, identify from a photo or
  the live camera, and browse or delete enrolled palms.

The live camera has two modes. **Stop on match** (the default) stops as soon as an enrolled person
is recognized. **Real-time** keeps identifying. When enrolling, the app asks for the whole palm in
the center of the frame and rejects cut-off or blurred scans.

## Cordova plugin

`cordova-plugin-qsvpalm` is the same Palm SDK as the native Android and iOS libraries, packaged for Cordova. It uses the same models, the same license and the same templates. Only the calls are different: JavaScript or TypeScript instead of Kotlin or Swift. For the SDK itself, see the [SDK README](https://github.com/QazSmartVision-AI/PalmSDK-Android-iOS#readme).

### Add the package

Copy `cordova-plugin-qsvpalm/` next to your app and, from your app's folder, add it:

```sh
cordova plugin add ../cordova-plugin-qsvpalm
```

Then rebuild the app. The Android library and the iOS framework are included in the plugin.

### Platform setup

Set these in your app's `config.xml`:

```xml
<preference name="GradlePluginKotlinEnabled" value="true" />
<preference name="AndroidXEnabled" value="true" />
<preference name="android-minSdkVersion" value="24" />
<preference name="deployment-target" value="16.0" />
```

The plugin adds the camera permission (and, on iOS, the photo library usage text) and keeps the native library unstripped.

### Use it

Create the SDK once, after `deviceready`. Creating it checks the license and loads the models.

```js
await qsvpalm.create(license);                        // rejects with an error code

const photo = await qsvpalm.analyzePhoto(uri);
if (photo.palm?.usable) {
  const template = photo.template;                    // 512 bytes, base64
  // photo.sharpness: the sample requires 0.4 to enroll
  const score = await qsvpalm.verify(template, enrolledTemplate);
  const samePalm = score > 0.71;
}
```

To compare one template with many, use `qsvpalm.scores(template, enrolledTemplates)`. TypeScript definitions ship with the plugin (`types/index.d.ts`).

### Live camera

`qsvpalm.startCamera` shows the camera preview behind the page, so make the page transparent. It sends one frame at a time: call `qsvpalm.extractFrame()` for that frame's template, then `qsvpalm.releaseFrame()` for the next one.

```js
qsvpalm.startCamera({
  facing: 'back',
  onFrame: async (frame) => {
    if (frame.palm?.usable) {
      const { template } = await qsvpalm.extractFrame();
      // compare the template
    }
    await qsvpalm.releaseFrame();
  },
  onError: (error) => console.warn(error.message),
});

await qsvpalm.stopCamera();                           // when you leave the screen
```

Plugin results arrive outside Angular's zone, so the sample calls `ChangeDetectorRef.detectChanges()` after them. See its [camera page](palm_demo/src/app/pages/camera.page.ts).

### Errors

If the license check fails, `qsvpalm.create` rejects, and its `code` tells you why:

| `error.code` | Cause |
| --- | --- |
| `licenseInvalid` | The license is missing or malformed, is for another platform, or doesn't include Palm. |
| `licenseAppMismatch` | The license doesn't cover this app's application ID or bundle identifier. |
| `licenseExpired` | The license has expired. |

## Requirements

- Node.js and npm (a version that Angular 22 supports), and Cordova (`npm i -g cordova`)
- Android SDK (API 36), JDK 17 or 21, and Gradle on your `PATH`; for iOS, a Mac with Xcode
- A device with Android 7.0 (API 24) or later, or iOS 16 or later

The SDK runs on Android (arm64-v8a, armeabi-v7a, x86, x86_64), iOS devices (arm64) and the iOS Simulator (arm64 and x86_64).
The x86 and x86_64 libraries have not been tested yet. The live camera needs a real device.

## Build and run

1. Clone the repository and build the web app:

   ```sh
   cd palm_demo
   npm install
   npx ng build
   ```

2. Connect a device. For Android:

   ```sh
   cordova platform add android
   cordova run android
   ```

   For iOS:

   ```sh
   cordova platform add ios
   cordova run ios
   ```

After changing the web code, run `npx ng build` again before `cordova run`. For an iPhone, open
`palm_demo/platforms/ios/App.xcworkspace` and choose your development team under
**Signing & Capabilities**.

The included licenses cover the application ID and bundle identifier
`ai.qazsmartvision.palmdemo`. For your own, [request a license](#licenses). A bundle identifier can
belong to only one Apple team, so if Xcode cannot register it for yours, use your own.

## Licenses

The SDK needs a license to run. Pass it as a string that starts with `QSVL1.`. A license is for one
platform and covers the application IDs or bundle identifiers it names, so Android and iOS each need
their own. The sample app includes development licenses (`palm_demo/src/app/sdk/config.ts`), valid through
December 31, 2027, which do not unlock your own app.

### Get a license

**Free 30-day trial (self-service).** Sign up at the [License Portal](https://lic.qazsmartvision.com/)
with your company name and work email. The sign-in code arrives by email. Then:

1. Choose **Palm SDK** and **Android** or **iOS**.
2. Enter your application ID or bundle identifier, for example `com.yourcompany.yourapp`. You can
   enter several, one per line or separated by commas, or a prefix ending in `.*` to cover every
   identifier under it.
3. Click **Generate trial license**. The key appears in a dialog. Copy it, and it stays under
   **License history**. Download the `.txt` file if you prefer.

iOS bundle identifiers use letters, digits, hyphens and dots, and must not contain underscores.

**Perpetual license (paid).** For a license with no expiry date, or for longer terms, email
[info@qazsmartvision.com](mailto:info@qazsmartvision.com) with your company, the platforms you need,
and your application IDs. Our team issues the license after payment.

The SDK includes ncnn (BSD-3-Clause), and OpenMP on iOS.

## Support

Questions about the SDK, licenses or the sample: [info@qazsmartvision.com](mailto:info@qazsmartvision.com).
