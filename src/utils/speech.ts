import { getGroqApiKey } from './nlpParser';

// Speech Synthesis and Speech Recognition utility with Whisper & Web Speech API auto-detection

export class SpeechHandler {
  private synth: SpeechSynthesis | null = null;
  private recognition: any = null;
  private isListening: boolean = false;
  private isSpeaking: boolean = false;
  private silenceTimer: any = null;
  private currentTranscript: string = '';
  private currentLang: 'en-IN' | 'hi-IN' = 'hi-IN';
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private onTranscriptUpdate?: (text: string, isFinal: boolean) => void;
  private onAutoSubmit?: (finalText: string) => void;
  private onErrorCallback?: (errorMsg: string) => void;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('speechSynthesis' in window) {
        this.synth = window.speechSynthesis;
      }
    }
  }

  // Attach live MediaStream for background MediaRecorder (Whisper Large v3)
  public attachMediaStream(stream: MediaStream): void {
    try {
      if (typeof window !== 'undefined' && 'MediaRecorder' in window) {
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
          try { this.mediaRecorder.stop(); } catch (_) {}
        }
        this.mediaRecorder = new MediaRecorder(stream);
        this.audioChunks = [];
        this.mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            this.audioChunks.push(e.data);
          }
        };
        this.mediaRecorder.start(250);
      }
    } catch (e) {
      console.warn('MediaRecorder audio capture notice:', e);
    }
  }

  // Proactively finish listening session and submit audio/transcript (used by VAD or timer)
  public async finishAndSubmit(): Promise<void> {
    if (!this.isListening && !this.currentTranscript && this.audioChunks.length === 0) return;

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      try {
        this.mediaRecorder.requestData();
      } catch (_) {}
    }

    let textToSubmit = this.currentTranscript;

    // Check if Groq Whisper is available for audio transcription
    const apiKey = getGroqApiKey();
    if (apiKey && this.audioChunks.length > 0) {
      try {
        const blob = new Blob(this.audioChunks, { type: 'audio/webm' });
        if (blob.size > 1000) {
          const whisperText = await this.transcribeWithWhisper(blob);
          if (whisperText && whisperText.trim()) {
            textToSubmit = whisperText.trim();
          }
        }
      } catch (e) {
        console.warn('Whisper finish error:', e);
      }
    }

    const captured = this.stopListening();
    if (!textToSubmit) {
      textToSubmit = captured;
    }

    if (textToSubmit && textToSubmit.trim() && this.onAutoSubmit) {
      this.onAutoSubmit(textToSubmit.trim());
    } else if (this.onErrorCallback && !textToSubmit) {
      this.onErrorCallback('Speech recognized empty. Please connect free Groq Key for Whisper, or click sample prompt!');
    }
  }

  // Transcribe audio using Groq Whisper (multilingual auto-detection)
  public async transcribeWithWhisper(audioBlob: Blob): Promise<string | null> {
    const apiKey = getGroqApiKey();
    if (!apiKey) return null;

    try {
      const formData = new FormData();
      formData.append('file', audioBlob, 'counter_audio.webm');
      formData.append('model', 'whisper-large-v3-turbo');
      formData.append(
        'prompt',
        'Auto parts counter, Hinglish, Hindi, Ramesh Motors, Suresh Auto, JAI patta 14 16 inch, Bosch oil filter, Dayco belt, udhaar, cash'
      );
      formData.append('temperature', '0');

      const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: formData,
      });

      if (!res.ok) {
        return null;
      }

      const data = await res.json();
      if (data && data.text && data.text.trim()) {
        return data.text.trim();
      }
    } catch (err) {
      console.warn('Groq Whisper fallback to local transcript:', err);
    }
    return null;
  }

  // Check if browser supports Web Speech API
  public isAvailable(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }

  public getIsListening(): boolean {
    return this.isListening;
  }

  public getIsSpeaking(): boolean {
    return this.isSpeaking;
  }

  public getCurrentTranscript(): string {
    return this.currentTranscript;
  }

  public getLanguage(): 'en-IN' | 'hi-IN' {
    return this.currentLang;
  }

  public setLanguage(lang: 'en-IN' | 'hi-IN'): void {
    this.currentLang = lang;
    if (this.isListening && this.recognition) {
      try {
        this.recognition.lang = lang;
      } catch (_) {}
    }
  }

  // Create a clean, fresh SpeechRecognition instance for every session to avoid Chromium state lockups
  private createRecognitionInstance(): any {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = this.currentLang; // en-IN default auto-adapts to Hinglish
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.isListening = true;
    };

    rec.onresult = (event: any) => {
      let fullTranscript = '';
      let hasFinal = false;

      // Rebuild full accumulated transcript from index 0
      for (let i = 0; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item && item[0]) {
          fullTranscript += item[0].transcript + ' ';
          if (item.isFinal) {
            hasFinal = true;
          }
        }
      }

      const combined = fullTranscript.trim();
      if (combined) {
        this.currentTranscript = combined;
        if (this.onTranscriptUpdate) {
          this.onTranscriptUpdate(combined, hasFinal);
        }

        // Auto-submit after 1.2-second pause of silence
        if (this.silenceTimer) clearTimeout(this.silenceTimer);
        this.silenceTimer = setTimeout(() => {
          this.finishAndSubmit();
        }, 1200);
      }
    };

    rec.onerror = (event: any) => {
      console.warn('Speech recognition error event:', event.error);
      const err = event.error;

      if (err === 'not-allowed' || err === 'service-not-allowed') {
        this.isListening = false;
        if (this.onErrorCallback) {
          this.onErrorCallback('Microphone blocked by browser. Please allow microphone in browser URL bar.');
        }
      } else if (err === 'network') {
        // Do not die on network error: Keep mediaRecorder active so Whisper or typing can work!
        console.warn('Google Speech network unavailable. MediaRecorder buffer remains active.');
      } else if (err === 'audio-capture') {
        this.isListening = false;
        if (this.onErrorCallback) {
          this.onErrorCallback('No microphone hardware detected on this device.');
        }
      }
      // 'no-speech' is a normal silence event in Chromium; we do not terminate on it
    };

    rec.onend = () => {
      // If we had a transcript waiting when recognition closed, submit it
      if (this.currentTranscript && this.currentTranscript.trim() && this.onAutoSubmit) {
        this.finishAndSubmit();
        return;
      }

      // If the session was still active and not manually stopped, automatically revive it after a safety tick
      if (this.isListening && !this.isSpeaking) {
        setTimeout(() => {
          if (this.isListening && !this.isSpeaking) {
            try {
              this.recognition = this.createRecognitionInstance();
              this.recognition?.start();
            } catch (e) {
              console.warn('Could not restart recognition instance:', e);
            }
          }
        }, 120);
      }
    };

    return rec;
  }

  // Start active speech listening session
  public startListening(
    onUpdate?: (text: string, isFinal: boolean) => void,
    onAutoSubmit?: (finalText: string) => void,
    onError?: (errorMsg: string) => void
  ) {
    this.stopListening();

    this.onTranscriptUpdate = onUpdate;
    this.onAutoSubmit = onAutoSubmit;
    this.onErrorCallback = onError;
    this.currentTranscript = '';
    this.audioChunks = [];
    this.isListening = true;

    try {
      this.recognition = this.createRecognitionInstance();
      if (this.recognition) {
        this.recognition.start();
      } else if (onError) {
        onError('Web Speech API is not supported in this browser. Please use keyboard or Wispr Flow.');
      }
    } catch (err: any) {
      console.warn('Failed to start speech recognition:', err);
      if (onError) {
        onError('Could not start microphone listener. Check browser permissions.');
      }
    }
  }

  // Start dedicated listener for spoken Undo / Cancel during the 10s rollback banner
  public startUndoListener(onUndoDetected: () => void) {
    this.stopListening();
    this.isListening = true;
    this.currentTranscript = '';

    const handleCheck = (text: string) => {
      const low = text.toLowerCase().trim();
      if (
        low.includes('undo') ||
        low.includes('wapas') ||
        low.includes('cancel') ||
        low.includes('ruko') ||
        low.includes('revert') ||
        low.includes('वापस') ||
        low.includes('रद्द')
      ) {
        this.stopListening();
        onUndoDetected();
      }
    };

    try {
      this.recognition = this.createRecognitionInstance();
      if (this.recognition) {
        this.recognition.onresult = (event: any) => {
          let text = '';
          for (let i = 0; i < event.results.length; ++i) {
            if (event.results[i] && event.results[i][0]) {
              text += event.results[i][0].transcript + ' ';
            }
          }
          handleCheck(text);
        };
        this.recognition.start();
      }
    } catch (e) {
      console.warn('Undo listener failed to start:', e);
    }
  }

  // Stop listening cleanly and return captured text
  public stopListening(): string {
    this.isListening = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch (_) {}
    }

    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch (_) {}
      this.recognition = null;
    }

    const captured = this.currentTranscript;
    this.currentTranscript = '';
    return captured;
  }

  // Spoken reply with Indian English preferred voices & safety buffer
  public speak(text: string, onEnd?: () => void) {
    if (!this.synth) {
      if (onEnd) setTimeout(onEnd, 500);
      return;
    }

    // Cancel any ongoing speech
    this.synth.cancel();
    this.isSpeaking = true;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    const voices = this.synth.getVoices();
    const indianVoice = voices.find(
      (v) =>
        v.lang === 'en-IN' ||
        v.name.includes('India') ||
        v.name.includes('Rishi') ||
        v.name.includes('Veena') ||
        v.lang === 'hi-IN'
    );
    if (indianVoice) {
      utterance.voice = indianVoice;
    }

    let hasEnded = false;
    const triggerEnd = () => {
      if (hasEnded) return;
      hasEnded = true;
      this.isSpeaking = false;
      setTimeout(() => {
        if (onEnd) onEnd();
      }, 150);
    };

    utterance.onend = triggerEnd;
    utterance.onerror = triggerEnd;

    // Safety fallback timeout if speech synthesis hangs
    setTimeout(triggerEnd, 3500);

    this.synth.speak(utterance);
  }

  public cancelSpeech() {
    this.isSpeaking = false;
    if (this.synth) {
      this.synth.cancel();
    }
  }
}

export const speechHandler = new SpeechHandler();
