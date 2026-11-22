// Speech Synthesis and Speech Recognition utility with Indian English TTS fallback

export class SpeechHandler {
  private synth: SpeechSynthesis | null = null;
  private recognition: any = null;
  private isListening: boolean = false;
  private silenceTimer: any = null;
  private currentTranscript: string = '';
  private onTranscriptUpdate?: (text: string, isFinal: boolean) => void;
  private onAutoSubmit?: (finalText: string) => void;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('speechSynthesis' in window) {
        this.synth = window.speechSynthesis;
      }
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-IN'; // Indian English default, handles Hinglish smoothly

        this.recognition.onresult = (event: any) => {
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            } else {
              interimTranscript += event.results[i][0].transcript;
            }
          }

          const combined = (finalTranscript || interimTranscript).trim();
          if (combined) {
            this.currentTranscript = combined;
            if (this.onTranscriptUpdate) {
              this.onTranscriptUpdate(combined, Boolean(finalTranscript));
            }

            // Auto-submit after 1.2-second pause as specified in prompt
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

        this.recognition.onerror = (event: any) => {
          console.warn('Speech recognition event:', event.error);
        };
      }
    }
  }

  // Spoken reply: crisp under 10 words, Indian English preferred
  public speak(text: string, onEnd?: () => void) {
    if (!this.synth) {
      if (onEnd) setTimeout(onEnd, 1500);
      return;
    }

    // Cancel any previous speech
    this.synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05; // Slightly fast for busy counter pace
    utterance.pitch = 1.0;

    const voices = this.synth.getVoices();
    // Prefer Indian English voice
    const indianVoice = voices.find(v => 
      v.lang === 'en-IN' || 
      v.name.includes('India') || 
      v.name.includes('Rishi') || 
      v.name.includes('Veena') ||
      v.lang === 'hi-IN'
    );
    if (indianVoice) {
      utterance.voice = indianVoice;
    }

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = () => onEnd();
    }

    this.synth.speak(utterance);
  }

  public cancelSpeech() {
    if (this.synth) {
      this.synth.cancel();
    }
  }

  public startListening(
    onUpdate?: (text: string, isFinal: boolean) => void,
    onAutoSubmit?: (finalText: string) => void
  ) {
    this.onTranscriptUpdate = onUpdate;
    this.onAutoSubmit = onAutoSubmit;
    this.currentTranscript = '';
    this.isListening = true;

    if (this.recognition) {
      try {
        this.recognition.start();
      } catch (err) {
        // Recognition might already be running
      }
    }
  }

  public stopListening(): string {
    this.isListening = false;
    if (this.silenceTimer) clearTimeout(this.silenceTimer);

    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (err) {}
    }
    const captured = this.currentTranscript;
    this.currentTranscript = '';
    return captured;
  }

  public isAvailable(): boolean {
    return Boolean(this.recognition);
  }
}

export const speechHandler = new SpeechHandler();
