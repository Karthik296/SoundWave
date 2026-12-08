import { createContext, useContext, useEffect, useState } from 'react';
import { auth, db, googleProvider } from '../services/firebase';
import {
    onAuthStateChanged,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    updateProfile,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { resolveAccountName } from '../utils/welcomeContent';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showWelcomeNote, setShowWelcomeNote] = useState(false);
    const [welcomeUserName, setWelcomeUserName] = useState('');
    const [welcomeEmailStatus, setWelcomeEmailStatus] = useState('idle');

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
            try {
                if (firebaseUser) {
                    setUser(firebaseUser);
                    let firestoreData = null;
                    try {
                        const ref = doc(db, 'users', firebaseUser.uid);
                        const snap = await getDoc(ref);
                        if (!snap.exists()) {
                            const initialName = resolveAccountName(firebaseUser);
                            await setDoc(ref, {
                                displayName: initialName,
                                email: firebaseUser.email,
                                photoURL: firebaseUser.photoURL || null,
                                likedSongs: [],
                                playlists: [],
                                createdAt: serverTimestamp(),
                                lastLoginAt: serverTimestamp(),
                            });
                            firestoreData = { displayName: initialName };
                        } else {
                            firestoreData = snap.data();
                            await setDoc(ref, {
                                lastLoginAt: serverTimestamp(),
                            }, { merge: true });
                        }
                    } catch (fsErr) {
                        console.warn('Firestore user profile sync failed (continuing signed-in):', fsErr);
                    }

                    const accountName = resolveAccountName(firebaseUser, firestoreData?.displayName);
                    setWelcomeUserName(accountName);

                    const shownKey = `soundwave_welcome_shown_${firebaseUser.uid}`;
                    const mailKey = `soundwave_welcome_email_sent_${firebaseUser.uid}`;
                    let alreadyShown = false;
                    let alreadyEmailed = Boolean(firestoreData?.welcomeEmailSent);
                    try {
                        alreadyShown = localStorage.getItem(shownKey) === '1';
                        if (localStorage.getItem(mailKey) === '1') alreadyEmailed = true;
                    } catch {
                        // ignore storage errors
                    }

                    if (!alreadyShown) {
                        setShowWelcomeNote(true);
                    }

                    if (alreadyEmailed) {
                        setWelcomeEmailStatus('sent');
                    } else if (firebaseUser.email) {
                        fetch('/api/send-welcome', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                email: firebaseUser.email,
                                name: accountName,
                                siteUrl: window.location.origin,
                            }),
                        })
                            .then(r => r.json())
                            .then(data => {
                                if (data?.sent) {
                                    setWelcomeEmailStatus('sent');
                                    try { localStorage.setItem(mailKey, '1'); } catch { /* ignore */ }
                                    setDoc(doc(db, 'users', firebaseUser.uid), {
                                        welcomeEmailSent: true,
                                        welcomeEmailSentAt: serverTimestamp(),
                                    }, { merge: true }).catch(() => {});
                                }
                            })
                            .catch(() => {});
                    }
                } else {
                    setUser(null);
                    setShowWelcomeNote(false);
                    setWelcomeUserName('');
                    setWelcomeEmailStatus('idle');
                }
            } finally {
                setLoading(false);
            }
        });
        return unsub;
    }, []);

    const dismissWelcomeNote = () => {
        if (user?.uid) {
            try {
                localStorage.setItem(`soundwave_welcome_shown_${user.uid}`, '1');
            } catch {
                // ignore storage errors
            }
        }
        setShowWelcomeNote(false);
    };

    const openWelcomeNote = () => {
        if (user) {
            setWelcomeUserName(prev => prev || resolveAccountName(user));
            setShowWelcomeNote(true);
        }
    };

    const loginWithGoogle = () => signInWithPopup(auth, googleProvider);

    const loginWithEmail = (email, password) =>
        signInWithEmailAndPassword(auth, email, password);

    const registerWithEmail = async (email, password, name) => {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: name });
        return cred;
    };

    const updateUserProfile = async (displayName, photoURL) => {
        if (!auth.currentUser) throw new Error("No user logged in");

        // Update Firebase Auth profile
        await updateProfile(auth.currentUser, {
            displayName: displayName || auth.currentUser.displayName,
            photoURL: photoURL !== undefined ? photoURL : auth.currentUser.photoURL
        });

        // Update Firestore document too (best-effort if rules allow)
        try {
            const ref = doc(db, 'users', auth.currentUser.uid);
            await setDoc(ref, {
                displayName: displayName || auth.currentUser.displayName,
                photoURL: photoURL !== undefined ? photoURL : auth.currentUser.photoURL
            }, { merge: true });
        } catch (fsErr) {
            console.warn('Firestore profile update failed:', fsErr);
        }

        // Update local state to reflect changes immediately
        setUser({ ...auth.currentUser });
    };

    const logout = () => signOut(auth);

    return (
        <AuthContext.Provider value={{
            user,
            loading,
            loginWithGoogle,
            loginWithEmail,
            registerWithEmail,
            logout,
            updateUserProfile,
            showWelcomeNote,
            welcomeUserName,
            welcomeEmailStatus,
            dismissWelcomeNote,
            openWelcomeNote,
        }}>
            {!loading && children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
