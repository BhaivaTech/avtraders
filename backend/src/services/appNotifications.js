// src/services/appNotifications.js
// Android notifications for the mobile apps, sent through Firebase Cloud Messaging.
//
// Turned off until FIREBASE_SERVICE_ACCOUNT_FILE points to the service-account
// JSON of the Firebase project. The text never contains the message, a name or a
// number, because it passes through Google and shows on the lock screen.

import fs from 'fs';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import { adminTokensForChats, dropToken, farmerTokensForChat } from '../models/appDeviceModel.js';
import logger from '../utils/logger.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

let account;
function serviceAccount() {
  if (account !== undefined) return account;
  const file = String(process.env.FIREBASE_SERVICE_ACCOUNT_FILE || '').trim();
  account = null;
  if (file) {
    try {
      const { project_id, client_email, private_key } = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!project_id || !client_email || !private_key) throw new Error('not a service-account file');
      account = { project_id, client_email, private_key };
    } catch (err) {
      logger.error({ err: err.message }, '[app-notifications] cannot read the Firebase service account');
    }
  }
  return account;
}

let access = { value: null, expiresAt: 0 };
async function accessToken({ client_email, private_key }) {
  if (access.value && Date.now() < access.expiresAt) return access.value;
  const assertion = jwt.sign({ scope: SCOPE }, private_key, {
    algorithm: 'RS256', issuer: client_email, audience: TOKEN_URL, expiresIn: '1h',
  });
  const { data } = await axios.post(
    TOKEN_URL,
    new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    { timeout: 10000 }
  );
  access = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 120) * 1000 };
  return access.value;
}

async function send(tokens, chatId, title, body) {
  const sa = serviceAccount();
  if (!sa || !tokens.length) return;
  const bearer = await accessToken(sa);
  await Promise.all(tokens.map(async (token) => {
    try {
      await axios.post(
        `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
        {
          message: {
            token,
            notification: { title, body },
            data: { chat_id: String(chatId) },
            // One notification per chat: a newer message replaces the older one.
            android: { priority: 'HIGH', notification: { channel_id: 'messages', tag: `chat-${chatId}` } },
          },
        },
        { timeout: 10000, headers: { Authorization: `Bearer ${bearer}` } }
      );
    } catch (err) {
      const code = err.response?.data?.error?.details?.find((d) => d.errorCode)?.errorCode;
      if (code === 'UNREGISTERED') return dropToken(token); // app was uninstalled
      logger.warn({ status: err.response?.status, code }, '[app-notifications] send failed');
    }
  }));
}

/** Never throws and is not awaited by callers: a chat message must not wait for it. */
export async function notifyChat(chatId, senderRole) {
  if (!serviceAccount()) return;
  try {
    if (senderRole === 'farmer') {
      await send(await adminTokensForChats(), chatId, 'New message from a farmer', 'Open the app to read and reply.');
    } else if (senderRole === 'admin') {
      await send(await farmerTokensForChat(chatId), chatId, 'New reply from AV Traders', 'Open the app to read it.');
    }
  } catch (err) {
    logger.warn({ err: err.message }, '[app-notifications] failed');
  }
}
