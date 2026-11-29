// Speech Synthesis and Speech Recognition utility with Indian English TTS & Web Speech API

export class SpeechHandler {
  private synth: SpeechSynthesis | null = null;
  private recognition: any = null;
  private isListening: boolean = false;
  private isSpeaking: boolean = false;
  private silenceTimer: any = null;
  private currentTranscript: string = '';
  private currentLang: 'en-IN' | 'hi-IN' = 'en-IN';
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
    if (this.recognition) {
      try {
        this.recognition.lang = lang;
      } catch (_) {}
    }
  }

  // Start active speech listening session (Single-session clean lifecycle)
  public startListening(
    onUpdate?: (text: string, isFinal: boolean) => void,
    onAutoSubmit?: (finalText: string) => void,
    onError?: (errorMsg: string) => void
  ) {
    if (onUpdate) this.onTranscriptUpdate = onUpdate;
    if (onAutoSubmit) this.onAutoSubmit = onAutoSubmit;
    if (onError) this.onErrorCallback = onError;

    this.currentTranscript = '';
    this.isListening = true;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    // Teardown previous recognition instance cleanly before spawning new one
    if (this.recognition) {
      try {
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch (_) {}
      this.recognition = null;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      if (onError) {
        onError('Web Speech API is not supported in this browser. Please use Google Chrome.');
      }
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = this.currentLang;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        this.isListening = true;
      };

      rec.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = 0; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + ' ';
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        const combined = (finalTranscript + interimTranscript).trim();
        if (combined) {
          this.currentTranscript = combined;
          if (this.onTranscriptUpdate) {
            this.onTranscriptUpdate(combined, Boolean(finalTranscript));
          }

          // Auto-submit after 1.2-second pause of silence
          if (this.silenceTimer) clearTimeout(this.silenceTimer);
          this.silenceTimer = setTimeout(() => {
            if (this.currentTranscript && this.onAutoSubmit) {
              const textToSubmit = this.currentTranscript;
              this.stopListening();
              this.onAutoSubmit(textToSubmit);
            }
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
        } else if (err === 'audio-capture') {
          this.isListening = false;
          if (this.onErrorCallback) {
            this.onErrorCallback('No microphone hardware detected on this device.');
          }
        }
      };

      rec.onend = () => {
        // If we had text waiting when recognition closed, submit it
        if (this.currentTranscript && this.currentTranscript.trim() && this.onAutoSubmit) {
          const textToSubmit = this.currentTranscript;
          this.stopListening();
          this.onAutoSubmit(textToSubmit);
          return;
        }

        // Auto-revive recognition if session is still supposed to be listening
        if (this.isListening && !this.isSpeaking) {
          setTimeout(() => {
            if (this.isListening && !this.isSpeaking) {
              this.startListening(this.onTranscriptUpdate, this.onAutoSubmit, this.onErrorCallback);
            }
          }, 150);
        }
      };

      this.recognition = rec;
      rec.start();
    } catch (err: any) {
      console.warn('SpeechRecognition start error:', err);
      if (onError) {
        onError('Could not start microphone listener. Check browser permissions.');
      }
    }
  }

  // Start dedicated listener for spoken Undo / Cancel during the 10s rollback banner
  public startUndoListener(onUndoDetected: () => void) {
    this.isListening = true;
    this.currentTranscript = '';

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (this.recognition) {
      try {
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch (_) {}
      this.recognition = null;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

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
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = this.currentLang;

      rec.onresult = (event: any) => {
        let text = '';
        for (let i = 0; i < event.results.length; ++i) {
          if (event.results[i] && event.results[i][0]) {
            text += event.results[i][0].transcript + ' ';
          }
        }
        handleCheck(text);
      };

      this.recognition = rec;
      rec.start();
    } catch (_) {}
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
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.stop();
      } catch (_) {}
      this.recognition = null;
    }

    const captured = this.currentTranscript;
    this.currentTranscript = '';
    return captured;
  }

  // Finish session immediately and submit captured transcript
  public finishAndSubmit(): void {
    const text = this.stopListening();
    if (text && text.trim() && this.onAutoSubmit) {
      this.onAutoSubmit(text.trim());
    }
  }

  // Spoken reply with Indian English preferred voices & safety buffer
  public speak(text: string, onEnd?: () => void) {
    if (!this.synth) {
      if (onEnd) setTimeout(onEnd, 500);
      return;
    }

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
