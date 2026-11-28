// Speech Synthesis and Speech Recognition utility with Indian English TTS fallback

export class SpeechHandler {
  private synth: SpeechSynthesis | null = null;
  private recognition: any = null;
  private isListening: boolean = false;
  private isSpeaking: boolean = false;
  private silenceTimer: any = null;
  private currentTranscript: string = '';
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

  // Create a clean, fresh SpeechRecognition instance for every session to avoid Chromium state lockups
  private createRecognitionInstance(): any {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN'; // Default Indian English, seamlessly handles code-mixed Hinglish
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.isListening = true;
    };

    rec.onresult = (event: any) => {
      let fullTranscript = '';
      let hasFinal = false;

      // Always rebuild full accumulated transcript from index 0 to avoid losing earlier chunks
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
          if (this.isListening && this.currentTranscript) {
            const textToSubmit = this.currentTranscript;
            this.stopListening();
            if (this.onAutoSubmit) {
              this.onAutoSubmit(textToSubmit);
            }
          }
        }, 1300);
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
        if (this.onErrorCallback) {
          this.onErrorCallback('Speech network unavailable. Please type or use Wispr Flow input.');
        }
      } else if (err === 'audio-capture') {
        this.isListening = false;
        if (this.onErrorCallback) {
          this.onErrorCallback('No microphone hardware detected on this device.');
        }
      }
      // 'no-speech' is a normal silence event in Chromium; we do not terminate on it
    };

    rec.onend = () => {
      // If the session was still active and not manually stopped, automatically revive it
      if (this.isListening && !this.isSpeaking) {
        try {
          this.recognition?.start();
        } catch (_) {
          // If restart fails on this instance, recreate freshly
          try {
            this.recognition = this.createRecognitionInstance();
            this.recognition?.start();
          } catch (e) {
            console.warn('Could not restart recognition instance:', e);
          }
        }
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

  // Stop listening cleanly and return captured text
  public stopListening(): string {
    this.isListening = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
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
