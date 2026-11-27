import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  AppState,
  StudioView,
  ScreenType,
  LiveStep,
  Phone2VoiceState,
  StreamTransaction,
} from './types';
import { getInitialAppState } from './data/seedData';
import { repository } from './db/repository';
import { FluidOrb } from './utils/fluidOrb';
import { soundEngine } from './utils/audioSynth';
import { formatINR } from './utils/format';
import { buildWhatsAppInvoiceUrl } from './utils/whatsapp';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { StudioBar } from './components/StudioBar';
import { NavRail } from './components/NavRail';
import { CounterScreen } from './components/CounterScreen';
import { InventoryScreen } from './components/InventoryScreen';
import { PartiesScreen } from './components/PartiesScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { GeminiLiveOverlay } from './components/GeminiLiveOverlay';
import { MobileGallery } from './components/MobileGallery';
import { FloatingHorizonPill } from './components/FloatingHorizonPill';
import { UndoPill } from './components/UndoPill';
import { Toast } from './components/Toast';
import { ScenarioDrawer, JudgeScenario } from './components/ScenarioDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ReceiptModal } from './components/ReceiptModal';

const MainApp: React.FC = () => {
  const { theme } = useTheme();

  // Application State backed by IndexedDB
  const [appState, setAppState] = useState<AppState>(getInitialAppState);
  const [lastUndoSnapshot, setLastUndoSnapshot] = useState<AppState | null>(null);

  // View & Screen Navigation State
  const [currentView, setCurrentView] = useState<StudioView>('desktop');
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('counter');
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);

  // Modals & Drawers
  const [isScenariosOpen, setIsScenariosOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [receiptToPrint, setReceiptToPrint] = useState<StreamTransaction | null>(null);

  // Gemini Live Overlay State
  const [isLiveOpen, setIsLiveOpen] = useState<boolean>(false);
  const [liveStep, setLiveStep] = useState<LiveStep>('idle');
  const [liveCaptionHtml, setLiveCaptionHtml] = useState<string>('');
  const [liveKickerText, setLiveKickerText] = useState<string>('');
  const [liveMathStripHtml, setLiveMathStripHtml] = useState<string | null>(null);
  const [liveTimerHint, setLiveTimerHint] = useState<string>('');

  // 5-Second Listening Ring Countdown State
  const [isListeningRingActive, setIsListeningRingActive] = useState<boolean>(false);
  const [ringProgressFraction, setRingProgressFraction] = useState<number>(0);
  const [ringColorHex, setRingColorHex] = useState<string>('#38BDF8');

  // 10-Second Undo Banner State
  const [isUndoVisible, setIsUndoVisible] = useState<boolean>(false);
  const [undoSeconds, setUndoSeconds] = useState<number>(10);

  // Phone 2 Full-Screen Showcase State
  const [phone2State, setPhone2State] = useState<Phone2VoiceState>('listening');

  // Toast Notification State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto Live Demo State
  const [isDemoRunning, setIsDemoRunning] = useState<boolean>(false);

  // Real Web Audio Microphone State
  const [realMicActive, setRealMicActive] = useState<boolean>(false);

  // Canvas Refs for all 5 fluid orbs
  const restingCanvasRef = useRef<HTMLCanvasElement>(null);
  const heroCanvasRef = useRef<HTMLCanvasElement>(null);
  const mobMiniCanvasRef = useRef<HTMLCanvasElement>(null);
  const mobSheetCanvasRef = useRef<HTMLCanvasElement>(null);
  const p2CanvasRef = useRef<HTMLCanvasElement>(null);

  // FluidOrb instances ref
  const orbsRef = useRef<{
    resting?: FluidOrb;
    hero?: FluidOrb;
    mobMini?: FluidOrb;
    mobSheet?: FluidOrb;
    p2?: FluidOrb;
  }>({});

  // Timers Refs
  const demoTimersRef = useRef<any[]>([]);
  const listenRingTimerRef = useRef<any>(null);
  const undoTimerRef = useRef<any>(null);
  const toastTimerRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micDataArrayRef = useRef<Uint8Array | null>(null);
  const speechRecRef = useRef<any>(null);

  // Toast helper
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  // Hydrate from IndexedDB on initial mount
  useEffect(() => {
    repository.initDatabase().then((hydrated) => {
      setAppState(hydrated);
    });
  }, []);

  // Initialize and run silky 60FPS fluid orb animation loop (aware of theme)
  useEffect(() => {
    const orbs = orbsRef.current;
    if (restingCanvasRef.current) {
      orbs.resting = new FluidOrb(restingCanvasRef.current, { palette: 'cool', energy: 0.22, phase: 0.3 });
    }
    if (heroCanvasRef.current) {
      orbs.hero = new FluidOrb(heroCanvasRef.current, { palette: 'cool', energy: 0.72, phase: 1.4, useRealMic: true });
    }
    if (mobMiniCanvasRef.current) {
      orbs.mobMini = new FluidOrb(mobMiniCanvasRef.current, { palette: 'cool', energy: 0.28, phase: 2.1 });
    }
    if (mobSheetCanvasRef.current) {
      orbs.mobSheet = new FluidOrb(mobSheetCanvasRef.current, { palette: 'cool', energy: 0.75, phase: 3.3 });
    }
    if (p2CanvasRef.current) {
      orbs.p2 = new FluidOrb(p2CanvasRef.current, { palette: 'cool', energy: 0.78, phase: 4.5 });
    }

    let animId: number;
    const isLight = theme === 'light';

    const tick = (nowMs: number) => {
      const timeSec = nowMs * 0.001;
      let micLevel = 0;
      if (realMicActive && micAnalyserRef.current && micDataArrayRef.current) {
        micAnalyserRef.current.getByteFrequencyData(micDataArrayRef.current as any);
        let sum = 0;
        for (let i = 0; i < micDataArrayRef.current.length; i++) {
          sum += micDataArrayRef.current[i];
        }
        micLevel = sum / micDataArrayRef.current.length / 90;
      }

      if (orbs.resting && restingCanvasRef.current) orbs.resting.render(timeSec, micLevel, isLight);
      if (orbs.hero && heroCanvasRef.current) orbs.hero.render(timeSec, micLevel, isLight);
      if (orbs.mobMini && mobMiniCanvasRef.current) orbs.mobMini.render(timeSec, micLevel, isLight);
      if (orbs.mobSheet && mobSheetCanvasRef.current) orbs.mobSheet.render(timeSec, micLevel, isLight);
      if (orbs.p2 && p2CanvasRef.current) orbs.p2.render(timeSec, micLevel, isLight);

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [realMicActive, theme]);

  // Stop 5s circular listening ring
  const stopListenRing = useCallback(() => {
    if (listenRingTimerRef.current) {
      clearInterval(listenRingTimerRef.current);
      listenRingTimerRef.current = null;
    }
    setIsListeningRingActive(false);
    setRingProgressFraction(0);
  }, []);

  // Start 5s circular listening ring
  const startListenRing = useCallback(
    (seconds: number, colorHex: string, onTimeout?: () => void) => {
      stopListenRing();
      setRingColorHex(colorHex);
      setRingProgressFraction(0);
      setIsListeningRingActive(true);

      const start = performance.now();
      const totalMs = seconds * 1000;

      listenRingTimerRef.current = setInterval(() => {
        const elapsed = performance.now() - start;
        const frac = Math.min(1, elapsed / totalMs);
        setRingProgressFraction(frac);

        const left = Math.max(0, (totalMs - elapsed) / 1000);
        setLiveTimerHint(`Mic open automatically after TTS · ${left.toFixed(1)}s remaining`);

        if (frac >= 1) {
          stopListenRing();
          if (onTimeout) onTimeout();
        }
      }, 50);
    },
    [stopListenRing]
  );

  // Close live voice interface cleanly
  const closeLiveVoice = useCallback(() => {
    setIsLiveOpen(false);
    setLiveStep('idle');
    stopListenRing();

    // Clear demo timers
    demoTimersRef.current.forEach((t) => clearTimeout(t));
    demoTimersRef.current = [];
    setIsDemoRunning(false);

    // Stop real mic if active
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch (_) {}
      speechRecRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setRealMicActive(false);
  }, [stopListenRing]);

  // Park in Needs Review (persisted to IndexedDB)
  const parkSureshInReview = useCallback(async () => {
    const item = {
      id: 'REV-' + Math.floor(30 + Math.random() * 60),
      time: 'Just now',
      reason: 'Parked during credit pushback',
      quoteHtml:
        'Suresh Auto swap 14"→16" JAI patta + 3× Bosch filter, <span class="uncertain-mark">₹620 udhaar overdue check</span>.',
      rawTranscript:
        'Suresh Auto returned 14-inch JAI patta, swap 16-inch, 3 Bosch filters, 500 cash, rest udhaar.',
      partyId: 'suresh-auto',
      partyName: 'Suresh Auto',
      skuId: 'bosch-std',
      skuName: 'Bosch Oil Filter (Std)',
      qty: 3,
      rate: 240,
      cashPaid: 500,
    };
    const updated = await repository.addReviewItem(item);
    setAppState(updated);
    closeLiveVoice();
    showToast('Parked safely in Needs Review — live books untouched');
  }, [closeLiveVoice, showToast]);

  // Trigger 10-second Undo pill
  const showUndoBanner = useCallback(() => {
    setIsUndoVisible(true);
    setUndoSeconds(10);
    if (undoTimerRef.current) clearInterval(undoTimerRef.current);

    undoTimerRef.current = setInterval(() => {
      setUndoSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(undoTimerRef.current);
          setIsUndoVisible(false);
          setLastUndoSnapshot(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // Atomic commit of Suresh transaction with IndexedDB persistence
  const commitSureshDemo = useCallback(
    async (targetPartyId: 'suresh-auto' | 'suresh-kumar' = 'suresh-auto') => {
      stopListenRing();
      setLiveStep('commit');
      orbsRef.current.hero?.setMode('emerald', 0.95);
      soundEngine.playTone('commit');

      const partyName = targetPartyId === 'suresh-auto' ? 'Suresh Auto' : 'Suresh Kumar';
      setLastUndoSnapshot(JSON.parse(JSON.stringify(appState)));

      const newTx: StreamTransaction = {
        id: 'TXN-403',
        party: partyName,
        time: 'Just now',
        summary: 'Swap 14"→16" JAI Patta · 3× Bosch Oil Filter (Std)',
        cashDelta: 500,
        udhaarDelta: 620,
        fresh: true,
        lines: [
          { label: 'Swap delta (14" return → 16" JAI Patta)', value: '+₹400' },
          { label: '3 × Bosch Oil Filter (Std @ ₹240)', value: '+₹720' },
          { label: 'Cash paid', value: '-₹500', tone: 'emerald' },
        ],
        totalLabel: 'Net Udhaar',
        totalValue: '+₹620',
        totalTone: 'amber',
        transcript:
          'Arre, Suresh returned the 14-inch JAI patta, swap with 16-inch, add 2 Bosch oil filters—nahi 3—he paid 500 cash, put the rest on udhaar.',
        json: {
          party: partyName,
          actions: [
            { type: 'SWAP', returned: 'JAI-LS-14', issued: 'JAI-LS-16', qty: 1 },
            { type: 'SALE', sku: 'BSH-OF-240', qty: 3, corrected_from: 2 },
          ],
          cash_paid: 500,
          udhaar_delta: 620,
        },
      };

      const updated = await repository.commitTransaction(
        newTx,
        500,
        620,
        [
          { skuId: 'jai-14', stockDelta: +1 },
          { skuId: 'jai-16', stockDelta: -1 },
          { skuId: 'bosch-std', stockDelta: -3 },
        ],
        { partyId: targetPartyId, partyName, udhaarDelta: 620 }
      );

      setAppState(updated);

      setTimeout(() => {
        closeLiveVoice();
        setCurrentScreen('counter');
        showUndoBanner();
      }, 650);
    },
    [stopListenRing, appState, closeLiveVoice, showUndoBanner]
  );

  // Undo transaction atomically with IndexedDB restoration
  const handleUndo = useCallback(async () => {
    if (!lastUndoSnapshot) return;
    const restored = await repository.restoreSnapshot(lastUndoSnapshot);
    setAppState(restored);
    setLastUndoSnapshot(null);
    setIsUndoVisible(false);
    if (undoTimerRef.current) clearInterval(undoTimerRef.current);
    soundEngine.playTone('open');
    showToast('Reversed all cash, udhaar & stock changes atomically');
  }, [lastUndoSnapshot, showToast]);

  // Set the voice overlay step
  const goToLiveStep = useCallback(
    (step: LiveStep) => {
      setLiveStep(step);
      stopListenRing();

      if (step === 'dictating') {
        orbsRef.current.hero?.setMode('cool', 0.78);
        setLiveKickerText('Listening · Wispr Flow Hinglish Stream');
        setLiveMathStripHtml(null);
        setLiveTimerHint('Streaming single-breath command · Tap orb or wait to resolve');

        const tokens = [
          '“Arre, ',
          '<span class="entity-u">Suresh</span> ',
          'returned the ',
          '<span class="entity-u">14-inch JAI patta</span>, ',
          'swap with ',
          '<span class="entity-u">16-inch</span>, ',
          'add ',
          '<span class="entity-strike">2</span>',
          '<span class="entity-bold">3</span> ',
          '<span class="entity-u">Bosch oil filters</span>, ',
          'he paid ',
          '<span class="entity-cash">500 cash</span>, ',
          'put the rest on ',
          '<span class="entity-udhaar">udhaar</span>.”',
        ];

        let accumulated = '';
        tokens.forEach((chunk, idx) => {
          const t = setTimeout(() => {
            accumulated += chunk;
            setLiveCaptionHtml(accumulated);
          }, idx * 165);
          demoTimersRef.current.push(t);
        });
        return;
      }

      if (step === 'disambiguate') {
        orbsRef.current.hero?.setMode('cool', 0.55);
        setLiveKickerText('Clarifying Party · 2 Matches Found');
        setLiveCaptionHtml('“Suresh Auto or Suresh Kumar?”');
        setLiveMathStripHtml(null);
        setLiveTimerHint('Speaking prompt… mic opens automatically');

        soundEngine.speakPrompt('Suresh Auto or Suresh Kumar?', () => {
          startListenRing(5, '#38BDF8', () => {
            if (!isDemoRunning) {
              parkSureshInReview();
            }
          });
        });
        return;
      }

      if (step === 'pushback') {
        orbsRef.current.hero?.setMode('amber', 0.68);
        soundEngine.playTone('warn');
        setLiveKickerText('Proactive Credit Risk Pushback');
        setLiveCaptionHtml(
          '“Heads up — <span class="entity-bold">Suresh Auto</span> has <span class="c-amber">₹14,200</span> overdue. Still approve <span class="entity-bold">₹620</span>?”'
        );
        setLiveMathStripHtml(`
          <span>Swap +₹400</span>
          <span class="math-sep">·</span>
          <span>3×₹240 +₹720</span>
          <span class="math-sep">·</span>
          <span class="c-emerald">Cash -₹500</span>
          <span class="math-sep">→</span>
          <span class="c-amber" style="font-weight:600;">+₹620 Udhaar</span>
        `);
        setLiveTimerHint('Speaking credit alert… mic opens automatically');

        soundEngine.speakPrompt('Heads up, Suresh Auto has 14,200 overdue. Still approve 620?', () => {
          startListenRing(5, '#FBBF24', () => {
            if (!isDemoRunning) {
              parkSureshInReview();
            }
          });
        });
        return;
      }

      if (step === 'commit') {
        orbsRef.current.hero?.setMode('emerald', 0.95);
        soundEngine.playTone('commit');
        setLiveKickerText('Atomic Commit Verified');
        setLiveCaptionHtml(
          'Logged <span class="c-emerald">+₹500 cash</span> &amp; <span class="c-amber">+₹620 udhaar</span> for Suresh Auto.'
        );
        setLiveTimerHint('Updating counter ledger, party khata & inventory…');
      }
    },
    [stopListenRing, startListenRing, isDemoRunning, parkSureshInReview]
  );

  // Open live voice overlay
  const openLiveVoice = useCallback(
    (initialStep: LiveStep = 'dictating') => {
      if (currentView !== 'desktop') setCurrentView('desktop');
      setIsLiveOpen(true);
      soundEngine.playTone('open');
      goToLiveStep(initialStep);
    },
    [currentView, goToLiveStep]
  );

  // Advance step when user taps hero orb
  const handleAdvanceLiveStep = useCallback(() => {
    if (liveStep === 'dictating') goToLiveStep('disambiguate');
    else if (liveStep === 'disambiguate') goToLiveStep('pushback');
    else if (liveStep === 'pushback') commitSureshDemo('suresh-auto');
  }, [liveStep, goToLiveStep, commitSureshDemo]);

  // Choreographed Play Live Demo toggle
  const handleToggleAutoDemo = useCallback(async () => {
    if (isDemoRunning) {
      closeLiveVoice();
      return;
    }

    if (currentView !== 'desktop') setCurrentView('desktop');

    // Reset initial state if demo already ran
    if (appState.stream.some((t) => t.id === 'TXN-403')) {
      const reset = await repository.resetToFactoryState();
      setAppState(reset);
    }

    setIsDemoRunning(true);
    openLiveVoice('dictating');

    demoTimersRef.current.push(
      setTimeout(() => {
        goToLiveStep('disambiguate');
      }, 3100)
    );

    demoTimersRef.current.push(
      setTimeout(() => {
        goToLiveStep('pushback');
      }, 6500)
    );

    demoTimersRef.current.push(
      setTimeout(() => {
        commitSureshDemo('suresh-auto');
        setIsDemoRunning(false);
      }, 10400)
    );
  }, [isDemoRunning, currentView, appState.stream, openLiveVoice, goToLiveStep, commitSureshDemo, closeLiveVoice]);

  // Custom Hinglish Parser & Execution with IndexedDB
  const handleCustomCommand = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text) return;

      const lower = text.toLowerCase();
      // Self-corrections: "2 nahi 3" -> "3"
      const cleaned = lower.replace(
        /\b(\d+|ek|do|teen|chaar|paanch)\s*[-—,]?\s*(nahi|wait|matlab)\s*(\d+|ek|do|teen|chaar|paanch)\b/gi,
        '$3'
      );

      const numWords: Record<string, number> = {
        ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, chaar: 4, four: 4, paanch: 5, five: 5,
      };
      const toQty = (tok: string) => numWords[tok] || parseInt(tok, 10) || 1;

      // Extract party name
      let matchedParty = appState.parties.find((p) =>
        cleaned.includes(p.name.toLowerCase().split(' ')[0])
      );
      let partyName = matchedParty ? matchedParty.name : null;
      if (!partyName) {
        const stripped = text.replace(/^(arre|suna bhai|bhai|aapane|apne)\s+/i, '');
        const firstWord = stripped.split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, '');
        partyName =
          firstWord && firstWord.length > 2
            ? firstWord.charAt(0).toUpperCase() + firstWord.slice(1)
            : 'Walk-in Mechanic';
      }

      // Extract SKUs with phonetic Indian aliases
      const skuMatchers = [
        { id: 'jai-14', regex: /(\d+|ek|do|teen|chaar|paanch)?\s*(?:14[\s-]*inch|14")\s*(?:jai|jay)?\s*patta/i },
        { id: 'jai-16', regex: /(\d+|ek|do|teen|chaar|paanch)?\s*(?:16[\s-]*inch|16")\s*(?:jai|jay)?\s*patta/i },
        { id: 'bosch-hd', regex: /(\d+|ek|do|teen|chaar|paanch)?\s*(?:heavy|hd)\s*(?:bosch|boss|bosh)\s*(?:oil\s*)?filter/i },
        { id: 'bosch-std', regex: /(\d+|ek|do|teen|chaar|paanch)?\s*(?:bosch|boss|bosh)\s*(?:oil\s*)?filter/i },
        { id: 'dayco-belt', regex: /(\d+|ek|do|teen|chaar|paanch)?\s*(?:dayco|daico|fan)\s*belt/i },
        { id: 'skf-bearing', regex: /(\d+|ek|do|teen|chaar|paanch)?\s*(?:skf|wheel)\s*bearing/i },
      ];

      const picked: { sku: any; qty: number }[] = [];
      for (const m of skuMatchers) {
        const hit = cleaned.match(m.regex);
        if (hit) {
          const sku = appState.inventory.find((s) => s.id === m.id);
          if (sku && !picked.some((p) => p.sku.id === sku.id)) {
            picked.push({ sku, qty: toQty(hit[1]) });
          }
        }
      }

      // Extract cash paid
      let cashPaid = 0;
      const cashMatch1 = cleaned.match(/(?:paid|diya|de diya|jama)\s*₹?\s*(\d+)/i);
      const cashMatch2 = cleaned.match(/₹?\s*(\d+)\s*(?:cash|diya|de diya|jama|paid)/i);
      if (cashMatch1) cashPaid = parseInt(cashMatch1[1], 10);
      else if (cashMatch2) cashPaid = parseInt(cashMatch2[1], 10);

      // Guardrail: never commit ₹0 — route to Needs Review!
      if (picked.length === 0 && cashPaid === 0) {
        const reviewItem = {
          id: 'REV-' + Math.floor(40 + Math.random() * 50),
          time: 'Just now',
          reason: 'Zero-rupee guardrail · SKU unclear',
          quoteHtml: `<span class="uncertain-mark">${text}</span>`,
          rawTranscript: text,
          partyId: matchedParty ? matchedParty.id : 'ramesh-motors',
          partyName,
          skuId: 'bosch-std',
          skuName: 'Bosch Oil Filter (Std)',
          qty: 1,
          rate: 240,
          cashPaid: 0,
        };
        const updated = await repository.addReviewItem(reviewItem);
        setAppState(updated);
        closeLiveVoice();
        showToast('Unclear SKU — safely routed to Needs Review (never commits ₹0)');
        return;
      }

      // Deterministic math calculation
      setLastUndoSnapshot(JSON.parse(JSON.stringify(appState)));

      let gross = 0;
      const lines: any[] = [];
      const summaryParts: string[] = [];

      picked.forEach(({ sku, qty }) => {
        const sub = sku.rate * qty;
        gross += sub;
        lines.push({
          label: `${qty} × ${sku.name} (@ ${formatINR(sku.rate)})`,
          value: `+${formatINR(sub)}`,
        });
        summaryParts.push(`${qty}× ${sku.name}`);
      });

      const isUdhaar = /udhaar|udhar|baki|credit|rest/.test(cleaned);
      let udhaarDelta = 0;
      if (isUdhaar) {
        udhaarDelta = Math.max(0, gross - cashPaid);
      } else if (cashPaid === 0) {
        cashPaid = gross;
      } else {
        udhaarDelta = Math.max(0, gross - cashPaid);
      }

      if (cashPaid > 0) {
        lines.push({ label: 'Cash paid', value: `-${formatINR(cashPaid)}`, tone: 'emerald' });
      }

      const newTx: StreamTransaction = {
        id: 'TXN-' + Math.floor(410 + Math.random() * 80),
        party: partyName,
        time: 'Just now',
        summary: summaryParts.join(' · ') || 'Cash Collection',
        cashDelta: cashPaid,
        udhaarDelta,
        fresh: true,
        lines,
        totalLabel: udhaarDelta > 0 ? 'Net Udhaar' : 'Settled in Cash',
        totalValue: udhaarDelta > 0 ? `+${formatINR(udhaarDelta)}` : formatINR(cashPaid),
        totalTone: (udhaarDelta > 0 ? 'amber' : 'emerald') as 'amber' | 'emerald',
        transcript: text,
        json: {
          party: partyName,
          items: picked.map((p) => ({ sku: p.sku.code, qty: p.qty })),
          cash_paid: cashPaid,
          udhaar_delta: udhaarDelta,
        },
      };

      const updated = await repository.commitTransaction(
        newTx,
        cashPaid,
        udhaarDelta,
        picked.map((p) => ({ skuId: p.sku.id, stockDelta: -p.qty })),
        { partyId: matchedParty?.id, partyName, udhaarDelta }
      );

      setAppState(updated);
      goToLiveStep('commit');
      setLiveCaptionHtml(
        `Logged for <span class="entity-bold">${partyName}</span> — ${
          cashPaid > 0 ? `<span class="c-emerald">+${formatINR(cashPaid)} cash</span>` : ''
        } ${udhaarDelta > 0 ? `<span class="c-amber">+${formatINR(udhaarDelta)} udhaar</span>` : ''}`
      );

      setTimeout(() => {
        closeLiveVoice();
        setCurrentScreen('counter');
        showUndoBanner();
      }, 650);
    },
    [appState, closeLiveVoice, goToLiveStep, showToast, showUndoBanner]
  );

  // Toggle Live Browser Microphone (Web Audio + Speech Recognition)
  const handleToggleRealMic = useCallback(async () => {
    if (realMicActive) {
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch (_) {}
        speechRecRef.current = null;
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      }
      setRealMicActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AC = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);

      micAnalyserRef.current = analyser;
      micDataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);
      setRealMicActive(true);
      setLiveKickerText('Live Microphone · Speak Hinglish');

      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SR) {
        const sr = new SR();
        sr.lang = 'en-IN';
        sr.interimResults = true;
        sr.onresult = (ev: any) => {
          const transcript = Array.from(ev.results)
            .map((r: any) => r[0].transcript)
            .join('');
          setLiveCaptionHtml(`“${transcript}”`);
          if (ev.results[ev.results.length - 1].isFinal) {
            handleCustomCommand(transcript);
          }
        };
        speechRecRef.current = sr;
        sr.start();
      } else {
        showToast('Mic audio-reactive orb live (use keyboard pill for text parsing)');
      }
    } catch (_) {
      showToast('Mic permission unavailable — use keyboard input or Play Live Demo');
    }
  }, [realMicActive, handleCustomCommand, showToast]);

  // Restock action on inventory with IndexedDB persistence
  const handleRestock = useCallback(
    async (skuId: string) => {
      const updated = await repository.restockSKU(skuId, 5);
      setAppState(updated);
      soundEngine.playTone('open');
      const s = updated.inventory.find((item) => item.id === skuId);
      if (s) {
        showToast(`Restocked +5 × ${s.name} (now ${s.stock} pcs)`);
      }
    },
    [showToast]
  );

  // Review Queue Approve with IndexedDB persistence
  const handleApproveReview = useCallback(
    async (revId: string) => {
      const updated = await repository.approveReview(revId);
      setAppState(updated);
      soundEngine.playTone('commit');
      showToast('Approved & committed to live ledger');
    },
    [showToast]
  );

  // Review Queue Dismiss with IndexedDB persistence
  const handleDismissReview = useCallback(
    async (revId: string) => {
      const updated = await repository.dismissReview(revId);
      setAppState(updated);
      showToast('Parked capture dismissed');
    },
    [showToast]
  );

  // Send WhatsApp bill action
  const handleSendWhatsApp = useCallback(
    (name: string, balance: number, phone?: string) => {
      const url = buildWhatsAppInvoiceUrl(name, balance, undefined, phone);
      window.open(url, '_blank');
      showToast(
        balance > 0
          ? `WhatsApp bill (${formatINR(balance)}) opened for ${name}`
          : `Zero-balance statement opened for ${name}`
      );
    },
    [showToast]
  );

  // Audio Toggle
  const handleToggleAudio = useCallback(() => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    soundEngine.setAudioEnabled(next);
    showToast(next ? 'Voice replies & chimes on' : 'Muted — visual HUD only');
  }, [audioEnabled, showToast]);

  // Reset to Factory Demo State (IndexedDB + React State)
  const handleResetState = useCallback(async () => {
    closeLiveVoice();
    const fresh = await repository.resetToFactoryState();
    setAppState(fresh);
    setLastUndoSnapshot(null);
    setIsUndoVisible(false);
    showToast('Reset database to factory demo state');
  }, [closeLiveVoice, showToast]);

  // Export database backup as JSON
  const handleExportData = useCallback(() => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(appState, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `dirty_hands_backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Exported ledger & inventory JSON backup');
  }, [appState, showToast]);

  // Judge Scenario Selection handler
  const handleSelectScenario = useCallback(
    (scenario: JudgeScenario) => {
      if (scenario.id === 'swap-correction') {
        handleToggleAutoDemo();
      } else {
        openLiveVoice('dictating');
        setLiveCaptionHtml(`“${scenario.transcript}”`);
        setTimeout(() => {
          handleCustomCommand(scenario.transcript);
        }, 800);
      }
    },
    [handleToggleAutoDemo, openLiveVoice, handleCustomCommand]
  );

  // Foot-pedal (Spacebar hold / release) & Escape hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Escape' && isLiveOpen) {
        closeLiveVoice();
        return;
      }

      if (e.code === 'Space' && !e.repeat && currentView === 'desktop') {
        e.preventDefault();
        soundEngine.playFootPedal(true);
        if (!isLiveOpen) {
          openLiveVoice('dictating');
        } else {
          handleAdvanceLiveStep();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        soundEngine.playFootPedal(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isLiveOpen, currentView, openLiveVoice, handleAdvanceLiveStep, closeLiveVoice]);

  // Dynamic context chips for current live step
  const liveChips = [];
  if (liveStep === 'dictating') {
    liveChips.push({
      label: 'Continue to Disambiguation →',
      onClick: () => goToLiveStep('disambiguate'),
    });
  } else if (liveStep === 'disambiguate') {
    liveChips.push({
      label: 'Suresh Auto',
      meta: '₹14,200 overdue',
      metaTone: 'amber' as const,
      onClick: () => goToLiveStep('pushback'),
    });
    liveChips.push({
      label: 'Suresh Kumar',
      meta: '₹0 due',
      metaTone: 'emerald' as const,
      onClick: () => commitSureshDemo('suresh-kumar'),
    });
  } else if (liveStep === 'pushback') {
    liveChips.push({
      label: '“Haan, Approve”',
      isPrimaryAmber: true,
      onClick: () => commitSureshDemo('suresh-auto'),
    });
    liveChips.push({
      label: 'Park in Review',
      onClick: parkSureshInReview,
    });
    liveChips.push({
      label: 'Cancel',
      onClick: closeLiveVoice,
    });
  }

  return (
    <div className="relative min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-300">
      {/* Top Studio Switcher Bar */}
      <StudioBar
        currentView={currentView}
        onViewChange={(view) => {
          setCurrentView(view);
          if (view === 'mobile') closeLiveVoice();
        }}
        isDemoRunning={isDemoRunning}
        onToggleDemo={handleToggleAutoDemo}
        onOpenScenarios={() => setIsScenariosOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* VIEW 1: DESKTOP COUNTER OS */}
      <div
        id="desktop-view"
        className={`desktop-shell ${currentView !== 'desktop' ? 'hidden' : ''}`}
      >
        {/* Ultra-slim 64px Monochrome Navigation Rail */}
        <NavRail
          currentScreen={currentScreen}
          onScreenChange={setCurrentScreen}
          reviewCount={appState.reviews.length}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          onResetState={handleResetState}
        />

        {/* Main Desktop Workspace Area */}
        <main className="workspace">
          {currentScreen === 'counter' && (
            <CounterScreen
              cash={appState.cash}
              udhaar={appState.udhaar}
              cashCount={appState.cashCount}
              inventory={appState.inventory}
              parties={appState.parties}
              stream={appState.stream}
              onNavigateScreen={setCurrentScreen}
              onPrintReceipt={(tx) => setReceiptToPrint(tx)}
            />
          )}

          {currentScreen === 'inventory' && (
            <InventoryScreen
              inventory={appState.inventory}
              onRestock={handleRestock}
            />
          )}

          {currentScreen === 'parties' && (
            <PartiesScreen
              parties={appState.parties}
              onSendWhatsApp={handleSendWhatsApp}
            />
          )}

          {currentScreen === 'review' && (
            <ReviewScreen
              reviews={appState.reviews}
              onApproveReview={handleApproveReview}
              onDismissReview={handleDismissReview}
            />
          )}
        </main>
      </div>

      {/* VIEW 2: MOBILE APP STUDIO SHOWCASE (2 SYNCHRONIZED TITANIUM PHONES) */}
      {currentView === 'mobile' && (
        <MobileGallery
          appState={appState}
          phone2State={phone2State}
          onSetPhone2State={setPhone2State}
          onCyclePhone2State={() => {
            const states: Phone2VoiceState[] = ['listening', 'disambiguate', 'warning'];
            const next = states[(states.indexOf(phone2State) + 1) % states.length];
            setPhone2State(next);
          }}
          onApproveReview={handleApproveReview}
          onDismissReview={handleDismissReview}
          mobMiniCanvasRef={mobMiniCanvasRef}
          mobSheetCanvasRef={mobSheetCanvasRef}
          p2CanvasRef={p2CanvasRef}
          onCommitMobileDemo={() => commitSureshDemo('suresh-auto')}
        />
      )}

      {/* Floating Top-Center Undo Pill */}
      <UndoPill
        isVisible={isUndoVisible}
        secondsLeft={undoSeconds}
        onUndo={handleUndo}
      />

      {/* Resting Bottom Floating Horizon Pill (44px Fluid Canvas Orb) */}
      {currentView === 'desktop' && (
        <FloatingHorizonPill
          isVisible={!isLiveOpen}
          restingCanvasRef={restingCanvasRef}
          onClick={() => openLiveVoice('dictating')}
        />
      )}

      {/* GEMINI LIVE IMMERSIVE VOICE OVERLAY (DESKTOP) */}
      <GeminiLiveOverlay
        isOpen={isLiveOpen}
        liveStep={liveStep}
        captionHtml={liveCaptionHtml}
        kickerText={liveKickerText}
        mathStripHtml={liveMathStripHtml}
        chips={liveChips}
        timerHint={liveTimerHint}
        realMicActive={realMicActive}
        isListeningRingActive={isListeningRingActive}
        ringProgressFraction={ringProgressFraction}
        ringColorHex={ringColorHex}
        heroCanvasRef={heroCanvasRef}
        onClose={closeLiveVoice}
        onAdvanceStep={handleAdvanceLiveStep}
        onToggleRealMic={handleToggleRealMic}
        onSubmitCustomCommand={handleCustomCommand}
      />

      {/* Judge Scenario Drawer Modal */}
      <ScenarioDrawer
        isOpen={isScenariosOpen}
        onClose={() => setIsScenariosOpen(false)}
        onSelectScenario={handleSelectScenario}
      />

      {/* Settings Modal (Groq Key, DB Status, Export & Factory Reset) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onResetFactoryData={handleResetState}
        onExportData={handleExportData}
      />

      {/* Printable Thermal Receipt Modal */}
      <ReceiptModal
        transaction={receiptToPrint}
        onClose={() => setReceiptToPrint(null)}
      />

      {/* Minimal Toast Feedback */}
      <Toast message={toastMessage} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <MainApp />
    </ThemeProvider>
  );
};

export default App;
