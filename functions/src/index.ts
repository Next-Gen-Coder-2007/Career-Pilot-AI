import { createHash, randomInt } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { sendVerificationOtpEmail } from './email.js';

initializeApp();
const db = getFirestore();
const auth = getAuth();

const smtpHost = defineSecret('SMTP_HOST');
const smtpPort = defineSecret('SMTP_PORT');
const smtpUser = defineSecret('SMTP_USER');
const smtpPass = defineSecret('SMTP_PASS');
const smtpFrom = defineSecret('SMTP_FROM');

function hashCode(uid: string, code: string): string {
  return createHash('sha256').update(`${uid}:${code}`).digest('hex');
}

/**
 * 2nd Gen Callable Function: sends a 6-digit email verification code via Nodemailer.
 */
export const sendVerificationEmail = onCall(
  {
    secrets: [smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Authentication is required.');
    }

    const uid = request.auth.uid;
    const userRecord = await auth.getUser(uid);
    if (!userRecord.email) {
      throw new HttpsError('failed-precondition', 'User account has no email address.');
    }
    if (userRecord.emailVerified) {
      return { alreadyVerified: true };
    }

    const host = smtpHost.value() || process.env.SMTP_HOST || '';
    const port = Number(smtpPort.value() || process.env.SMTP_PORT || '587');
    const user = smtpUser.value() || process.env.SMTP_USER || '';
    const pass = smtpPass.value() || process.env.SMTP_PASS || '';
    const from = smtpFrom.value() || process.env.SMTP_FROM || user;

    if (!host || !user || !pass) {
      throw new HttpsError(
        'failed-precondition',
        'SMTP secrets (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured on Cloud Functions.'
      );
    }

    const code = String(randomInt(100000, 1000000));
    const expiresAt = Date.now() + 15 * 60 * 1000;

    await db.doc(`emailVerifications/${uid}`).set({
      codeHash: hashCode(uid, code),
      expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    });

    await sendVerificationOtpEmail(
      { host, port, user, pass, from },
      userRecord.email,
      userRecord.displayName ?? '',
      code
    );

    return { sent: true, expiresInMinutes: 15 };
  }
);

/**
 * 2nd Gen Callable Function: verifies the 6-digit OTP and marks Firebase Auth emailVerified = true.
 */
export const verifyEmailCode = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }

  const uid = request.auth.uid;
  const code = String(request.data?.code ?? '').trim();
  if (!/^\d{6}$/.test(code)) {
    throw new HttpsError('invalid-argument', 'Enter a valid 6-digit verification code.');
  }

  const verificationRef = db.doc(`emailVerifications/${uid}`);
  const snap = await verificationRef.get();
  if (!snap.exists) {
    throw new HttpsError(
      'not-found',
      'No active verification code found. Please request a new code.'
    );
  }

  const data = snap.data() as {
    codeHash: string;
    expiresAt: number;
    attempts: number;
  };

  if (Date.now() > data.expiresAt) {
    await verificationRef.delete();
    throw new HttpsError('deadline-exceeded', 'Verification code expired. Request a new code.');
  }

  if (data.attempts >= 5) {
    await verificationRef.delete();
    throw new HttpsError(
      'resource-exhausted',
      'Too many failed attempts. Please request a new verification code.'
    );
  }

  if (hashCode(uid, code) !== data.codeHash) {
    await verificationRef.update({ attempts: data.attempts + 1 });
    throw new HttpsError('invalid-argument', 'Incorrect verification code.');
  }

  await auth.updateUser(uid, { emailVerified: true });
  await db.doc(`users/${uid}`).set(
    {
      email_verified: true,
      updated_at: new Date().toISOString(),
    },
    { merge: true }
  );
  await verificationRef.delete();

  return { verified: true };
});

/**
 * 2nd Gen Callable Function: validates and recalculates a user's readiness score server-side.
 */
export const recalculateReadiness = onCall({ enforceAppCheck: false }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }

  const uid = request.auth.uid;
  const skillsSnap = await db.collection(`users/${uid}/skills`).get();

  let total = 0;
  let earned = 0;
  skillsSnap.forEach((doc) => {
    const data = doc.data() as { level?: string; source?: string };
    total += 1;
    const base =
      data.level === 'advanced'
        ? 100
        : data.level === 'intermediate'
          ? 70
          : data.level === 'beginner'
            ? 35
            : 0;
    const weight = data.source === 'demonstrated' ? 1.0 : 0.5;
    earned += base * weight;
  });

  const readinessScore = total > 0 ? Math.round(earned / total) : 0;
  await db.doc(`users/${uid}`).set(
    {
      readiness_score: readinessScore,
      updated_at: new Date().toISOString(),
    },
    { merge: true }
  );

  return { readinessScore };
});

/**
 * 2nd Gen Firestore Trigger: creates a welcome notification when onboarding completes.
 */
export const onProfileUpdated = onDocumentWritten('users/{userId}', async (event) => {
  const before = event.data?.before?.data() as { onboarding_completed?: boolean } | undefined;
  const after = event.data?.after?.data() as { onboarding_completed?: boolean; full_name?: string } | undefined;

  if (!before?.onboarding_completed && after?.onboarding_completed) {
    const uid = event.params.userId;
    await db.collection(`users/${uid}/notifications`).add({
      title: 'Profile Personalized',
      message: `Welcome ${after.full_name || 'Student'}! Take your adaptive assessment to verify your skills.`,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }
});
