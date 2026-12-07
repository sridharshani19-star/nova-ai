import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { firebaseConfig } from "./firebaseConfig.ts";

const useEmulator = import.meta.env.VITE_USE_EMULATOR === "true";
export const isConfigured = useEmulator || !Object.values(firebaseConfig).some((v) => String(v).startsWith("PASTE_") || String(v).includes("PASTE_"));

const app = initializeApp(isConfigured ? (useEmulator ? { ...firebaseConfig, apiKey: "demo", projectId: "demo-nova", appId: "demo" } : firebaseConfig)
  : { apiKey: "x", projectId: "unconfigured", appId: "x" });
export const auth = getAuth(app);
// Offline cache: data stays available without internet and syncs when back online.
export const db = initializeFirestore(app, useEmulator ? { ignoreUndefinedProperties: true } : { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
if (useEmulator) { connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); connectFirestoreEmulator(db, "127.0.0.1", 8080); }
