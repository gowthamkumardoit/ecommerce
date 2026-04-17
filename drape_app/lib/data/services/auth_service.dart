import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';

class AuthService {
  final FirebaseAuth _auth = FirebaseAuth.instance;
  final FirebaseFirestore _db = FirebaseFirestore.instance;

  Stream<User?> authStateChanges() => _auth.authStateChanges();
  User? get currentUser => _auth.currentUser;

  Future<User?> signInEmail(String email, String password) async {
    final c = await _auth.signInWithEmailAndPassword(email: email, password: password);
    await _ensureProfile(c.user);
    return c.user;
  }

  Future<User?> signUpEmail(String email, String password, String name) async {
    final c = await _auth.createUserWithEmailAndPassword(email: email, password: password);
    await c.user?.updateDisplayName(name);
    await _ensureProfile(c.user, displayName: name);
    return c.user;
  }

  Future<User?> signInWithGoogle() async {
    final google = GoogleSignIn();
    final acct = await google.signIn();
    if (acct == null) return null;
    final auth = await acct.authentication;
    final credential = GoogleAuthProvider.credential(
      accessToken: auth.accessToken,
      idToken: auth.idToken,
    );
    final c = await _auth.signInWithCredential(credential);
    await _ensureProfile(c.user);
    return c.user;
  }

  Future<User?> signInAnonymously() async {
    final c = await _auth.signInAnonymously();
    return c.user;
  }

  Future<void> signOut() async {
    await _auth.signOut();
    try {
      await GoogleSignIn().signOut();
    } catch (_) {}
  }

  Future<void> _ensureProfile(User? user, {String? displayName}) async {
    if (user == null) return;
    final ref = _db.doc('users/${user.uid}');
    final snap = await ref.get();
    if (!snap.exists) {
      await ref.set({
        'uid': user.uid,
        'email': user.email ?? '',
        'displayName': displayName ?? user.displayName ?? '',
        'phone': user.phoneNumber ?? '',
        'photoURL': user.photoURL ?? '',
        'addresses': [],
        'wishlist': [],
        'role': 'customer',
        'createdAt': FieldValue.serverTimestamp(),
      });
    }
  }
}
