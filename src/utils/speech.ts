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
        this.recognition.lang = 'en-IN'; // Indian English default, handles code-mixed Hinglish cleanly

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
          console.warn('Speech recognition status/error:', event.error);
        };
      }
    }
  }

  // Spoken reply: crisp under 10 words, Indian English preferred
  // Inside utterance.onend (with a 150ms safety buffer + fallback timeout if TTS fails)
  public speak(text: string, onEnd?: () => void) {
    if (!this.synth) {
      if (onEnd) setTimeout(onEnd, 600);
      return;
    }

    // Cancel any previous speech
    this.synth.cancel();
    this.isSpeaking = true;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05; // Slightly fast for busy auto parts counter pace
    utterance.pitch = 1.0;

    const voices = this.synth.getVoices();
    // Prefer Indian English voice (en-IN, hi-IN, Rishi, Veena, etc.)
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

    let hasEnded = false;
    const triggerEnd = () => {
      if (hasEnded) return;
      hasEnded = true;
      this.isSpeaking = false;
      // 150ms safety buffer so microphone doesn't pick up speaker echo
      setTimeout(() => {
        if (onEnd) onEnd();
      }, 150);
    };

    utterance.onend = triggerEnd;
    utterance.onerror = triggerEnd;

    // Safety fallback timeout: if browser speech synthesis hangs, continue after 3.2s
    const fallbackTimeout = setTimeout(triggerEnd, 3500);

    this.synth.speak(utterance);
  }

  public cancelSpeech() {
    this.isSpeaking = false;
    if (this.synth) {
      this.synth.cancel();
    }
  }

  public getIsSpeaking(): boolean {
    return this.isSpeaking;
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
