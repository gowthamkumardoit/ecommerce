// Generated from google-services.json for the e-comm-div project.
// Regenerate via `flutterfire configure --project=e-comm-div` when adding iOS/web/macOS.

import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb, TargetPlatform;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      default:
        throw UnsupportedError(
          'Platform not configured. Run `flutterfire configure --project=e-comm-div` to add it.',
        );
    }
  }

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyDDjdkyWhuai3jnCPW3xow7HDAgPfrS224',
    appId: '1:401312941093:android:03355bfe2cfe7885406bcc',
    messagingSenderId: '401312941093',
    projectId: 'e-comm-div',
    storageBucket: 'e-comm-div.firebasestorage.app',
  );

  // Web / iOS — placeholder app IDs until you run flutterfire configure with those platforms.
  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyDDjdkyWhuai3jnCPW3xow7HDAgPfrS224',
    appId: '1:401312941093:web:placeholder',
    messagingSenderId: '401312941093',
    projectId: 'e-comm-div',
    storageBucket: 'e-comm-div.firebasestorage.app',
    authDomain: 'e-comm-div.firebaseapp.com',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyDDjdkyWhuai3jnCPW3xow7HDAgPfrS224',
    appId: '1:401312941093:ios:placeholder',
    messagingSenderId: '401312941093',
    projectId: 'e-comm-div',
    storageBucket: 'e-comm-div.firebasestorage.app',
    iosBundleId: 'com.kayon.drape',
  );
}
