<div align="center">

<img src="https://github.com/user-attachments/assets/68c41b0f-2298-420b-b847-31165faaa502" alt="QazSmartVision.AI" width="480">

# Palm SDK — Ionic / Cordova samples

**Palm detection and palm recognition for Ionic / Cordova, on Android and iOS.**<br>
Everything runs on the device, with no network connection.

![Ionic](https://img.shields.io/badge/Ionic-9-3880FF?logo=ionic&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-standalone-DD0031?logo=angular&logoColor=white)
![Cordova](https://img.shields.io/badge/Apache%20Cordova-13-E8E8E8?logo=apachecordova&logoColor=black)
![Android 7.0+](https://img.shields.io/badge/Android-7.0%2B%20(API%2024)-3DDC84?logo=android&logoColor=white)
![iOS 16+](https://img.shields.io/badge/iOS-16%2B-000000?logo=apple&logoColor=white)
![On-device](https://img.shields.io/badge/runs-100%25%20on--device-success)

[Sample app](#sample-app) · [Build and run](#build-and-run) · [Using the SDK](#using-the-sdk-in-your-app) · [Licenses](#licenses)

</div>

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

## Build and run

### Prerequisites

- **Node.js** and npm, in a version that Angular 22 supports
- **Cordova:** `npm i -g cordova`
- **Android:** Android SDK (API 36), a JDK (17 or 21), and Gradle on your `PATH` the first time
  (Cordova uses it to generate the Gradle wrapper)
- **iOS:** a Mac with Xcode

The SDK includes **arm64-v8a**, **armeabi-v7a**, **x86** and **x86_64** Android libraries; the x86
and x86_64 ones have not been tested yet. The iOS SDK includes device (arm64) and Simulator (arm64
and x86_64) builds. The live camera needs a real device.

### Run the app (Android)

```bash
cd palm_demo
npm install             # also links the sibling plugin via its file: dependency
npx ng build            # builds the Angular web app into www/
cordova platform add android
cordova build android   # packages the APK (add --release for a release build)
```

Install the APK on a connected device:

```bash
adb install -r platforms/android/app/build/outputs/apk/debug/app-debug.apk
```

> **Note.** `ng build` compiles the Angular app into `www/`; `cordova build` then packages it. After
> changing the web code, run both again.

### Run the app (iOS)

```bash
cd palm_demo
npm install
npx ng build
cordova platform add ios
cordova build ios
```

Open `platforms/ios/App.xcworkspace` in Xcode, set your signing team, and run on a device.

The included licenses cover the application ID and bundle identifier
`ai.qazsmartvision.palmdemo`. For your own, [request a license](#licenses). A bundle identifier can
belong to only one Apple team, so if Xcode cannot register it for yours, use your own.

### Change detection

Cordova delivers plugin results outside Angular's zone, so the app calls
`ChangeDetectorRef.detectChanges()` after asynchronous SDK calls.

## Using the SDK in your app

Copy `cordova-plugin-qsvpalm/` next to your Cordova/Ionic app and add it:

```bash
cordova plugin add ../cordova-plugin-qsvpalm
```

The plugin adds the camera permission (and, on iOS, the photo library usage text) and keeps the
native library unstripped. Set these in your app's `config.xml`:

```xml
<preference name="GradlePluginKotlinEnabled" value="true" />
<preference name="AndroidXEnabled" value="true" />
<preference name="android-minSdkVersion" value="24" />
<preference name="deployment-target" value="16.0" />
```

The plugin publishes `window.qsvpalm`. Wait for Cordova's `deviceready`, then:

```ts
await qsvpalm.create(license);                  // checks the license, loads the models

const photo = await qsvpalm.analyzePhoto(uri);  // the photo's path or URI
if (photo.palm?.usable) {
  const template = photo.template!;             // 512 bytes, base64
  // photo.sharpness: the sample requires 0.4 to enroll
}

// Compare two templates (1:1). Above 0.71: the same palm.
const score = await qsvpalm.verify(templateA, templateB);

// 1:N: one score per enrolled template.
const scores = await qsvpalm.scores(probe, enrolledTemplates);
```

Live camera (one preview frame at a time, in real time):

```ts
qsvpalm.startCamera({
  facing: 'back',
  onFrame: async (frame) => {
    // frame.palm: { left, top, right, bottom, confidence, usable } or null
    // frame.width / height / mirrored: map box coordinates to the screen
    if (frame.palm?.usable) {
      const { template } = await qsvpalm.extractFrame();
      // compare or store the template
    }
    await qsvpalm.releaseFrame();               // ask for the next frame
  },
  onError: (error) => console.error(error.message),
});
// ...later
await qsvpalm.stopCamera();
```

Make the page transparent while the camera runs so the native preview shows through (see
`palm_demo/src/app/pages/camera.page.ts` and `src/global.scss`).

TypeScript definitions ship with the plugin (`types/index.d.ts`).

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

### Use your license

Replace the license for your platform in `palm_demo/src/app/sdk/config.ts`, then rebuild.

If the license check fails, `qsvpalm.create` rejects, and its `code` tells you why:

| `error.code` | Cause |
| --- | --- |
| `licenseInvalid` | The license is missing or malformed, is for another platform, or doesn't include Palm. |
| `licenseAppMismatch` | The license doesn't cover this app's application ID or bundle identifier. |
| `licenseExpired` | The license has expired. |

The SDK includes ncnn (BSD-3-Clause), and OpenMP on iOS.

## Support

Questions about the SDK, licenses or the sample: [info@qazsmartvision.com](mailto:info@qazsmartvision.com).
