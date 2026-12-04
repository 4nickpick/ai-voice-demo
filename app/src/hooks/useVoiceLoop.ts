import { useCallback, useEffect, useRef, useState } from 'react';
import { streamChat } from '../lib/chatClient';
import { newSessionId } from '../lib/id';
import { SentenceSplitter } from '../lib/sentences';
import { AndroidSttProvider } from '../providers/androidStt';
import { AndroidTtsProvider } from '../providers/androidTts';
import type { SttProvider, TtsProvider } from '../providers/types';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface VoiceLoop {
  state: VoiceState;
  /** What the user said (partial while listening, final afterwards). */
  heard: string;
  /** What the assistant has replied so far. */
  reply: string;
  error: string | null;
  /** Begin listening. Also acts as a barge-in: stops speech and cancels any reply in flight. */
  startListening(): void;
  /** Stop listening; the final transcript is sent to the server. */
  stopListening(): void;
}

export function useVoiceLoop(): VoiceLoop {
  const stt = useRef<SttProvider>(null as unknown as SttProvider);
  const tts = useRef<TtsProvider>(null as unknown as TtsProvider);
  if (!stt.current) stt.current = new AndroidSttProvider();
  if (!tts.current) tts.current = new AndroidTtsProvider();

  const sessionId = useRef(newSessionId());
  const abort = useRef<AbortController | null>(null);
  const streamDone = useRef(true);
  const listening = useRef(false);

  const [state, setState] = useState<VoiceState>('idle');
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Return to idle once TTS drains and the stream has finished.
  useEffect(
    () =>
      tts.current.onIdle(() => {
        if (streamDone.current && !listening.current) setState('idle');
      }),
    [],
  );

  const cancelReply = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    streamDone.current = true;
    tts.current.stop();
  }, []);

  const sendToServer = useCallback(async (text: string) => {
    const controller = new AbortController();
    abort.current = controller;
    streamDone.current = false;
    const splitter = new SentenceSplitter();
    let full = '';
    setReply('');
    setState('thinking');

    const speak = (sentences: string[]) => {
      for (const s of sentences) tts.current.speak(s);
      if (sentences.length) setState('speaking');
    };

    try {
      await streamChat({ sessionId: sessionId.current, text }, controller.signal, (e) => {
        if (e.type === 'text') {
          full += e.delta;
          setReply(full);
          speak(splitter.push(e.delta));
        } else if (e.type === 'error') {
          setError(e.message);
        }
      });
      speak(splitter.flush());
    } catch (err) {
      if (!controller.signal.aborted) {
        const msg = err instanceof Error ? err.message : 'Network error.';
        setError(msg);
        tts.current.speak("Sorry, I couldn't reach the server.");
      }
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        streamDone.current = true;
        if (!tts.current.isBusy()) setState('idle');
      }
    }
  }, []);

  const startListening = useCallback(async () => {
    if (listening.current) return;
    listening.current = true;
    cancelReply(); // barge-in
    setError(null);
    setHeard('');
    setReply('');

    if (!(await stt.current.ensurePermission())) {
      listening.current = false;
      setState('idle');
      setError('Microphone permission is required.');
      return;
    }
    setState('listening');
    stt.current.start({
      onPartial: setHeard,
      onFinal: (text) => {
        listening.current = false;
        setHeard(text);
        if (text) void sendToServer(text);
        else setState('idle');
      },
      onError: (message) => {
        listening.current = false;
        setError(message);
        setState('idle');
      },
    });
  }, [cancelReply, sendToServer]);

  const stopListening = useCallback(() => {
    if (listening.current) stt.current.stop();
  }, []);

  useEffect(
    () => () => {
      abort.current?.abort();
      tts.current.stop();
      stt.current.abort();
    },
    [],
  );

  return { state, heard, reply, error, startListening, stopListening };
}
