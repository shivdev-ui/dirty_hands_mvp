// Speech Synthesis and Speech Recognition utility with Groq Whisper Large v3 Turbo & Web Speech API hybrid
import { getGroqApiKey } from './nlpParser';
import { transcribeAudioWithGroqWhisper } from './groqWhisper';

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
  private onStatusCallback?: (statusMsg: string) => void;

  // Real Hardware Microphone & Whisper Audio Recording State
  private mediaStream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private dataArray: Uint8Array | null = null;
  private vadActive: boolean = false;
  private vadLastSpokeTime: number = 0;
  private vadCheckInterval: any = null;
  private hasProcessedSubmission: boolean = false;
  private selectedDeviceId: string | null = null;
  private isPushToTalkHeld: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('speechSynthesis' in window) {
        this.synth = window.speechSynthesis;
      }
      const saved = localStorage.getItem('PREFERRED_MIC_DEVICE_ID');
      if (saved) {
        this.selectedDeviceId = saved;
      }
    }
  }

  // Automatically finds and binds directly to the physical hardware microphone (e.g. Realtek Audio),
  // bypassing muted virtual Windows "Default" or "Stereo Mix" channels.
  public async autoDetectPhysicalMicrophone(): Promise<string | null> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return null;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter((d) => d.kind === 'audioinput');

      // Look for physical microphone hardware (Realtek, Internal Microphone, Audio Array)
      // and explicitly exclude virtual/muted endpoints ('Stereo Mix', 'Default', 'Communications')
      const physicalMic = audioInputs.find((d) => {
        const lbl = (d.label || '').toLowerCase();
        const isNotVirtual =
          !lbl.startsWith('default') &&
          !lbl.startsWith('communications') &&
          !lbl.includes('stereo mix');
        const isHardware =
          lbl.includes('realtek') ||
          lbl.includes('microphone') ||
          lbl.includes('internal') ||
          lbl.includes('array');
        return isNotVirtual && isHardware && d.deviceId && d.deviceId !== 'default';
      });

      if (physicalMic && physicalMic.deviceId) {
        this.selectedDeviceId = physicalMic.deviceId;
        if (typeof window !== 'undefined') {
          localStorage.setItem('PREFERRED_MIC_DEVICE_ID', physicalMic.deviceId);
        }
        return physicalMic.deviceId;
      }

      // If no explicit physical match, take first non-stereo-mix input
      const fallbackMic = audioInputs.find((d) => {
        const lbl = (d.label || '').toLowerCase();
        return (
          !lbl.includes('stereo mix') &&
          d.deviceId &&
          d.deviceId !== 'default' &&
          d.deviceId !== 'communications'
        );
      });

      if (fallbackMic && fallbackMic.deviceId) {
        this.selectedDeviceId = fallbackMic.deviceId;
        return fallbackMic.deviceId;
      }
    } catch (_) {}

    return this.selectedDeviceId;
  }

  // Foot-Pedal / Push-To-Talk state management
  public setPushToTalk(held: boolean): void {
    this.isPushToTalkHeld = held;
    if (held) {
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
    } else {
      if (this.isListening) {
        const hasText = Boolean(this.currentTranscript && this.currentTranscript.trim().length >= 3);
        const hasSpokenRecently = this.vadLastSpokeTime > 0 && Date.now() - this.vadLastSpokeTime < 2500;
        if (hasText || hasSpokenRecently) {
          this.finishAndSubmit();
        }
      }
    }
  }

  public getIsPushToTalk(): boolean {
    return this.isPushToTalkHeld;
  }

  // Adaptive silence threshold based on counter dictation context
  // Prevents cutting off multi-item dictation and natural breathing pauses
  public calculateSilenceDelay(transcript: string): number {
    if (!transcript) return 1800;
    const clean = transcript.toLowerCase().trim().replace(/[.,?!;:]/g, '');
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length === 0) return 1800;

    const lastWord = words[words.length - 1] || '';
    const lastTwoWords = words.length >= 2 ? `${words[words.length - 2]} ${lastWord}` : '';

    // Conjunctions, prepositions, numbers, or pause fillers indicating multi-item dictation
    const connectiveWords = new Set([
      'aur', 'and', 'plus', 'or', 'ya', 'ka', 'ki', 'ke', 'ko', 'ne', 'se',
      'lekar', 'leke', 'diya', 'wait', 'ruko', 'ek', 'do', 'teen', 'chaar', 'paanch',
      'bhi', 'phir', 'baki', 'baaki', 'saath', 'with', 'also'
    ]);

    if (connectiveWords.has(lastWord) || connectiveWords.has(lastTwoWords)) {
      return 2800; // 2.8s generous pause for thinking / checking stock
    }

    // For multi-item transactions (>= 4 words), give 2000ms comfortable breathing gap between clauses
    if (words.length >= 4) {
      return 2000;
    }

    // Default hands-free pause
    return 1800;
  }

  public isAvailable(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      navigator.mediaDevices?.getUserMedia
    );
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

  // Returns live audio energy level (0.0 - 1.5) for audio-reactive fluid orb
  public getMicLevel(): number {
    if (!this.analyser || !this.dataArray || !this.isListening) return 0;
    try {
      this.analyser.getByteFrequencyData(this.dataArray as any);
      let sum = 0;
      for (let i = 0; i < this.dataArray.length; i++) {
        sum += this.dataArray[i];
      }
      const avg = sum / this.dataArray.length;
      return Math.min(1.5, avg / 45);
    } catch (_) {
      return 0;
    }
  }

  // Returns normalized 16-band frequency spectrum array ([0..1, ...]) for live visualizer bars
  public getFrequencyBands(numBands: number = 16): number[] {
    if (!this.analyser || !this.dataArray || !this.isListening) {
      return new Array(numBands).fill(0);
    }
    try {
      this.analyser.getByteFrequencyData(this.dataArray as any);
      const binCount = this.dataArray.length;
      const step = Math.floor(binCount / numBands);
      const bands: number[] = [];
      for (let i = 0; i < numBands; i++) {
        let sum = 0;
        const start = i * step;
        const end = Math.min(start + step, binCount);
        for (let j = start; j < end; j++) {
          sum += this.dataArray[j];
        }
        const avg = sum / (end - start || 1);
        bands.push(Math.min(1, avg / 140));
      }
      return bands;
    } catch (_) {
      return new Array(numBands).fill(0);
    }
  }

  // Switch microphone input device
  public async setAudioDevice(deviceId: string) {
    this.selectedDeviceId = deviceId;
    if (this.isListening) {
      const onUpdate = this.onTranscriptUpdate;
      const onAutoSubmit = this.onAutoSubmit;
      const onError = this.onErrorCallback;
      const onStatus = this.onStatusCallback;
      // Mark as submitted to avoid false transcription of the device-switch click noise
      this.hasProcessedSubmission = true;
      this.stopListening();
      await this.startListening(onUpdate, onAutoSubmit, onError, onStatus);
    }
  }

  public getSelectedAudioDeviceId(): string | null {
    return this.selectedDeviceId;
  }

  // Returns active hardware audio device name and track state
  public getActiveDeviceInfo(): { label: string; readyState: string; sampleRate?: number } | null {
    if (!this.mediaStream) return null;
    const track = this.mediaStream.getAudioTracks()[0];
    if (!track) return null;
    return {
      label: track.label || 'Microphone (Realtek High Definition Audio)',
      readyState: track.readyState,
      sampleRate: this.audioContext?.sampleRate,
    };
  }

  // Self-Test Diagnostic: Records 3 seconds of raw audio, checks volume, plays back, and tests Groq Whisper
  public async recordSelfTest(
    seconds: number = 3,
    onProgress?: (secRemaining: number, currentVol: number) => void
  ): Promise<{
    audioBlob: Blob;
    audioUrl: string;
    whisperText: string;
    avgVolumePercent: number;
    error?: string;
  }> {
    let stream = this.mediaStream;
    let localStreamCreated = false;

    if (!stream || !stream.active) {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      localStreamCreated = true;
    }

    let mimeType = 'audio/webm';
    if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
      mimeType = 'audio/webm;codecs=opus';
    } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
      mimeType = 'audio/ogg;codecs=opus';
    }

    const testRecorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];
    testRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    // Analyzer for volume measurement
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContextClass();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    testRecorder.start(100);

    let totalVolumeSum = 0;
    let sampleCount = 0;

    const intervalId = setInterval(() => {
      analyser.getByteFrequencyData(dataArray);
      let s = 0;
      for (let i = 0; i < dataArray.length; i++) s += dataArray[i];
      const avg = s / dataArray.length;
      totalVolumeSum += avg;
      sampleCount++;
      if (onProgress) {
        onProgress(seconds, Math.min(100, Math.round((avg / 60) * 100)));
      }
    }, 100);

    await new Promise((r) => setTimeout(r, seconds * 1000));

    clearInterval(intervalId);
    if (testRecorder.state === 'recording') {
      try {
        testRecorder.requestData();
      } catch (_) {}
      testRecorder.stop();
    }

    await new Promise((r) => (testRecorder.onstop = r));
    ctx.close();

    if (localStreamCreated) {
      stream.getTracks().forEach((t) => t.stop());
    }

    const audioBlob = new Blob(chunks, { type: mimeType });
    const audioUrl = URL.createObjectURL(audioBlob);
    const avgVol = sampleCount > 0 ? totalVolumeSum / sampleCount : 0;
    const avgVolumePercent = Math.min(100, Math.round((avgVol / 45) * 100));

    let whisperText = '';
    let error: string | undefined;

    if (avgVolumePercent <= 2) {
      error = 'Microphone recorded 0% flatline silence. The microphone is muted on your keyboard (Fn+F4/F8) or in Windows Sound Levels!';
    } else {
      const apiKey = getGroqApiKey();
      if (!apiKey) {
        error = 'No Groq API key found. Add your key in .env or Settings.';
      } else {
        try {
          whisperText = await transcribeAudioWithGroqWhisper(audioBlob, apiKey, this.currentLang);
        } catch (err: any) {
          error = err.message || 'Whisper transcription failed';
        }
      }
    }

    return {
      audioBlob,
      audioUrl,
      whisperText,
      avgVolumePercent,
      error,
    };
  }

  // Start active speech listening session
  public async startListening(
    onUpdate?: (text: string, isFinal: boolean) => void,
    onAutoSubmit?: (finalText: string) => void,
    onError?: (errorMsg: string) => void,
    onStatus?: (statusMsg: string) => void
  ) {
    if (onUpdate) this.onTranscriptUpdate = onUpdate;
    if (onAutoSubmit) this.onAutoSubmit = onAutoSubmit;
    if (onError) this.onErrorCallback = onError;
    if (onStatus) this.onStatusCallback = onStatus;

    this.currentTranscript = '';
    this.audioChunks = [];
    this.isListening = true;
    this.hasProcessedSubmission = false;
    this.vadActive = false;
    this.vadLastSpokeTime = 0;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.vadCheckInterval) {
      clearInterval(this.vadCheckInterval);
      this.vadCheckInterval = null;
    }

    // Teardown previous Web Speech recognition cleanly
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

    // 1. Hardware Microphone Stream Capture & MediaRecorder (Primary for Groq Whisper + VAD + Orb)
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        // 1. If we have a saved physical deviceId in localStorage, use it immediately!
        if (!this.selectedDeviceId || this.selectedDeviceId === 'default') {
          const savedId =
            typeof window !== 'undefined'
              ? localStorage.getItem('PREFERRED_MIC_DEVICE_ID')
              : null;
          if (savedId) {
            this.selectedDeviceId = savedId;
          }
        }

        const audioConstraints: any = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        };

        if (this.selectedDeviceId && this.selectedDeviceId !== 'default') {
          audioConstraints.deviceId = { ideal: this.selectedDeviceId };
        }

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
          });
        } catch (_) {
          // Direct fallback to default device mic (like YouTube does)
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          });
        }

        // 2. NOW that permission is granted and device labels are unredacted:
        // Automatically detect physical hardware mic (Realtek Audio) and switch if on a muted/virtual device
        try {
          if (navigator.mediaDevices?.enumerateDevices) {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const inputs = devices.filter((d) => d.kind === 'audioinput');
            const realtekHardware = inputs.find((d) => {
              const lbl = (d.label || '').toLowerCase();
              return (
                !lbl.startsWith('default') &&
                !lbl.startsWith('communications') &&
                !lbl.includes('stereo mix') &&
                (lbl.includes('realtek') ||
                  lbl.includes('microphone') ||
                  lbl.includes('internal') ||
                  lbl.includes('array') ||
                  lbl.includes('fake')) &&
                d.deviceId &&
                d.deviceId !== 'default'
              );
            });

            const currentTrack = stream.getAudioTracks()[0];
            const currentLabel = (currentTrack?.label || '').toLowerCase();

            if (
              realtekHardware &&
              realtekHardware.deviceId &&
              (currentLabel.includes('stereo mix') ||
                currentLabel.startsWith('default') ||
                this.selectedDeviceId !== realtekHardware.deviceId)
            ) {
              console.log('Seamlessly auto-binding to physical mic hardware:', realtekHardware.label);
              this.selectedDeviceId = realtekHardware.deviceId;
              if (typeof window !== 'undefined') {
                localStorage.setItem('PREFERRED_MIC_DEVICE_ID', realtekHardware.deviceId);
              }

              try {
                const hardwareStream = await navigator.mediaDevices.getUserMedia({
                  audio: {
                    deviceId: { exact: realtekHardware.deviceId },
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                  },
                });
                stream.getTracks().forEach((t) => t.stop());
                stream = hardwareStream;
              } catch (_) {}
            }
          }
        } catch (_) {}

        if (!this.isListening) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        this.mediaStream = stream;

        // AudioContext Analyser for live orb reactivity & Hardware VAD
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContextClass) {
            const ctx = new AudioContextClass();
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            this.audioContext = ctx;
            this.analyser = analyser;
            this.dataArray = new Uint8Array(analyser.frequencyBinCount);
          }
        } catch (audioErr) {
          console.warn('AudioContext init error:', audioErr);
        }

        // Setup MediaRecorder with best supported audio format
        let mimeType = 'audio/webm';
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
          mimeType = 'audio/ogg;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        }

        const recorder = new MediaRecorder(stream, { mimeType });
        this.mediaRecorder = recorder;
        this.audioChunks = [];

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            this.audioChunks.push(e.data);
          }
        };

        recorder.onstop = async () => {
          if (this.hasProcessedSubmission) return;
          this.hasProcessedSubmission = true;

          const recordedBlob = new Blob(this.audioChunks, { type: mimeType });
          const apiKey = getGroqApiKey();
          let recognizedText = '';

          // If Groq API Key is present and audio has sufficient length (> 0.2s), run Whisper Large v3 Turbo
          if (apiKey && recordedBlob.size > 500) {
            try {
              if (this.onStatusCallback) {
                this.onStatusCallback('⚡ Transcribing with Groq Whisper Large v3 Turbo…');
              }
              const whisperRaw = await transcribeAudioWithGroqWhisper(
                recordedBlob,
                apiKey,
                this.currentLang
              );

              const cleanWhisper = (whisperRaw || '')
                .replace(/^[\s.,?!;:'"“”]+|[\s.,?!;:'"“”]+$/g, '')
                .trim();
              if (cleanWhisper.length >= 2) {
                recognizedText = cleanWhisper;
              }
            } catch (err: any) {
              console.warn('Groq Whisper transcription fallback to Web Speech:', err);
            }
          }

          // Fallback to Web Speech API transcript if Whisper was bypassed or produced silence
          if (!recognizedText && this.currentTranscript) {
            const cleanWeb = this.currentTranscript
              .replace(/^[\s.,?!;:'"“”]+|[\s.,?!;:'"“”]+$/g, '')
              .trim();
            if (cleanWeb.length >= 2) {
              recognizedText = cleanWeb;
            }
          }

          if (recognizedText && this.onAutoSubmit) {
            this.currentTranscript = recognizedText;
            this.onAutoSubmit(recognizedText);
            return;
          }

          // If no speech was detected by either pipeline, alert user and return to active listening without hanging
          this.isListening = false;
          if (this.onStatusCallback) {
            this.onStatusCallback('• 🎤 Microphone Active · Speak in Hinglish or Hindi');
          }
          if (this.onErrorCallback) {
            this.onErrorCallback("Didn't catch that. Please speak louder or select a quick test below.");
          }
        };

        recorder.start(200); // Capture chunk every 200ms

        // Start Hardware Voice Activity Detection (VAD) loop:
        // Automatically auto-submits when counter operator pauses speaking for > 800ms (YouTube style)!
        let baselineNoise = 0.5;
        let baselineSamples = 0;
        let voiceDetected = false;
        let lastVoiceTimestamp = 0;

        this.vadCheckInterval = setInterval(() => {
          if (!this.isListening || !this.analyser || !this.dataArray) return;
          this.analyser.getByteFrequencyData(this.dataArray as any);
          let sum = 0;
          for (let i = 0; i < this.dataArray.length; i++) {
            sum += this.dataArray[i];
          }
          const avg = sum / this.dataArray.length;

          // Calibrate ambient room noise in the first 400ms (4 samples)
          if (baselineSamples < 4) {
            baselineNoise = Math.max(baselineNoise, avg);
            baselineSamples++;
            return;
          }

          // Voice threshold is ambient noise floor + 1.2 or 1.6x ambient
          const voiceThreshold = Math.max(baselineNoise + 1.2, baselineNoise * 1.6, 1.0);

          if (avg >= voiceThreshold) {
            voiceDetected = true;
            this.vadActive = true;
            lastVoiceTimestamp = Date.now();
            this.vadLastSpokeTime = Date.now();
          } else if (
            !this.isPushToTalkHeld &&
            voiceDetected &&
            lastVoiceTimestamp > 0
          ) {
            const silenceDelay = this.calculateSilenceDelay(this.currentTranscript || '');
            if (Date.now() - lastVoiceTimestamp >= silenceDelay) {
              // Natural conversational silence reached -> Auto-submit!
              voiceDetected = false;
              this.vadActive = false;
              this.finishAndSubmit();
            }
          }
        }, 100);
      } catch (micErr: any) {
        console.warn('Microphone getUserMedia failed:', micErr);
        if (micErr.name === 'NotAllowedError' || micErr.name === 'PermissionDeniedError') {
          if (onError) {
            onError('Microphone permission blocked. Click the lock/settings icon in URL bar to Allow microphone.');
          }
          return;
        }
      }
    }

    // 2. Parallel Web Speech Recognition (for live visual text stream if supported by browser)
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = this.currentLang;
        rec.maxAlternatives = 1;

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

            // Adaptive silence auto-submit (1.8s - 2.8s) tailored for multi-item counter dictation
            if (!this.isPushToTalkHeld) {
              const delay = this.calculateSilenceDelay(combined);
              if (this.silenceTimer) clearTimeout(this.silenceTimer);
              this.silenceTimer = setTimeout(() => {
                if (!this.isPushToTalkHeld && this.currentTranscript && this.currentTranscript.trim() && this.onAutoSubmit) {
                  console.log(`Auto-submit after ${delay}ms natural conversational pause:`, this.currentTranscript);
                  this.finishAndSubmit();
                }
              }, delay);
            }
          }
        };

        // Native Chrome speech endpointer event (fires on slight voice volume dip)
        // Never cut off prematurely on breathing pauses! Use the full adaptive silence delay.
        rec.onspeechend = () => {
          if (!this.isPushToTalkHeld && this.currentTranscript && this.currentTranscript.trim() && this.onAutoSubmit) {
            const delay = Math.max(1800, this.calculateSilenceDelay(this.currentTranscript));
            if (this.silenceTimer) clearTimeout(this.silenceTimer);
            this.silenceTimer = setTimeout(() => {
              if (!this.isPushToTalkHeld && this.currentTranscript && this.currentTranscript.trim()) {
                this.finishAndSubmit();
              }
            }, delay);
          }
        };

        rec.onerror = (event: any) => {
          // 'network' or 'no-speech' is non-fatal since Groq Whisper records the audio directly
          if (event.error !== 'no-speech' && event.error !== 'network') {
            console.warn('Speech recognition warning:', event.error);
          }
        };

        this.recognition = rec;
        rec.start();
      } catch (e) {
        console.warn('Web Speech start error:', e);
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

  // Stop listening cleanly and release all hardware streams
  public stopListening(): string {
    this.isListening = false;
    this.isPushToTalkHeld = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.vadCheckInterval) {
      clearInterval(this.vadCheckInterval);
      this.vadCheckInterval = null;
    }

    // Stop MediaRecorder
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch (_) {}
    }

    // Release microphone hardware stream tracks immediately
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      try {
        this.audioContext.close();
      } catch (_) {}
      this.audioContext = null;
    }
    this.analyser = null;
    this.dataArray = null;

    // Stop Web Speech recognition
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

  // Finish session immediately and trigger Whisper transcription / submit
  public finishAndSubmit(): void {
    if (!this.isListening) return;
    this.isListening = false;
    this.isPushToTalkHeld = false;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.vadCheckInterval) {
      clearInterval(this.vadCheckInterval);
      this.vadCheckInterval = null;
    }

    // Stopping MediaRecorder triggers `recorder.onstop`, which transcribes with Groq Whisper and calls `onAutoSubmit`
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        if (this.onStatusCallback) {
          this.onStatusCallback('⚡ Transcribing with Groq Whisper Large v3 Turbo…');
        }
        if (this.mediaRecorder.state === 'recording') {
          this.mediaRecorder.requestData();
        }
        this.mediaRecorder.stop();
      } catch (_) {}
    } else {
      const text = this.stopListening();
      const clean = (text || '').replace(/^[\s.,?!;:'"“”]+|[\s.,?!;:'"“”]+$/g, '').trim();
      if (clean.length >= 2 && this.onAutoSubmit) {
        this.onAutoSubmit(clean);
      } else if (this.onErrorCallback) {
        this.onErrorCallback("Didn't catch that. Please speak louder or select a quick test below.");
      }
    }
  }

  // Spoken reply with Indian English / Hindi preferred voices & safety buffer
  public speak(text: string, onEnd?: () => void, lang?: 'hi-IN' | 'en-IN') {
    if (!this.synth) {
      if (onEnd) setTimeout(onEnd, 500);
      return;
    }

    this.synth.cancel();
    this.isSpeaking = true;

    const utterance = new SpeechSynthesisUtterance(text);
    const isHindi =
      lang === 'hi-IN' ||
      /[\u0900-\u097F]|kaun|kisko|kya|baki|hai|purana|udhaar|karein|boliye|kiska|patta|liye|liya/i.test(text);
    utterance.lang = isHindi ? 'hi-IN' : (lang || 'en-IN');
    utterance.rate = 1.02;
    utterance.pitch = 1.0;

    const voices = this.synth.getVoices();
    if (isHindi) {
      const hiVoice = voices.find(
        (v) =>
          v.lang.includes('hi') ||
          v.name.includes('Hindi') ||
          v.name.includes('Hemant') ||
          v.name.includes('Kalpana') ||
          v.name.includes('Swara')
      );
      if (hiVoice) {
        utterance.voice = hiVoice;
      } else {
        const indianVoice = voices.find(
          (v) =>
            v.lang === 'en-IN' ||
            v.name.includes('India') ||
            v.name.includes('Rishi') ||
            v.name.includes('Veena')
        );
        if (indianVoice) utterance.voice = indianVoice;
      }
    } else {
      const indianVoice = voices.find(
        (v) =>
          v.lang === 'en-IN' ||
          v.name.includes('India') ||
          v.name.includes('Rishi') ||
          v.name.includes('Veena')
      );
      if (indianVoice) {
        utterance.voice = indianVoice;
      }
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
