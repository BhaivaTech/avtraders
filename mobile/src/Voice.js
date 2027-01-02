// Voice messages: recording one, and playing the ones in a chat.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { clock } from './messages';
import { colors, fonts } from './theme';
import { Icon, IconButton } from './ui';
import { deleteFile } from './uploads';

const LONGEST = 5 * 60; // seconds
// Good enough for speech and small for slow internet: about 240 KB a minute.
const SPEECH = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};
const [TYPE, ENDING] = Platform.OS === 'web' ? ['audio/webm', 'webm'] : ['audio/mp4', 'm4a'];

let stopPlaying = () => {}; // only one voice message plays at a time

export async function askForMicrophone() {
  const { granted } = await requestRecordingPermissionsAsync();
  if (!granted) Alert.alert('Microphone is not allowed', 'To send voice messages, allow the microphone for this app in your phone settings.');
  return granted;
}

function Playing({ uri, seconds, onEnd }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  useEffect(() => {
    stopPlaying();
    stopPlaying = onEnd;
    player.play();
    return () => { if (stopPlaying === onEnd) stopPlaying = () => {}; };
  }, [player, onEnd]);
  useEffect(() => { if (status.didJustFinish) onEnd(); }, [status.didJustFinish, onEnd]);
  useEffect(() => {
    if (!status.error) return;
    onEnd();
    Alert.alert('Could not play the voice message', 'Check your internet and try again.');
  }, [status.error, onEnd]);
  const length = seconds || (Number.isFinite(status.duration) ? status.duration : 0);
  return (
    <Player
      icon={status.playing ? 'pause' : 'play'}
      label={status.playing ? 'Pause voice message' : 'Play voice message'}
      loading={!status.isLoaded}
      part={length ? Math.min(1, status.currentTime / length) : 0}
      time={clock(status.currentTime)}
      onPress={() => (status.playing ? player.pause() : player.play())}
    />
  );
}

const Player = ({ icon, label, loading, part = 0, time, onPress }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.note}>
    <View style={s.round}>{loading ? <ActivityIndicator color={colors.white} /> : <Icon name={icon} size={18} color={colors.white} />}</View>
    <View style={s.track}><View style={[s.played, { width: `${part * 100}%` }]} /></View>
    <Text style={s.time}>{time}</Text>
  </Pressable>
);

/** One voice message. The sound is fetched only when it is played. */
export function VoiceNote({ uri, seconds }) {
  const [on, setOn] = useState(false);
  const onEnd = useCallback(() => setOn(false), []);
  if (on) return <Playing uri={uri} seconds={seconds} onEnd={onEnd} />;
  return <Player icon="play" label={`Play voice message${seconds ? `, ${clock(seconds)}` : ''}`} time={seconds ? clock(seconds) : ''} onPress={() => setOn(true)} />;
}

/**
 * Takes the place of the message box and starts recording at once.
 * onSend   receives { uri, name, type, seconds }. The bar stays until the parent removes it,
 *          so a recording that could not be sent is not lost.
 */
export function VoiceBar({ sending, onSend, onClose }) {
  useKeepAwake();
  const recorder = useAudioRecorder(SPEECH);
  const { durationMillis, isRecording } = useAudioRecorderState(recorder, 250);
  const [ready, setReady] = useState(null);
  const file = useRef(null);
  const finishing = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        stopPlaying();
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix' });
        await recorder.prepareToRecordAsync();
        if (gone) return;
        file.current = recorder.uri;
        recorder.record();
      } catch {
        if (gone) return;
        Alert.alert('Could not record', 'Another app may be using the microphone. Please try again.');
        close.current();
      }
    })();
    return () => {
      gone = true;
      if (file.current) deleteFile(file.current);
      setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
  }, [recorder]);

  /** Stops the recording. Returns it, or null when nothing was heard. */
  const finish = useCallback(() => {
    finishing.current ??= (async () => {
      const seconds = Math.round(recorder.getStatus().durationMillis / 1000);
      try {
        await recorder.stop();
        file.current = recorder.uri || file.current;
        if (!seconds || !file.current) throw new Error('empty');
      } catch {
        Alert.alert('The recording was too short', 'Press the microphone, speak, and then press send.');
        close.current();
        return null;
      }
      const recorded = { uri: file.current, name: `voice-${Date.now()}.${ENDING}`, type: TYPE, seconds };
      setReady(recorded);
      return recorded;
    })();
    return finishing.current;
  }, [recorder]);
  useEffect(() => { if (durationMillis >= LONGEST * 1000) finish(); }, [durationMillis, finish]);

  async function remove() {
    if (!ready) await recorder.stop().catch(() => {});
    onClose();
  }
  async function send() {
    const recorded = ready || await finish();
    if (recorded) onSend(recorded);
  }

  return (
    <View style={s.bar}>
      <IconButton name="trash-2" label="Delete this recording" color={colors.danger} onPress={remove} disabled={!!sending} />
      {ready ? <View style={s.ready}><VoiceNote uri={ready.uri} seconds={ready.seconds} /></View> : (
        <>
          <View style={s.live} accessible accessibilityLabel="Recording">
            <View style={[s.red, !isRecording && s.waiting]} />
            <Text style={s.clock}>{clock(durationMillis / 1000)}</Text>
            <Text style={s.hint} numberOfLines={1}>Recording</Text>
          </View>
          <IconButton name="square" label="Stop and listen" onPress={finish} disabled={!isRecording} />
        </>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel="Send voice message" onPress={send} disabled={!!sending || (!ready && !isRecording)} style={[s.send, sending && s.sendOff]}>
        {sending ? <ActivityIndicator color={colors.white} /> : <Icon name="send" size={20} color={colors.white} />}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 210, minHeight: 48, paddingVertical: 4 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green },
  track: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: '#b9c9a6' },
  played: { height: 5, backgroundColor: colors.greenDark },
  time: { minWidth: 34, fontFamily: fonts.strong, fontSize: 14, color: colors.soft },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  ready: { flex: 1, paddingHorizontal: 6 },
  live: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6 },
  red: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger },
  waiting: { opacity: 0.3 },
  clock: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  hint: { flexShrink: 1, fontFamily: fonts.body, fontSize: 15, color: colors.soft },
  send: { width: 48, height: 48, borderRadius: 24, marginLeft: 8, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: '#a9b89c' },
});
