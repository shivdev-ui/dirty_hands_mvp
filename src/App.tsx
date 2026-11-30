import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  AppState,
  StudioView,
  ScreenType,
  LiveStep,
  StreamTransaction,
  ReviewQueueItem,
  StreamReceiptLine,
  PartyAccount,
  StrictParsedCommand,
  MathBreakdown,
  ExtractedSaleItem,
  ExtractedReturnItem,
  ItemizedCalculationLine,
  InventorySKU,
  LiveEntitiesPreview,
} from './types';
import { getInitialAppState } from './data/seedData';
import { repository } from './db/repository';
import { FluidOrb } from './utils/fluidOrb';
import { soundEngine } from './utils/audioSynth';
import { speechHandler } from './utils/speech';
import { extractStructuredCommand, extractLiveEntities, detectSpokenLanguage } from './utils/nlpParser';
import { computeDeterministicMath, checkStockAvailability } from './utils/ledgerEngine';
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
  const lastUndoSnapshotRef = useRef<AppState | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [speechLang, setSpeechLang] = useState<'en-IN' | 'hi-IN'>('en-IN');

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
  const [liveEntities, setLiveEntities] = useState<LiveEntitiesPreview | null>(null);
  const [customChips, setCustomChips] = useState<any[] | null>(null);

  // 5-Second Listening Ring Countdown State
  const [isListeningRingActive, setIsListeningRingActive] = useState<boolean>(false);
  const [ringProgressFraction, setRingProgressFraction] = useState<number>(0);
  const [ringColorHex, setRingColorHex] = useState<string>('#38BDF8');

  // 10-Second Undo Banner State
  const [isUndoVisible, setIsUndoVisible] = useState<boolean>(false);
  const [undoSeconds, setUndoSeconds] = useState<number>(10);

  // Toast Notification State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto Live Demo State
  const [isDemoRunning, setIsDemoRunning] = useState<boolean>(false);

  // Real Web Audio Microphone State
  const [realMicActive, setRealMicActive] = useState<boolean>(false);

  // Active Pending Context for Disambiguation / Pushback
  const pendingContextRef = useRef<{
    parsed?: StrictParsedCommand;
    rawText?: string;
    targetParty?: PartyAccount;
    math?: MathBreakdown;
  }>({});

  // Canvas Refs for fluid orbs
  const restingCanvasRef = useRef<HTMLCanvasElement>(null);
  const heroCanvasRef = useRef<HTMLCanvasElement>(null);
  const mobMiniCanvasRef = useRef<HTMLCanvasElement>(null);
  const mobSheetCanvasRef = useRef<HTMLCanvasElement>(null);

  // FluidOrb instances ref
  const orbsRef = useRef<{
    resting?: FluidOrb;
    hero?: FluidOrb;
    mobMini?: FluidOrb;
    mobSheet?: FluidOrb;
  }>({});

  // Timers Refs
  const demoTimersRef = useRef<any[]>([]);
  const listenRingTimerRef = useRef<any>(null);
  const undoTimerRef = useRef<any>(null);
  const toastTimerRef = useRef<any>(null);
  const isLiveOpenRef = useRef<boolean>(isLiveOpen);
  isLiveOpenRef.current = isLiveOpen;
  const liveStepRef = useRef<LiveStep>(liveStep);
  liveStepRef.current = liveStep;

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
      orbs.mobMini = new FluidOrb(mobMiniCanvasRef.current, { palette: 'cool', energy: 0.32, phase: 2.1 });
    }
    if (mobSheetCanvasRef.current) {
      orbs.mobSheet = new FluidOrb(mobSheetCanvasRef.current, { palette: 'cool', energy: 0.75, phase: 3.3 });
    }

    let animId: number;
    const isLight = theme === 'light';

    const tick = (nowMs: number) => {
      const timeSec = nowMs * 0.001;
      let micLevel = 0;
      if (isLiveOpenRef.current && liveStepRef.current === 'dictating') {
        const hardwareLevel = speechHandler.getMicLevel();
        if (hardwareLevel > 0.05) {
          micLevel = hardwareLevel;
        } else {
          // Living breathing fluid orb ripples while listening
          micLevel = 0.55 + Math.sin(timeSec * 3.8) * 0.28;
        }
      }

      if (orbs.resting && restingCanvasRef.current) orbs.resting.render(timeSec, micLevel, isLight);
      if (orbs.hero && heroCanvasRef.current) orbs.hero.render(timeSec, micLevel, isLight);
      if (orbs.mobMini && mobMiniCanvasRef.current) orbs.mobMini.render(timeSec, micLevel, isLight);
      if (orbs.mobSheet && mobSheetCanvasRef.current) orbs.mobSheet.render(timeSec, micLevel, isLight);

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
        setLiveTimerHint(`Mic open automatically · ${left.toFixed(1)}s hands-free window`);

        if (frac >= 1) {
          stopListenRing();
          if (onTimeout) onTimeout();
        }
      }, 50);
    },
    [stopListenRing]
  );

  // Stop real mic & speech recognition cleanly
  const stopLiveVoiceSession = useCallback(() => {
    speechHandler.stopListening();
    setRealMicActive(false);
  }, []);

  // Close live voice interface cleanly
  const closeLiveVoice = useCallback(() => {
    setIsLiveOpen(false);
    setLiveStep('idle');
    stopListenRing();
    stopLiveVoiceSession();
    setLiveEntities(null);
    setCustomChips(null);

    // Clear demo timers
    demoTimersRef.current.forEach((t) => clearTimeout(t));
    demoTimersRef.current = [];
    setIsDemoRunning(false);
    pendingContextRef.current = {};
  }, [stopListenRing, stopLiveVoiceSession]);

  // Park unclear transaction in Needs Review (persisted to IndexedDB)
  const parkInReview = useCallback(
    async (reason = 'Parked during verification', rawText = 'Voice counter dictation') => {
      const ctx = pendingContextRef.current;
      const party = ctx?.targetParty?.name || ctx?.parsed?.customerQuery || 'Unresolved Counter Party';
      const item: ReviewQueueItem = {
        id: 'REV-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
        time: 'Just now',
        reason,
        quoteHtml: `<span class="uncertain-mark">${rawText}</span>`,
        rawTranscript: rawText,
        partyId: ctx?.targetParty?.id || 'unresolved',
        partyName: party,
        skuId: ctx?.parsed?.sales?.[0]?.resolvedSku || 'unresolved-sku',
        skuName: ctx?.parsed?.sales?.[0]?.resolvedName || ctx?.parsed?.sales?.[0]?.rawAlias || 'Unresolved Item',
        qty: ctx?.parsed?.sales?.[0]?.resolvedQuantity || 1,
        rate: ctx?.parsed?.sales?.[0]?.unitPrice || 0,
        cashPaid: ctx?.parsed?.payment?.amount || 0,
      };
      const updated = await repository.addReviewItem(item);
      setAppState(updated);
      closeLiveVoice();
      showToast('Parked safely in Needs Review — live books untouched');
    },
    [closeLiveVoice, showToast]
  );

  // Undo transaction atomically with IndexedDB restoration
  const handleUndo = useCallback(async () => {
    const target = lastUndoSnapshotRef.current || lastUndoSnapshot;
    if (!target) return;

    speechHandler.stopListening();
    if (undoTimerRef.current) clearInterval(undoTimerRef.current);

    const restored = await repository.restoreSnapshot(target);
    setAppState(restored);
    setLastUndoSnapshot(null);
    lastUndoSnapshotRef.current = null;
    setIsUndoVisible(false);
    soundEngine.playTone('open');
    showToast('Reversed all cash, udhaar & stock changes atomically');
  }, [lastUndoSnapshot, showToast]);

  // Trigger 10-second Undo pill with active spoken listener
  const showUndoBanner = useCallback(() => {
    setIsUndoVisible(true);
    setUndoSeconds(10);
    if (undoTimerRef.current) clearInterval(undoTimerRef.current);

    // Auto-listen for spoken "Undo", "Wapas", "Cancel", "Ruko"
    speechHandler.startUndoListener(() => {
      handleUndo();
    });

    undoTimerRef.current = setInterval(() => {
      setUndoSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(undoTimerRef.current);
          speechHandler.stopListening();
          setIsUndoVisible(false);
          setLastUndoSnapshot(null);
          lastUndoSnapshotRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [handleUndo]);

  // Commit transaction atomically to IndexedDB with explicit itemized calculation
  const commitTransactionAtomic = useCallback(
    async (
      targetParty: PartyAccount,
      parsed: StrictParsedCommand,
      math: MathBreakdown,
      rawText: string,
      inventoryOverride?: InventorySKU[]
    ) => {
      stopListenRing();
      setLiveStep('commit');
      orbsRef.current.hero?.setMode('emerald', 0.95);
      soundEngine.playTone('commit');

      const snapshotCopy = JSON.parse(JSON.stringify(appState));
      setLastUndoSnapshot(snapshotCopy);
      lastUndoSnapshotRef.current = snapshotCopy;

      const lines: StreamReceiptLine[] = math.itemizedLines.map((l: ItemizedCalculationLine) => ({
        label: l.label,
        value: `${l.amount >= 0 ? '+' : ''}${formatINR(l.amount)}`,
        tone: l.type === 'cash' ? 'emerald' : l.type === 'net' ? 'amber' : 'primary',
      }));

      if (math.cashPaid > 0 && !lines.some((l: StreamReceiptLine) => l.label.toLowerCase().includes('cash'))) {
        lines.push({
          label: 'Cash paid',
          value: `-${formatINR(math.cashPaid)}`,
          tone: 'emerald',
        });
      }

      const summaryParts: string[] = [];
      if (parsed.returns.length > 0 && parsed.sales.length > 0) {
        summaryParts.push(`Swap ${parsed.returns[0].rawAlias} → ${parsed.sales[0].rawAlias}`);
        if (parsed.sales.length > 1) {
          summaryParts.push(
            parsed.sales
              .slice(1)
              .map((s: ExtractedSaleItem) => `${s.resolvedQuantity}× ${s.resolvedName || s.rawAlias}`)
              .join(' · ')
          );
        }
      } else {
        parsed.sales.forEach((s: ExtractedSaleItem) =>
          summaryParts.push(`${s.resolvedQuantity}× ${s.resolvedName || s.rawAlias}`)
        );
      }

      let summaryText = summaryParts.join(' · ');
      if (!summaryText) {
        if (math.cashPaid > 0 && parsed.sales.length === 0 && parsed.returns.length === 0) {
          summaryText = `Payment Received · ${formatINR(math.cashPaid)}`;
        } else {
          summaryText = 'Counter Transaction';
        }
      }

      const newTx: StreamTransaction = {
        id: 'TXN-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
        party: targetParty.name,
        time: 'Just now',
        summary: summaryText,
        cashDelta: math.cashPaid,
        udhaarDelta: math.netUdhaar,
        fresh: true,
        lines,
        totalLabel: math.netUdhaar > 0 ? 'Net Udhaar' : (math.grossPayable === 0 && math.cashPaid > 0 ? 'Cash Received' : 'Settled in Cash'),
        totalValue: math.netUdhaar > 0 ? `+${formatINR(math.netUdhaar)}` : formatINR(math.cashPaid),
        totalTone: (math.netUdhaar > 0 ? 'amber' : 'emerald') as 'amber' | 'emerald',
        transcript: rawText,
        json: {
          party: targetParty.name,
          intents: parsed.intents,
          returns: parsed.returns,
          sales: parsed.sales,
          cash_paid: math.cashPaid,
          udhaar_delta: math.netUdhaar,
        },
      };

      // Calculate Stock Deltas
      const inv = inventoryOverride || appState.inventory;
      const stockDeltas: { skuId: string; stockDelta: number }[] = [];
      parsed.returns.forEach((r: ExtractedReturnItem) => {
        const item = inv.find((s) => s.id === r.resolvedSku || s.code === r.resolvedSku);
        if (item) stockDeltas.push({ skuId: item.id, stockDelta: +r.quantity });
      });
      parsed.sales.forEach((s: ExtractedSaleItem) => {
        const item = inv.find((i) => i.id === s.resolvedSku || i.code === s.resolvedSku);
        if (item) stockDeltas.push({ skuId: item.id, stockDelta: -s.resolvedQuantity });
      });

      const updated = await repository.commitTransaction(
        newTx,
        math.cashPaid,
        math.netUdhaar,
        stockDeltas,
        { partyId: targetParty.id, partyName: targetParty.name, udhaarDelta: math.netUdhaar }
      );

      setAppState(updated);
      setLiveKickerText('Atomic Commit Verified');
      const captionAmounts = [
        math.cashPaid > 0 ? `<span class="c-emerald">+${formatINR(math.cashPaid)} cash</span>` : '',
        math.netUdhaar > 0 ? `<span class="c-amber">+${formatINR(math.netUdhaar)} udhaar</span>` : '',
        math.netUdhaar < 0 ? `<span class="c-emerald">-${formatINR(Math.abs(math.netUdhaar))} udhaar cleared</span>` : '',
      ].filter(Boolean).join(' · ');

      setLiveCaptionHtml(
        `Logged for <span class="entity-bold">${targetParty.name}</span>${captionAmounts ? ` — ${captionAmounts}` : ''}`
      );

      setTimeout(() => {
        closeLiveVoice();
        setCurrentScreen('counter');
        showUndoBanner();
        showToast(`Logged to Live Ledger · ${targetParty.name}`);
      }, 900);
    },
    [appState, closeLiveVoice, showToast, showUndoBanner, stopListenRing]
  );

  // Proceed with matched party, evaluate credit risk, and speak pushback if overdue
  const proceedWithMatchedParty = useCallback(
    async (
      targetParty: PartyAccount,
      parsed: StrictParsedCommand,
      rawText: string,
      inventoryOverride?: InventorySKU[]
    ) => {
      const inv = inventoryOverride || appState.inventory;
      const math = computeDeterministicMath(parsed, inv);
      pendingContextRef.current = { parsed, rawText, targetParty, math };

      // 1. INVENTORY STOCK GUARDRAIL CHECK
      const stockCheck = checkStockAvailability(parsed, inv);

      // 1A. ZERO STOCK (Out of stock: 0 units available)
      if (stockCheck.hasZeroStock) {
        const outItem = stockCheck.zeroStockItems[0];
        setLiveStep('pushback');
        orbsRef.current.hero?.setMode('amber', 0.88);
        soundEngine.playTone('warn');
        setLiveKickerText('Inventory Guardrail · Out of Stock Alert');
        const lang = detectSpokenLanguage(rawText);

        if (lang === 'hi') {
          setLiveCaptionHtml(
            `“<span class="c-amber">⚠️ Out of Stock:</span> <strong>${outItem.item.name}</strong> dukan me <span class="c-amber">0 bacha hai</span>. Phir bhi bechein ya restock karein?”`
          );
          setLiveTimerHint('Restock ya sell anyway boliye…');
        } else {
          setLiveCaptionHtml(
            `“<span class="c-amber">⚠️ Out of Stock:</span> <strong>${outItem.item.name}</strong> has <span class="c-amber">0 units in stock</span>. Still sell or restock?”`
          );
          setLiveTimerHint('Speaking out-of-stock warning… mic opens automatically');
        }

        setLiveMathStripHtml(
          `<span class="c-amber" style="font-weight:700;">Stock: 0 Available</span> <span class="math-sep">·</span> Requested: ${outItem.requestedQty} <span class="math-sep">·</span> Rate: ${formatINR(outItem.item.rate)}`
        );

        setCustomChips([
          {
            label: `📦 Restock +5 & Sell (${formatINR(outItem.requestedQty * outItem.item.rate)})`,
            color: '#10B981',
            onClick: async () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              const updatedState = await repository.restockSKU(outItem.item.id, 5);
              setAppState(updatedState);
              showToast(`Restocked +5 ${outItem.item.name}`);
              proceedWithMatchedParty(targetParty, parsed, rawText, updatedState.inventory);
            },
          },
          {
            label: `⚠️ Sell Anyway (Backorder)`,
            color: '#F59E0B',
            onClick: () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              const bypassParsed: StrictParsedCommand = {
                ...parsed,
                sales: parsed.sales.map((s) =>
                  s.resolvedSku === outItem.sale.resolvedSku ? { ...s, isJustInTime: true } : s
                ),
              };
              proceedWithMatchedParty(targetParty, bypassParsed, rawText, inv);
            },
          },
          {
            label: `❌ Park in Review / Cancel`,
            color: '#EF4444',
            onClick: () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              parkInReview(`Out of stock guardrail: ${outItem.item.name} (0 available)`, rawText);
            },
          },
        ]);

        const promptVoice =
          lang === 'hi'
            ? `${outItem.item.name} out of stock hai, dukan me zero bacha hai. Phir bhi bechein ya restock karein?`
            : `${outItem.item.name} is out of stock, zero available. Still sell or restock?`;

        soundEngine.speakPrompt(
          promptVoice,
          () => {
            startListenRing(6, '#FBBF24', () => {
              parkInReview('Parked during zero-stock pushback timeout', rawText);
            });
            speechHandler.startListening(async (ans) => {
              const low = ans.toLowerCase();
              if (low.includes('restock') || low.includes('stock') || low.includes('add') || low.includes('manga')) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                const updatedState = await repository.restockSKU(outItem.item.id, 5);
                setAppState(updatedState);
                showToast(`Restocked +5 ${outItem.item.name}`);
                proceedWithMatchedParty(targetParty, parsed, rawText, updatedState.inventory);
              } else if (low.includes('becho') || low.includes('sell') || low.includes('approve') || low.includes('haan') || low.includes('yes') || low.includes('kar do')) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                const bypassParsed: StrictParsedCommand = {
                  ...parsed,
                  sales: parsed.sales.map((s) =>
                    s.resolvedSku === outItem.sale.resolvedSku ? { ...s, isJustInTime: true } : s
                  ),
                };
                proceedWithMatchedParty(targetParty, bypassParsed, rawText, inv);
              } else if (low.includes('cancel') || low.includes('no') || low.includes('nahi') || low.includes('ruko') || low.includes('park')) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                parkInReview(`Dismissed by user: ${outItem.item.name} zero-stock`, rawText);
              }
            });
          },
          lang === 'hi' ? 'hi-IN' : 'en-IN'
        );
        return;
      }

      // 1B. INSUFFICIENT STOCK (e.g. requested 5, but only 3 in stock)
      if (stockCheck.hasInsufficientStock) {
        const insItem = stockCheck.insufficientStockItems[0];
        setLiveStep('pushback');
        orbsRef.current.hero?.setMode('amber', 0.88);
        soundEngine.playTone('warn');
        setLiveKickerText('Inventory Guardrail · Partial Stock Alert');
        const lang = detectSpokenLanguage(rawText);

        if (lang === 'hi') {
          setLiveCaptionHtml(
            `“<span class="c-amber">⚠️ Insufficient Stock:</span> <strong>${insItem.item.name}</strong> ke sirf <span class="c-amber">${insItem.availableQty} bache hain</span> (mange: ${insItem.requestedQty}). Sirf ${insItem.availableQty} bechein ya restock karein?”`
          );
          setLiveTimerHint('Sell available ya restock boliye…');
        } else {
          setLiveCaptionHtml(
            `“<span class="c-amber">⚠️ Insufficient Stock:</span> Only <span class="c-amber">${insItem.availableQty} units of ${insItem.item.name}</span> available (requested: ${insItem.requestedQty}). Sell ${insItem.availableQty} or restock?”`
          );
          setLiveTimerHint('Speaking partial stock alert… mic opens automatically');
        }

        setLiveMathStripHtml(
          `<span class="c-amber" style="font-weight:700;">Available: ${insItem.availableQty}</span> <span class="math-sep">·</span> Requested: ${insItem.requestedQty} <span class="math-sep">·</span> Unit Rate: ${formatINR(insItem.item.rate)}`
        );

        setCustomChips([
          {
            label: `Sell ${insItem.availableQty} Available (${formatINR(insItem.availableQty * insItem.item.rate)})`,
            color: '#3B82F6',
            onClick: () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              const adjustedParsed: StrictParsedCommand = {
                ...parsed,
                sales: parsed.sales.map((s) =>
                  s.resolvedSku === insItem.sale.resolvedSku
                    ? {
                        ...s,
                        resolvedQuantity: insItem.availableQty,
                        total: insItem.availableQty * (s.unitPrice || insItem.item.rate),
                      }
                    : s
                ),
              };
              proceedWithMatchedParty(targetParty, adjustedParsed, rawText);
            },
          },
          {
            label: `📦 Restock +5 & Sell ${insItem.requestedQty} (${formatINR(insItem.requestedQty * insItem.item.rate)})`,
            color: '#10B981',
            onClick: async () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              const updatedState = await repository.restockSKU(insItem.item.id, 5);
              setAppState(updatedState);
              showToast(`Restocked +5 ${insItem.item.name}`);
              proceedWithMatchedParty(targetParty, parsed, rawText, updatedState.inventory);
            },
          },
          {
            label: `❌ Cancel`,
            color: '#EF4444',
            onClick: () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              parkInReview(`Partial stock: ${insItem.item.name} (${insItem.availableQty} of ${insItem.requestedQty})`, rawText);
            },
          },
        ]);

        const promptVoice =
          lang === 'hi'
            ? `${insItem.item.name} ke sirf ${insItem.availableQty} bache hain, jabki ${insItem.requestedQty} mange hain. Sirf ${insItem.availableQty} bechein ya restock karein?`
            : `Only ${insItem.availableQty} of ${insItem.item.name} available. Sell ${insItem.availableQty} or restock?`;

        soundEngine.speakPrompt(
          promptVoice,
          () => {
            startListenRing(6, '#FBBF24', () => {
              parkInReview('Parked during partial stock timeout', rawText);
            });
            speechHandler.startListening(async (ans) => {
              const low = ans.toLowerCase();
              if (low.includes('available') || low.includes('jitna hai') || low.includes('bache hue') || low.includes('theek') || low.includes('haan')) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                const adjustedParsed: StrictParsedCommand = {
                  ...parsed,
                  sales: parsed.sales.map((s) =>
                    s.resolvedSku === insItem.sale.resolvedSku
                      ? {
                          ...s,
                          resolvedQuantity: insItem.availableQty,
                          total: insItem.availableQty * (s.unitPrice || insItem.item.rate),
                        }
                      : s
                  ),
                };
                proceedWithMatchedParty(targetParty, adjustedParsed, rawText);
              } else if (low.includes('restock') || low.includes('stock') || low.includes('add') || low.includes('manga')) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                const updatedState = await repository.restockSKU(insItem.item.id, 5);
                setAppState(updatedState);
                showToast(`Restocked +5 ${insItem.item.name}`);
                proceedWithMatchedParty(targetParty, parsed, rawText, updatedState.inventory);
              } else if (low.includes('cancel') || low.includes('no') || low.includes('nahi') || low.includes('ruko') || low.includes('park')) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                parkInReview(`Dismissed by user: partial stock ${insItem.item.name}`, rawText);
              }
            });
          },
          lang === 'hi' ? 'hi-IN' : 'en-IN'
        );
        return;
      }

      const overdueAmt = targetParty.overdue ?? (targetParty.overdueDays >= 15 ? targetParty.balance : 0);

      // Overdue Credit Risk Pushback check
      if (overdueAmt > 0 && math.netUdhaar > 0) {
        setLiveStep('pushback');
        orbsRef.current.hero?.setMode('amber', 0.72);
        soundEngine.playTone('warn');
        setLiveKickerText('Proactive Credit Risk Pushback');
        const lang = detectSpokenLanguage(rawText);

        if (lang === 'hi') {
          setLiveCaptionHtml(
            `“${targetParty.name} ka <span class="c-amber">${formatINR(overdueAmt)} purana udhaar</span> baki hai. Approve karein <span class="entity-bold">${formatINR(math.netUdhaar)}</span>?”`
          );
          setLiveTimerHint('Approve ya cancel boliye…');
        } else {
          setLiveCaptionHtml(
            `“Heads up — <span class="entity-bold">${targetParty.name}</span> has <span class="c-amber">${formatINR(overdueAmt)}</span> overdue. Still approve <span class="entity-bold">${formatINR(math.netUdhaar)}</span>?”`
          );
          setLiveTimerHint('Speaking credit alert… mic opens automatically');
        }

        const stripTokens: string[] = [];
        if (math.swapDelta !== 0) {
          stripTokens.push(`Swap ${math.swapDelta > 0 ? '+' : ''}${formatINR(math.swapDelta)}`);
        }
        if (math.additionalSalesTotal > 0) {
          stripTokens.push(`Sales +${formatINR(math.additionalSalesTotal)}`);
        }
        if (math.cashPaid > 0) {
          stripTokens.push(`<span class="c-emerald">Cash -${formatINR(math.cashPaid)}</span>`);
        }
        stripTokens.push(`<span class="c-amber" style="font-weight:600;">→ +${formatINR(math.netUdhaar)} Udhaar</span>`);
        setLiveMathStripHtml(stripTokens.join(' <span class="math-sep">·</span> '));

        const promptVoice =
          lang === 'hi'
            ? `${targetParty.name} ka ${overdueAmt} purana udhaar baki hai. Phir bhi approve karein?`
            : `Heads up, ${targetParty.name} has ${overdueAmt} overdue. Still approve ${math.netUdhaar}?`;

        soundEngine.speakPrompt(
          promptVoice,
          () => {
            startListenRing(5, '#FBBF24', () => {
              parkInReview('Parked during overdue pushback timeout', rawText);
            });
            // Auto-reopen mic to listen for "approve" or "cancel"
            speechHandler.startListening((ans) => {
              const low = ans.toLowerCase();
              if (
                low.includes('approve') ||
                low.includes('haan') ||
                low.includes('yes') ||
                low.includes('ok') ||
                low.includes('theek') ||
                low.includes('kar do')
              ) {
                stopListenRing();
                speechHandler.stopListening();
                commitTransactionAtomic(targetParty, parsed, math, rawText, inv);
              } else if (
                low.includes('cancel') ||
                low.includes('park') ||
                low.includes('no') ||
                low.includes('nahi') ||
                low.includes('ruko') ||
                low.includes('mat karo')
              ) {
                stopListenRing();
                speechHandler.stopListening();
                parkInReview('Dismissed by user during credit warning', rawText);
              }
            });
          },
          lang === 'hi' ? 'hi-IN' : 'en-IN'
        );
        return;
      }

      // No overdue risk -> Commit directly
      await commitTransactionAtomic(targetParty, parsed, math, rawText, inv);
    },
    [appState.inventory, commitTransactionAtomic, parkInReview, startListenRing, stopListenRing]
  );

  // Resolve ambiguous product candidate (e.g. 14-inch vs 16-inch JAI Patta)
  const resolveAmbiguousProduct = useCallback(
    (
      cand: InventorySKU,
      qty: number,
      targetParty: PartyAccount,
      parsed: StrictParsedCommand,
      rawText: string
    ) => {
      stopListenRing();
      speechHandler.stopListening();
      setCustomChips(null);

      const resolvedSale: ExtractedSaleItem = {
        rawAlias: cand.name,
        resolvedSku: cand.id,
        resolvedQuantity: qty,
        resolvedName: cand.name,
        unitPrice: cand.rate,
        total: cand.rate * qty,
      };

      const remainingSales = (parsed.sales || []).filter(
        (s) =>
          !s.rawAlias.toLowerCase().includes('patta') &&
          !s.rawAlias.toLowerCase().includes('pata') &&
          !s.rawAlias.toLowerCase().includes('kamani')
      );

      const resolvedParsed: StrictParsedCommand = {
        ...parsed,
        sales: [...remainingSales, resolvedSale],
        ambiguousItem: undefined,
        isZeroValue: false,
      };

      setLiveEntities({
        party: targetParty.name,
        items: [{ name: cand.name, qty, price: cand.rate }],
        hasUdhaar: true,
      });

      proceedWithMatchedParty(targetParty, resolvedParsed, rawText);
    },
    [proceedWithMatchedParty, stopListenRing]
  );

  // Handle party & product disambiguation pipeline
  const handlePartyAndProductResolution = useCallback(
    (targetParty: PartyAccount, parsed: StrictParsedCommand, text: string) => {
      // Check for ambiguous product / variant crosscheck (e.g. 14-inch vs 16-inch JAI Patta)
      if (parsed.ambiguousItem && parsed.ambiguousItem.candidates.length > 1) {
        const amb = parsed.ambiguousItem;
        const c1 = amb.candidates[0];
        const c2 = amb.candidates[1];
        const lang = detectSpokenLanguage(text);

        pendingContextRef.current = { parsed, rawText: text, targetParty };
        setLiveStep('disambiguate');
        orbsRef.current.hero?.setMode('cool', 0.65);

        if (lang === 'hi') {
          setLiveKickerText(`Clarifying Product · ${amb.rawAlias} (14 ya 16 inch?)`);
          setLiveCaptionHtml(
            `“<span class="entity-bold">${c1.name} (${formatINR(c1.rate)})</span> ya <span class="entity-bold">${c2.name} (${formatINR(c2.rate)})</span>?”`
          );
          setLiveTimerHint('14 ya 16 inch boliye ya chip tap karein');
        } else {
          setLiveKickerText(`Clarifying Product · ${amb.rawAlias}`);
          setLiveCaptionHtml(
            `“<span class="entity-bold">${c1.name} (${formatINR(c1.rate)})</span> or <span class="entity-bold">${c2.name} (${formatINR(c2.rate)})</span>?”`
          );
          setLiveTimerHint('Speaking question… choose variant or speak 14 / 16');
        }

        const variantChips = amb.candidates.map((cand) => ({
          label: cand.name,
          meta: formatINR(cand.rate),
          metaTone: 'emerald' as const,
          onClick: () => {
            resolveAmbiguousProduct(cand, amb.quantity, targetParty, parsed, text);
          },
        }));
        setCustomChips(variantChips);

        const promptVoice =
          lang === 'hi'
            ? `${c1.name.includes('Patta') ? '14-inch ya 16-inch patta?' : `${c1.name} ya ${c2.name}?`}`
            : `${c1.name} or ${c2.name}?`;

        soundEngine.speakPrompt(
          promptVoice,
          () => {
            startListenRing(5, '#38BDF8', () => {
              parkInReview(`Product clarification timeout · ${amb.rawAlias}`, text);
            });

            speechHandler.startListening((ans) => {
              const low = ans.toLowerCase();
              if (
                low.includes('14') ||
                low.includes('first') ||
                low.includes('1') ||
                low.includes('chaudah') ||
                low.includes('चौदह') ||
                low.includes(c1.name.toLowerCase()) ||
                low.includes('std')
              ) {
                stopListenRing();
                speechHandler.stopListening();
                resolveAmbiguousProduct(c1, amb.quantity, targetParty, parsed, text);
              } else if (
                low.includes('16') ||
                low.includes('second') ||
                low.includes('2') ||
                low.includes('solah') ||
                low.includes('सोलह') ||
                low.includes(c2.name.toLowerCase()) ||
                low.includes('heavy') ||
                low.includes('hd')
              ) {
                stopListenRing();
                speechHandler.stopListening();
                resolveAmbiguousProduct(c2, amb.quantity, targetParty, parsed, text);
              }
            });
          },
          lang === 'hi' ? 'hi-IN' : 'en-IN'
        );
        return;
      }

      // No ambiguous item -> proceed directly
      proceedWithMatchedParty(targetParty, parsed, text);
    },
    [parkInReview, proceedWithMatchedParty, resolveAmbiguousProduct, startListenRing, stopListenRing]
  );

  // Master Hinglish Command Processor (Groq API + Upgraded Local Hinglish Fallback)
  const handleCustomCommand = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text) return;

      const cleanWords = text.replace(/^[\s.,?!;:'"“”]+|[\s.,?!;:'"“”]+$/g, '').trim();
      if (cleanWords.length < 2) {
        setLiveKickerText("⚠️ Didn't catch that — speak louder or tap a quick test below");
        setLiveCaptionHtml('“Listening… speak counter command in Hinglish, Hindi, or English”');
        return;
      }

      setIsLiveOpen(true);
      soundEngine.playTone('open');
      setLiveKickerText('Resolving with Groq / Hinglish Engine…');
      setLiveCaptionHtml(`“${cleanWords}”`);

      // Update live entity preview with recognized text
      const preview = extractLiveEntities(cleanWords);
      setLiveEntities(preview);

      // Extract structured command with Groq LLaMA 3.3 70B or smart local fallback
      const parsed = await extractStructuredCommand(cleanWords, appState.inventory, appState.parties);

      // Guardrail: Never commit ₹0 transaction!
      if (
        parsed.isZeroValue ||
        (!parsed.ambiguousItem &&
          parsed.returns.length === 0 &&
          parsed.sales.length === 0 &&
          (!parsed.payment || parsed.payment.amount === 0))
      ) {
        // If the speech recognized a customer/party (e.g. "Ramu ka" or "Chintu") but no items yet:
        const rawQuery = (parsed.customerQuery || '').trim();
        if (rawQuery && rawQuery.toLowerCase() !== 'counter customer') {
          const lang = detectSpokenLanguage(cleanWords);
          if (lang === 'hi') {
            setLiveKickerText(`Customer: ${rawQuery} · Item ya amount boliye`);
            setLiveCaptionHtml(`“${rawQuery} — kya liya? (jaise 2 Bosch filter ya ₹500 cash)”`);
            setLiveTimerHint('Mic open · Item boliye ya quick chip tap karein');
          } else {
            setLiveKickerText(`Customer: ${rawQuery} · Speak item or amount`);
            setLiveCaptionHtml(`“${rawQuery} — what did they take? (e.g. 2 Bosch filter or ₹500 cash)”`);
            setLiveTimerHint('Mic open · Speak items now or tap a sample test chip');
          }
          const promptVoice = lang === 'hi' ? `${rawQuery} ne kya liya?` : `What did ${rawQuery} take?`;
          soundEngine.speakPrompt(
            promptVoice,
            () => {
              startLiveVoiceSession();
            },
            lang === 'hi' ? 'hi-IN' : 'en-IN'
          );
          return;
        }

        // If the speech was fewer than 4 letters or no words recognized, do NOT park empty junk in review
        const wordCount = cleanWords.split(/\s+/).filter(Boolean).length;
        if (cleanWords.length < 5 || wordCount < 2) {
          setLiveKickerText('⚠️ Unclear command — speak louder or tap a quick test below');
          setLiveCaptionHtml(`“${cleanWords}”`);
          showToast('SKU or amount unclear. Please retry or tap a sample test chip.');
          return;
        }

        await parkInReview('Zero-rupee guardrail · SKU or amount unclear', cleanWords);
        return;
      }

      // Party matching & disambiguation
      const rawQuery = (parsed.customerQuery || '').trim();
      const explicitlySaidCounter =
        cleanWords.toLowerCase().includes('counter customer') ||
        cleanWords.toLowerCase().includes('walk-in') ||
        cleanWords.toLowerCase().includes('walk in') ||
        cleanWords.toLowerCase().includes('cash counter');

      const isCustomerMissing = !rawQuery && !explicitlySaidCounter;

      // If customer is missing (e.g. "2 patte leke gaya", "jay pata leke gaya"), prompt: "Customer kaun hai?"
      if (isCustomerMissing) {
        const lang = detectSpokenLanguage(cleanWords);
        pendingContextRef.current = { parsed, rawText: text };
        setLiveStep('disambiguate');
        orbsRef.current.hero?.setMode('cool', 0.65);

        if (lang === 'hi') {
          setLiveKickerText('Clarifying Customer · Kiske khate me likhna hai?');
          setLiveCaptionHtml(
            '“<span class="entity-bold">Customer kaun hai?</span> (Suresh, Ramesh, Chintu, ya Cash Walk-in)”'
          );
          setLiveTimerHint('Customer ka naam boliye ya chip tap karein…');
        } else {
          setLiveKickerText('Clarifying Customer · Name not specified');
          setLiveCaptionHtml(
            '“<span class="entity-bold">Who is the customer?</span> (Suresh, Ramesh, Chintu, or Walk-in Cash)”'
          );
          setLiveTimerHint('Speaking question… choose customer or speak name');
        }

        const partyChips = [
          ...appState.parties.slice(0, 5).map((p) => {
            const overdue = p.overdue ?? (p.overdueDays >= 15 ? p.balance : 0);
            return {
              label: p.name,
              meta: overdue > 0 ? `${formatINR(overdue)} overdue` : '₹0 due',
              metaTone: (overdue > 0 ? 'amber' : 'emerald') as 'amber' | 'emerald',
              onClick: () => {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                parsed.customerQuery = p.name;
                handlePartyAndProductResolution(p, parsed, text);
              },
            };
          }),
          {
            label: 'Cash / Walk-in Customer',
            meta: 'Cash Sale',
            metaTone: 'emerald' as const,
            onClick: () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              parsed.customerQuery = 'Counter Customer';
              const walkInParty: PartyAccount = {
                id: 'counter-customer',
                name: 'Counter Customer',
                balance: 0,
                overdue: 0,
                limit: 15000,
                overdueDays: 0,
              };
              handlePartyAndProductResolution(walkInParty, parsed, text);
            },
          },
        ];
        setCustomChips(partyChips);

        const promptVoice = lang === 'hi' ? 'Customer kaun hai?' : 'Who is the customer?';
        soundEngine.speakPrompt(
          promptVoice,
          () => {
            startListenRing(6, '#38BDF8', () => {
              parkInReview('Customer clarification timeout · Parked in review', text);
            });

            speechHandler.startListening((ans) => {
              const low = ans.toLowerCase();
              const matched = appState.parties.find((p) => {
                const pLow = p.name.toLowerCase();
                const parts = pLow.split(' ');
                return low.includes(pLow) || parts.some((prt) => prt.length >= 3 && low.includes(prt));
              });

              if (matched) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                parsed.customerQuery = matched.name;
                handlePartyAndProductResolution(matched, parsed, text);
              } else if (
                low.includes('cash') ||
                low.includes('counter') ||
                low.includes('walk in') ||
                low.includes('walk-in') ||
                low.includes('rokad')
              ) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                parsed.customerQuery = 'Counter Customer';
                const walkInParty: PartyAccount = {
                  id: 'counter-customer',
                  name: 'Counter Customer',
                  balance: 0,
                  overdue: 0,
                  limit: 15000,
                  overdueDays: 0,
                };
                handlePartyAndProductResolution(walkInParty, parsed, text);
              } else if (low.trim().length >= 3) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                const cleanName = low.charAt(0).toUpperCase() + low.slice(1);
                parsed.customerQuery = cleanName;
                const newParty: PartyAccount = {
                  id: 'jit-' + cleanName.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Date.now(),
                  name: cleanName,
                  balance: 0,
                  overdue: 0,
                  limit: 15000,
                  overdueDays: 0,
                };
                handlePartyAndProductResolution(newParty, parsed, text);
              }
            });
          },
          lang === 'hi' ? 'hi-IN' : 'en-IN'
        );
        return;
      }

      const qLower = rawQuery.toLowerCase();
      let matchingParties: PartyAccount[] = [];

      // Avoid matching empty string or generic counter customer
      if (qLower && qLower.length >= 2 && qLower !== 'counter customer' && qLower !== 'walk-in') {
        matchingParties = appState.parties.filter((p) => {
          const pLower = p.name.toLowerCase();
          const pFirst = pLower.split(' ')[0];
          // Exact name match or first name match
          if (pLower === qLower || pFirst === qLower) return true;
          // Substring match only if query is long enough to avoid false hits
          if (qLower.length >= 4 && (pLower.includes(qLower) || qLower.includes(pFirst))) {
            return true;
          }
          return false;
        });
      }

      // If multiple parties match (e.g. Suresh -> Suresh Auto vs Suresh Kumar)
      if (matchingParties.length > 1) {
        pendingContextRef.current = { parsed, rawText: text };
        setLiveStep('disambiguate');
        orbsRef.current.hero?.setMode('cool', 0.55);
        const lang = detectSpokenLanguage(text);

        if (lang === 'hi') {
          setLiveKickerText(`Clarifying Party · Kaunsa ${rawQuery}?`);
          setLiveCaptionHtml(`“${matchingParties.map((p) => p.name).join(' ya ')}?”`);
        } else {
          setLiveKickerText(`Clarifying Party · ${matchingParties.length} Matches Found`);
          setLiveCaptionHtml(`“${matchingParties.map((p) => p.name).join(' or ')}?”`);
        }
        setLiveMathStripHtml(null);
        setLiveTimerHint('Speaking prompt… mic opens automatically');

        const partyChips = matchingParties.map((p) => {
          const overdue = p.overdue ?? (p.overdueDays >= 15 ? p.balance : 0);
          return {
            label: p.name,
            meta: overdue > 0 ? `${formatINR(overdue)} overdue` : '₹0 due',
            metaTone: (overdue > 0 ? 'amber' : 'emerald') as 'amber' | 'emerald',
            onClick: () => {
              stopListenRing();
              speechHandler.stopListening();
              setCustomChips(null);
              handlePartyAndProductResolution(p, parsed, text);
            },
          };
        });
        setCustomChips(partyChips);

        const promptVoice =
          lang === 'hi'
            ? `${matchingParties[0].name} ya ${matchingParties[1].name}?`
            : `${matchingParties[0].name} or ${matchingParties[1].name}?`;

        soundEngine.speakPrompt(
          promptVoice,
          () => {
            startListenRing(5, '#38BDF8', () => {
              parkInReview('Disambiguation timeout · Parked in review', text);
            });

            // Auto-reopen mic to listen for matching party names
            speechHandler.startListening((cand) => {
              const low = cand.toLowerCase();
              const p0Name = matchingParties[0].name.toLowerCase();
              const p1Name = matchingParties[1].name.toLowerCase();
              const p0Parts = p0Name.split(' ');
              const p1Parts = p1Name.split(' ');

              if (
                low.includes(p0Name) ||
                p0Parts.some((part) => part.length >= 3 && low.includes(part)) ||
                low.includes('first') ||
                low.includes('pehla') ||
                low.includes('1')
              ) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                handlePartyAndProductResolution(matchingParties[0], parsed, text);
              } else if (
                low.includes(p1Name) ||
                p1Parts.some((part) => part.length >= 3 && low.includes(part)) ||
                low.includes('second') ||
                low.includes('doosra') ||
                low.includes('dusra') ||
                low.includes('2')
              ) {
                stopListenRing();
                speechHandler.stopListening();
                setCustomChips(null);
                handlePartyAndProductResolution(matchingParties[1], parsed, text);
              }
            });
          },
          lang === 'hi' ? 'hi-IN' : 'en-IN'
        );
        return;
      }

      // If exactly 1 party matched from DB, use it.
      // If 0 matches, create a Just-In-Time (JIT) party with 0 overdue! Never fall back to suresh-auto!
      let targetParty: PartyAccount;
      if (matchingParties.length === 1) {
        targetParty = matchingParties[0];
      } else {
        const partyName =
          rawQuery && rawQuery.length >= 2 && rawQuery.toLowerCase() !== 'counter customer'
            ? rawQuery.charAt(0).toUpperCase() + rawQuery.slice(1)
            : 'Counter Customer';
        targetParty = {
          id: 'jit-' + partyName.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Date.now(),
          name: partyName,
          balance: 0,
          overdue: 0,
          limit: 15000,
          overdueDays: 0,
        };
      }

      handlePartyAndProductResolution(targetParty, parsed, text);
    },
    [
      appState.inventory,
      appState.parties,
      handlePartyAndProductResolution,
      parkInReview,
      startListenRing,
      stopListenRing,
    ]
  );

  // Language toggle for speech recognition (en-IN Hinglish vs hi-IN Hindi)
  const handleToggleSpeechLang = useCallback(() => {
    setSpeechLang((prev) => {
      const next = prev === 'en-IN' ? 'hi-IN' : 'en-IN';
      speechHandler.setLanguage(next);
      showToast(`Language set to: ${next === 'hi-IN' ? 'Hindi (हिन्दी)' : 'Hinglish (en-IN)'}`);
      return next;
    });
  }, [showToast]);

  // START REAL LIVE VOICE DICTATION (ZERO HARDCODED TOKENS)
  const startLiveVoiceSession = useCallback(async () => {
    if (currentView !== 'desktop') setCurrentView('desktop');
    setIsLiveOpen(true);
    setIsDemoRunning(false);
    setLiveStep('dictating');
    setLiveTranscript('');
    setLiveEntities(null);
    setCustomChips(null);
    setRealMicActive(true);
    orbsRef.current.hero?.setMode('cool', 0.85);
    soundEngine.playTone('open');

    setLiveKickerText('Live Microphone Active · Listening');
    setLiveCaptionHtml('“Listening… speak counter command in Hinglish, Hindi, or English”');
    setLiveMathStripHtml(null);
    setLiveTimerHint(
      speechHandler.getIsPushToTalk()
        ? '🟢 Foot-Pedal Held (Spacebar) · Speak freely, release Space to commit'
        : 'Mic open · Speaks naturally with auto-pause commit (or hold Space for foot-pedal)'
    );

    // Start Web Speech Recognition directly with full mic access (clean, proven 05520ac logic)
    speechHandler.startListening(
      (interimText) => {
        setLiveTranscript(interimText);
        setLiveKickerText('Listening… voice detected');
        const highlighted = interimText
          .replace(
            /\b(\d+|ek|do|teen|chaar|paanch)\s*[-—,]?\s*(nahi|wait|matlab)\s*(\d+|ek|do|teen|chaar|paanch)\b/gi,
            '<span class="entity-strike">$1</span> <span class="entity-bold">$3</span>'
          )
          .replace(/\b(cash|jama|diya|रुपये|रोकड़)\b/gi, '<span class="entity-cash">$1</span>')
          .replace(/\b(udhaar|udhar|baki|उधार|खाता|बाकी)\b/gi, '<span class="entity-udhaar">$1</span>');
        setLiveCaptionHtml(`“${highlighted}”`);

        // Real-time live entity extraction for badge strip
        const preview = extractLiveEntities(interimText);
        setLiveEntities(preview);
      },
      (finalText) => {
        setLiveTranscript(finalText);
        stopLiveVoiceSession();
        setLiveKickerText('Parsing with Groq / Hinglish Engine…');
        handleCustomCommand(finalText);
      },
      (errorMsg) => {
        showToast(errorMsg);
        setLiveKickerText(errorMsg);
      },
      (statusMsg) => {
        setLiveKickerText(statusMsg);
      }
    );
  }, [currentView, showToast, stopLiveVoiceSession, handleCustomCommand]);

  // Toggle real mic on/off inside overlay
  const handleToggleRealMic = useCallback(() => {
    if (realMicActive) {
      stopLiveVoiceSession();
      setLiveKickerText('Microphone Paused · Use keyboard or Wispr Flow input');
      showToast('Microphone paused');
    } else {
      startLiveVoiceSession();
      showToast('Microphone listening');
    }
  }, [realMicActive, stopLiveVoiceSession, startLiveVoiceSession, showToast]);

  // Advance step when user taps hero orb or clicks Done Speaking
  const handleAdvanceLiveStep = useCallback(() => {
    if (liveStep === 'dictating') {
      setLiveKickerText('⚡ Transcribing with Groq Whisper Large v3 Turbo…');
      speechHandler.finishAndSubmit();
      return;
    } else if (liveStep === 'disambiguate') {
      const ctx = pendingContextRef.current;
      if (ctx.parsed?.ambiguousItem && ctx.targetParty) {
        const cand = ctx.parsed.ambiguousItem.candidates[0];
        resolveAmbiguousProduct(
          cand,
          ctx.parsed.ambiguousItem.quantity,
          ctx.targetParty,
          ctx.parsed,
          ctx.rawText || ''
        );
      } else if (ctx.parsed && ctx.rawText) {
        const party = ctx.targetParty || appState.parties.find((p) => p.id === 'suresh-auto') || appState.parties[0];
        proceedWithMatchedParty(party, ctx.parsed, ctx.rawText);
      } else {
        goToDemoStep('pushback');
      }
    } else if (liveStep === 'pushback') {
      if (pendingContextRef.current.targetParty && pendingContextRef.current.parsed && pendingContextRef.current.math) {
        commitTransactionAtomic(
          pendingContextRef.current.targetParty,
          pendingContextRef.current.parsed,
          pendingContextRef.current.math,
          pendingContextRef.current.rawText || ''
        );
      } else {
        commitSureshDemo('suresh-auto');
      }
    }
  }, [liveStep, liveTranscript, stopLiveVoiceSession, handleCustomCommand, appState.parties, proceedWithMatchedParty, commitTransactionAtomic]);

  // Run Choreographed Demo Step (used ONLY for automated presentation demo)
  const goToDemoStep = useCallback(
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
              parkInReview('Disambiguation timeout · Parked in review');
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
              parkInReview('Credit pushback timeout · Parked in review');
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
    [stopListenRing, startListenRing, isDemoRunning, parkInReview]
  );

  // Commit Suresh Demo transaction
  const commitSureshDemo = useCallback(
    async (targetPartyId: 'suresh-auto' | 'suresh-kumar' = 'suresh-auto') => {
      stopListenRing();
      setLiveStep('commit');
      orbsRef.current.hero?.setMode('emerald', 0.95);
      soundEngine.playTone('commit');

      const partyName = targetPartyId === 'suresh-auto' ? 'Suresh Auto' : 'Suresh Kumar';
      const snapshotCopy = JSON.parse(JSON.stringify(appState));
      setLastUndoSnapshot(snapshotCopy);
      lastUndoSnapshotRef.current = snapshotCopy;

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
      }, 350);
    },
    [stopListenRing, appState, closeLiveVoice, showUndoBanner]
  );

  // Play Live Demo toggle (Choreographed Presentation Demo)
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
    setIsLiveOpen(true);
    soundEngine.playTone('open');
    goToDemoStep('dictating');

    demoTimersRef.current.push(
      setTimeout(() => {
        goToDemoStep('disambiguate');
      }, 3100)
    );

    demoTimersRef.current.push(
      setTimeout(() => {
        goToDemoStep('pushback');
      }, 6500)
    );

    demoTimersRef.current.push(
      setTimeout(() => {
        commitSureshDemo('suresh-auto');
        setIsDemoRunning(false);
      }, 10400)
    );
  }, [isDemoRunning, currentView, appState.stream, goToDemoStep, commitSureshDemo, closeLiveVoice]);

  // Inventory Restock Action with IndexedDB persistence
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
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(appState, null, 2));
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
        handleCustomCommand(scenario.transcript);
      }
    },
    [handleToggleAutoDemo, handleCustomCommand]
  );

  // Foot-pedal (Spacebar hold / release), Undo & Escape hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If 10-second Undo pill is visible, Space, U, or Ctrl+Z triggers Undo immediately!
      if (isUndoVisible) {
        if (
          e.code === 'Space' ||
          e.code === 'KeyU' ||
          (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey))
        ) {
          e.preventDefault();
          handleUndo();
          return;
        }
      }

      const activeEl = document.activeElement as HTMLInputElement;
      if (activeEl?.tagName === 'INPUT' || activeEl?.tagName === 'TEXTAREA') {
        // If Space is pressed on empty command bar, treat as Foot-Pedal / Push-To-Talk
        if (e.code === 'Space' && activeEl.id === 'custom-command-input' && (!activeEl.value || !activeEl.value.trim())) {
          e.preventDefault();
          activeEl.blur();
          soundEngine.playFootPedal(true);
          speechHandler.setPushToTalk(true);
          if (!isLiveOpen) {
            startLiveVoiceSession();
          } else if (liveStep === 'dictating') {
            setLiveTimerHint('🟢 Foot-Pedal Held (Spacebar) · Speak freely, release Space to commit');
          } else {
            handleAdvanceLiveStep();
          }
          return;
        }
        // Allow regular typing if input has words
        if (e.code !== 'Escape') return;
      }

      if (e.code === 'Escape' && isLiveOpen) {
        closeLiveVoice();
        return;
      }

      if (e.code === 'Space' && !e.repeat && currentView === 'desktop') {
        e.preventDefault();
        soundEngine.playFootPedal(true);
        speechHandler.setPushToTalk(true);
        if (!isLiveOpen) {
          startLiveVoiceSession();
        } else if (liveStep === 'dictating') {
          setLiveTimerHint('🟢 Foot-Pedal Held (Spacebar) · Speak freely, release Space to commit');
        } else {
          handleAdvanceLiveStep();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && currentView === 'desktop') {
        soundEngine.playFootPedal(false);
        const wasPTT = speechHandler.getIsPushToTalk();
        speechHandler.setPushToTalk(false);
        if (wasPTT && isLiveOpen && liveStep === 'dictating') {
          setLiveTimerHint('Mic open · Speaks naturally with auto-pause commit (or hold Space for foot-pedal)');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isLiveOpen, liveStep, isUndoVisible, currentView, startLiveVoiceSession, handleAdvanceLiveStep, closeLiveVoice, handleUndo]);

  // Dynamic context chips for current live step
  const liveChips = [];
  if (liveStep === 'dictating') {
    liveChips.push({
      label: 'Done Speaking (Resolve) →',
      onClick: handleAdvanceLiveStep,
    });
  } else if (liveStep === 'disambiguate') {
    liveChips.push({
      label: 'Suresh Auto',
      meta: '₹14,200 overdue',
      metaTone: 'amber' as const,
      onClick: () => {
        stopListenRing();
        speechHandler.stopListening();
        const party = appState.parties.find((p) => p.id === 'suresh-auto') as PartyAccount;
        if (pendingContextRef.current.parsed && pendingContextRef.current.rawText) {
          proceedWithMatchedParty(party, pendingContextRef.current.parsed, pendingContextRef.current.rawText);
        } else {
          goToDemoStep('pushback');
        }
      },
    });
    liveChips.push({
      label: 'Suresh Kumar',
      meta: '₹0 due',
      metaTone: 'emerald' as const,
      onClick: () => {
        stopListenRing();
        speechHandler.stopListening();
        const party = appState.parties.find((p) => p.id === 'suresh-kumar') as PartyAccount;
        if (pendingContextRef.current.parsed && pendingContextRef.current.rawText) {
          proceedWithMatchedParty(party, pendingContextRef.current.parsed, pendingContextRef.current.rawText);
        } else {
          commitSureshDemo('suresh-kumar');
        }
      },
    });
  } else if (liveStep === 'pushback') {
    liveChips.push({
      label: '“Haan, Approve”',
      isPrimaryAmber: true,
      onClick: () => {
        stopListenRing();
        speechHandler.stopListening();
        if (
          pendingContextRef.current.targetParty &&
          pendingContextRef.current.parsed &&
          pendingContextRef.current.math
        ) {
          commitTransactionAtomic(
            pendingContextRef.current.targetParty,
            pendingContextRef.current.parsed,
            pendingContextRef.current.math,
            pendingContextRef.current.rawText || ''
          );
        } else {
          commitSureshDemo('suresh-auto');
        }
      },
    });
    liveChips.push({
      label: 'Park in Review',
      onClick: () => {
        stopListenRing();
        speechHandler.stopListening();
        parkInReview('Parked from credit pushback', pendingContextRef.current.rawText || 'Suresh Auto transaction');
      },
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
        {/* Ultra-slim 64px Navigation Rail */}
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

      {/* VIEW 2: SINGLE CENTERED MOBILE APP STUDIO SHOWCASE */}
      {currentView === 'mobile' && (
        <MobileGallery
          appState={appState}
          onApproveReview={handleApproveReview}
          onDismissReview={handleDismissReview}
          mobMiniCanvasRef={mobMiniCanvasRef}
          mobSheetCanvasRef={mobSheetCanvasRef}
          onCommitMobileDemo={() => commitSureshDemo('suresh-auto')}
          onStartLiveVoice={startLiveVoiceSession}
          onSubmitCustomCommand={handleCustomCommand}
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
          onClick={startLiveVoiceSession}
        />
      )}

      {/* GEMINI LIVE IMMERSIVE VOICE OVERLAY (DESKTOP) */}
      <GeminiLiveOverlay
        isOpen={isLiveOpen}
        liveStep={liveStep}
        captionHtml={liveCaptionHtml}
        kickerText={liveKickerText}
        mathStripHtml={liveMathStripHtml}
        chips={customChips || liveChips}
        timerHint={liveTimerHint}
        realMicActive={realMicActive}
        isListeningRingActive={isListeningRingActive}
        ringProgressFraction={ringProgressFraction}
        ringColorHex={ringColorHex}
        heroCanvasRef={heroCanvasRef}
        liveTranscript={liveTranscript}
        liveEntities={liveEntities}
        speechLang={speechLang}
        onToggleSpeechLang={handleToggleSpeechLang}
        onOpenSettings={() => setIsSettingsOpen(true)}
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
