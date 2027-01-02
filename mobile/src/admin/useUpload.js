// Sends a form with files: shows how far it is, keeps the screen on, and can be stopped.
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { api } from '../api';

const TIMEOUT = 30 * 60 * 1000; // a 45 MB book on slow mobile internet
const STUCK = 2 * 60 * 1000; // without this, a lost signal leaves the percentage standing still

export default function useUpload() {
  const [percent, setPercent] = useState(null); // null = not sending
  const [adding, setAdding] = useState(false); // a file is being chosen or copied
  const current = useRef(null); // { stopper, sent }
  const busy = useRef(false);
  useEffect(() => () => current.current?.stopper.abort(), []);

  /** Runs `task` unless one is still running, so two quick taps never send the same thing twice. */
  async function once(task) {
    if (busy.current) return;
    busy.current = true;
    try { await task(); } finally { busy.current = false; }
  }

  /** Runs `task`, which chooses a file. Sending waits for it, so the earlier file is never sent by mistake. */
  async function add(task) {
    setAdding(true);
    try { await task(); } finally { setAdding(false); }
  }

  /** `method`: post or put. A failed upload has `err.unsure` when it may have arrived but no answer came back. */
  async function send(method, path, form) {
    const mine = { stopper: new AbortController(), sent: 0 };
    current.current = mine;
    setPercent(0);
    activateKeepAwakeAsync().catch(() => {});
    let reached = false;
    let stuck = false;
    let timer;
    const progress = (part) => {
      mine.sent = part;
      setPercent(Math.round(part * 100));
      clearTimeout(timer);
      if (part < 0.95) timer = setTimeout(() => { stuck = true; mine.stopper.abort(); }, STUCK);
    };
    try {
      // A quick question first: when this fails, nothing was sent for sure. It also wakes up an
      // old connection, which a file upload cannot do by itself.
      await api.get('/health', { signal: mine.stopper.signal });
      reached = true;
      return await api[method](path, form, {
        timeout: TIMEOUT,
        signal: mine.stopper.signal,
        onProgress: progress,
      });
    } catch (err) {
      if (stuck) err.message = 'The internet stopped, so nothing was sent. Check your network and try again.';
      // A small file can be sent so fast that its progress is never reported.
      err.unsure = reached && err.status === 0 && (mine.sent === 0 || mine.sent > 0.95);
      throw err;
    } finally {
      clearTimeout(timer);
      current.current = null;
      setPercent(null);
      deactivateKeepAwake().catch(() => {});
    }
  }

  const askToStop = () => Alert.alert('Stop sending?', 'It has not finished yet.', [
    { text: 'Keep sending', style: 'cancel' },
    { text: 'Stop', style: 'destructive', onPress: () => current.current?.stopper.abort() },
  ]);
  return { percent, sending: percent !== null, adding, add, once, send, askToStop };
}
