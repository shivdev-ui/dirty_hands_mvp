import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Party,
  StockItem,
  TransactionRecord,
  VoiceState,
  PendingAmbiguity,
  NeedsReviewItem,
  StrictParsedCommand,
  MathBreakdown,
} from './types';
import { INITIAL_PARTIES, INITIAL_STOCK } from './data/seedData';
import { soundEngine } from './utils/audioSynth';
import { speechHandler } from './utils/speech';
import { extractStructuredCommand } from './utils/nlpParser';
import { computeDeterministicMath, createTransactionRecord } from './utils/ledgerEngine';
import { AmbientHUDHeader } from './components/AmbientHUDHeader';
import { LiveLedgerColumn } from './components/LiveLedgerColumn';
import { PartiesColumn } from './components/PartiesColumn';
import { InventoryColumn } from './components/InventoryColumn';
import { AudioOrb } from './components/AudioOrb';
import { DisambiguationModal } from './components/DisambiguationModal';
import { CreditWarningBanner } from './components/CreditWarningBanner';
import { NeedsReviewDrawer } from './components/NeedsReviewDrawer';
import { ScenarioSimulator } from './components/ScenarioSimulator';

export const App: React.FC = () => {
  // State: Data Models
  const [parties, setParties] = useState<Party[]>(INITIAL_PARTIES);
  const [stock, setStock] = useState<StockItem[]>(INITIAL_STOCK);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [todayCash, setTodayCash] = useState<number>(1400); // Morning drawer cash baseline
  const [needsReviewItems, setNeedsReviewItems] = useState<NeedsReviewItem[]>([]);

  // State: Voice & Interactive Flow
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [isFootPedalPressed, setIsFootPedalPressed] = useState<boolean>(false);
  const [currentTranscript, setCurrentTranscript] = useState<string>('');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [silenceProgress, setSilenceProgress] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isNoiseSimulated, setIsNoiseSimulated] = useState<boolean>(false);
  const [isReviewDrawerOpen, setIsReviewDrawerOpen] = useState<boolean>(false);

  // State: Ambiguity & Approval
  const [pendingAmbiguity, setPendingAmbiguity] = useState<PendingAmbiguity | null>(null);
  const [ambiguityCountdown, setAmbiguityCountdown] = useState<number>(5);
  const [pendingCreditApproval, setPendingCreditApproval] = useState<{
    party: Party;
    command: StrictParsedCommand;
    math: MathBreakdown;
  } | null>(null);
  const [creditCountdown, setCreditCountdown] = useState<number>(5);

  // State: 10-Second Undo
  const [canUndoId, setCanUndoId] = useState<string | null>(null);
  const [undoCountdown, setUndoCountdown] = useState<number>(10);

  // Highlighting
  const [highlightedPartyId, setHighlightedPartyId] = useState<string | undefined>(undefined);
  const [highlightedSku, setHighlightedSku] = useState<string | undefined>(undefined);

  // Refs for timers
  const ambiguityTimerRef = useRef<any>(null);
  const creditTimerRef = useRef<any>(null);
  const undoTimerRef = useRef<any>(null);
  const typingTimerRef = useRef<any>(null);

  // Derived Top HUD Totals
  const totalUdhaar = parties.reduce((sum, p) => sum + p.overdue, 0);
  const lowStockCount = stock.filter(s => s.quantity < s.minThreshold).length;

  // Handle Foot Pedal Down (Spacebar or Click)
  const handlePedalDown = useCallback(() => {
    if (isFootPedalPressed) return;
    setIsFootPedalPressed(true);
    soundEngine.playFootPedal(true);
    setVoiceState('LISTENING');
    setCurrentTranscript('');
    setInterimTranscript('');
    setSilenceProgress(0);

    // Start Web Speech API recognition fallback
    speechHandler.startListening(
      (text, isFinal) => {
        if (isFinal) {
          setCurrentTranscript(text);
          setInterimTranscript('');
        } else {
          setInterimTranscript(text);
        }
      },
      (finalText) => {
        handleProcessSpeech(finalText);
      }
    );
  }, [isFootPedalPressed]);

  // Handle Foot Pedal Up (Release)
  const handlePedalUp = useCallback(() => {
    if (!isFootPedalPressed) return;
    setIsFootPedalPressed(false);
    soundEngine.playFootPedal(false);

    // Stop listening & capture captured text
    const text = speechHandler.stopListening();
    const fullText = (currentTranscript || text || interimTranscript).trim();

    if (fullText) {
      handleProcessSpeech(fullText);
    } else {
      setTimeout(() => {
        setVoiceState('IDLE');
      }, 500);
    }
  }, [isFootPedalPressed, currentTranscript, interimTranscript]);

  // Keyboard Shortcuts (Hold Space for Foot Pedal, Z for Undo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === 'Space' && !e.repeat && !isFootPedalPressed) {
        e.preventDefault();
        handlePedalDown();
      }

      if ((e.key === 'z' || e.key === 'Z') && canUndoId) {
        handleUndo(canUndoId);
      }

      // Quick numbers for disambiguation
      if (pendingAmbiguity && pendingAmbiguity.options) {
        if (e.key === '1' && pendingAmbiguity.options[0]) {
          handleDisambiguate(pendingAmbiguity.options[0].value);
        } else if (e.key === '2' && pendingAmbiguity.options[1]) {
          handleDisambiguate(pendingAmbiguity.options[1].value);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && isFootPedalPressed) {
        e.preventDefault();
        handlePedalUp();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isFootPedalPressed, handlePedalDown, handlePedalUp, canUndoId, pendingAmbiguity]);

  // Main Speech Processor (Groq API LLaMA 3.3 70B / Smart Local Hinglish + Zero-Rupee Guard)
  const handleProcessSpeech = async (spokenText: string) => {
    setVoiceState('PARSING');
    setCurrentTranscript(spokenText);

    // 1. Strict JSON Extraction (Zero arithmetic, Groq LLM or Smart Local)
    const parsed = await extractStructuredCommand(spokenText, stock, parties);

    // CRITICAL FIX 1: NEVER allow a ₹0 transaction or unrecognized command to commit to Live Ledger!
    if (parsed.isZeroValue) {
      soundEngine.playWarningPing();
      setVoiceState('IDLE');

      const zeroReviewItem: NeedsReviewItem = {
        id: `REV-${Date.now().toString(36).toUpperCase()}`,
        timestamp: new Date().toLocaleTimeString('en-IN'),
        rawTranscript: spokenText,
        reason: 'ZERO_VALUE_OR_UNRESOLVED',
        partialData: {
          note: 'Blocked ₹0 / empty transaction from committing to live ledger.',
          parsed,
        },
      };

      setNeedsReviewItems(prev => [zeroReviewItem, ...prev]);
      return;
    }

    // 2. Just-In-Time Party Creation
    let activeParties = [...parties];
    let matchedParty: Party | undefined;

    if (parsed.justInTimeParty && parsed.justInTimeParty.isNew) {
      const newPartyName = parsed.justInTimeParty.name;
      matchedParty = {
        id: `pty-${newPartyName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`,
        name: newPartyName,
        type: 'GARAGE',
        phone: 'Counter Walk-in',
        overdue: 0,
        creditLimit: 10000,
        location: 'Tier-2 Market Counter',
        isJustInTime: true,
      };
      activeParties = [matchedParty, ...activeParties];
      setParties(activeParties);
    }

    // 3. Just-In-Time Item Creation
    let activeStock = [...stock];
    if (parsed.justInTimeItem && parsed.justInTimeItem.isNew) {
      const newItemName = parsed.justInTimeItem.name;
      const newSku = `SKU-${newItemName.toUpperCase().slice(0, 4)}-${Math.floor(Math.random() * 900 + 100)}`;
      const newStockItem: StockItem = {
        sku: newSku,
        name: newItemName,
        category: 'Counter Consumables',
        price: parsed.justInTimeItem.price,
        quantity: 15,
        minThreshold: 5,
        aliases: [newItemName.toLowerCase()],
        isJustInTime: true,
      };

      // Map sale item to this new SKU
      parsed.sales.forEach(s => {
        if (s.rawAlias.toLowerCase().includes(newItemName.toLowerCase()) || s.isJustInTime) {
          s.resolvedSku = newSku;
          s.resolvedName = newItemName;
        }
      });

      activeStock = [newStockItem, ...activeStock];
      setStock(activeStock);
    }

    // 4. Check for Ambiguous Item first (e.g. "4 filters" without brand)
    const hasAmbiguousItem = parsed.sales.some(s => s.rawAlias.includes('unspecified') || (!s.resolvedSku && !s.isJustInTime));
    if (hasAmbiguousItem) {
      setVoiceState('DISAMBIGUATING_ITEM');
      const question = '240 or 420 for Bosch filter?';
      speechHandler.speak(question);

      setPendingAmbiguity({
        type: 'ITEM',
        question,
        options: [
          { label: 'Bosch Filter ₹240', value: 'BSH-OF-09', detail: 'Compact / Standard Truck SKU' },
          { label: 'Heavy Duty Filter ₹420', value: 'BSH-OF-42', detail: 'Multi-axle Heavy Commercial' },
        ],
        contextData: { parsed, spokenText, activeStock, activeParties },
        timeoutSeconds: 5,
        secondsRemaining: 5,
      });
      startAmbiguityCountdown({ parsed, spokenText });
      return;
    }

    // 5. Identity Disambiguation: Check Customer
    const query = parsed.customerQuery.toLowerCase();
    if (query.includes('suresh')) {
      const matches = activeParties.filter(p => p.name.toLowerCase().includes('suresh'));
      if (matches.length > 1) {
        setVoiceState('DISAMBIGUATING_PARTY');
        const question = 'Suresh Auto or Suresh Kumar?';
        speechHandler.speak(question);

        setPendingAmbiguity({
          type: 'PARTY',
          question,
          options: [
            {
              label: 'Suresh Auto',
              value: 'pty-suresh-auto',
              detail: `Overdue: ₹${matches[0].overdue.toLocaleString('en-IN')} • Fleet Garage`,
            },
            {
              label: 'Suresh Kumar',
              value: 'pty-suresh-kumar',
              detail: `Overdue: ₹${matches[1].overdue.toLocaleString('en-IN')} • Tata Ace Owner`,
            },
          ],
          contextData: { parsed, spokenText, activeStock, activeParties },
          timeoutSeconds: 5,
          secondsRemaining: 5,
        });

        startAmbiguityCountdown({ parsed, spokenText });
        return;
      }
    }

    // If not already matched by JIT creation, find in active parties
    if (!matchedParty) {
      matchedParty = activeParties.find(p => p.name.toLowerCase().includes(query)) || activeParties[0];
    }

    proceedWithPartyAndMath(matchedParty, parsed, activeStock);
  };

  // 5-Second Ambiguity Countdown with Zero-Interruption Fallback
  const startAmbiguityCountdown = (contextData: any) => {
    if (ambiguityTimerRef.current) clearInterval(ambiguityTimerRef.current);
    setAmbiguityCountdown(5);

    ambiguityTimerRef.current = setInterval(() => {
      setAmbiguityCountdown(prev => {
        if (prev <= 1) {
          clearInterval(ambiguityTimerRef.current);
          handleAmbiguityTimeout(contextData);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Zero-Interruption Fallback: Park to Needs Review Drawer
  const handleAmbiguityTimeout = (contextData: any) => {
    soundEngine.playFootPedal(false);
    setPendingAmbiguity(null);
    setVoiceState('IDLE');

    const newItem: NeedsReviewItem = {
      id: `REV-${Date.now().toString(36).toUpperCase()}`,
      timestamp: new Date().toLocaleTimeString('en-IN'),
      rawTranscript: contextData.spokenText || currentTranscript,
      reason: 'IGNORED_DISAMBIGUATION',
      partialData: contextData.parsed,
    };

    setNeedsReviewItems(prev => [newItem, ...prev]);
  };

  // Resolve Ambiguity Option (User says or clicks option)
  const handleDisambiguate = (selectedId: string) => {
    if (ambiguityTimerRef.current) clearInterval(ambiguityTimerRef.current);

    if (pendingAmbiguity?.type === 'PARTY') {
      const party = parties.find(p => p.id === selectedId);
      const parsed = pendingAmbiguity.contextData.parsed;
      const currentStockRef = pendingAmbiguity.contextData.activeStock || stock;
      setPendingAmbiguity(null);

      if (party) {
        proceedWithPartyAndMath(party, parsed, currentStockRef);
      }
    } else if (pendingAmbiguity?.type === 'ITEM') {
      const parsed = pendingAmbiguity.contextData.parsed;
      const currentStockRef = pendingAmbiguity.contextData.activeStock || stock;
      const currentPartiesRef = pendingAmbiguity.contextData.activeParties || parties;
      setPendingAmbiguity(null);

      parsed.sales.forEach((s: any) => {
        if (!s.resolvedSku) {
          s.resolvedSku = selectedId;
          s.resolvedName = selectedId === 'BSH-OF-09' ? 'Bosch Oil Filter' : 'Heavy Duty Filter';
          s.unitPrice = 240;
          s.total = s.resolvedQuantity * 240;
        }
      });

      const party = currentPartiesRef.find((p: any) => p.name.toLowerCase().includes(parsed.customerQuery.toLowerCase())) || currentPartiesRef[0];
      proceedWithPartyAndMath(party, parsed, currentStockRef);
    }
  };

  // Deterministic Math and Credit Pushback
  const proceedWithPartyAndMath = (party: Party, parsed: StrictParsedCommand, currentStockList: StockItem[]) => {
    const math = computeDeterministicMath(parsed, currentStockList);

    // CRITICAL: Double check zero-rupee bug
    if (math.grossPayable === 0 && math.cashPaid === 0 && parsed.returns.length === 0 && parsed.sales.length === 0) {
      soundEngine.playWarningPing();
      setVoiceState('IDLE');
      const zeroReviewItem: NeedsReviewItem = {
        id: `REV-${Date.now().toString(36).toUpperCase()}`,
        timestamp: new Date().toLocaleTimeString('en-IN'),
        rawTranscript: parsed.rawTranscript,
        reason: 'ZERO_VALUE_OR_UNRESOLVED',
        partialData: { note: 'Zero rupee calculation', parsed, math },
      };
      setNeedsReviewItems(prev => [zeroReviewItem, ...prev]);
      return;
    }

    setHighlightedPartyId(party.id);

    // Credit Pushback: if party has > ₹10,000 overdue and net credit is being requested
    if (party.overdue > 10000 && math.netUdhaar > 0) {
      setVoiceState('AWAITING_APPROVAL');
      setPendingCreditApproval({ party, command: parsed, math });

      const promptMsg = `Heads up, ${party.name} has ₹${party.overdue.toLocaleString('en-IN')} overdue. Still approve ₹${math.netUdhaar}?`;
      speechHandler.speak(promptMsg);

      startCreditApprovalCountdown({ party, command: parsed, math, stockList: currentStockList });
    } else {
      commitTransaction(party, parsed, math, currentStockList);
    }
  };

  const startCreditApprovalCountdown = (approvalData: any) => {
    if (creditTimerRef.current) clearInterval(creditTimerRef.current);
    setCreditCountdown(5);

    creditTimerRef.current = setInterval(() => {
      setCreditCountdown(prev => {
        if (prev <= 1) {
          clearInterval(creditTimerRef.current);
          handleCreditTimeout(approvalData);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleCreditTimeout = (approvalData: any) => {
    setPendingCreditApproval(null);
    setVoiceState('IDLE');

    const newItem: NeedsReviewItem = {
      id: `REV-${Date.now().toString(36).toUpperCase()}`,
      timestamp: new Date().toLocaleTimeString('en-IN'),
      rawTranscript: approvalData.command.rawTranscript,
      reason: 'IGNORED_CREDIT_PUSHBACK',
      partialData: {
        party: approvalData.party.name,
        overdue: approvalData.party.overdue,
        requestedCredit: approvalData.math.netUdhaar,
        math: approvalData.math,
      },
    };

    setNeedsReviewItems(prev => [newItem, ...prev]);
  };

  const handleApproveCredit = () => {
    if (creditTimerRef.current) clearInterval(creditTimerRef.current);
    if (pendingCreditApproval) {
      const { party, command, math } = pendingCreditApproval;
      setPendingCreditApproval(null);
      commitTransaction(party, command, math, stock);
    }
  };

  const handleRejectCredit = () => {
    if (creditTimerRef.current) clearInterval(creditTimerRef.current);
    setPendingCreditApproval(null);
    setVoiceState('IDLE');
    soundEngine.playFootPedal(false);
  };

  // Atomic Commit Cascade
  const commitTransaction = (
    party: Party,
    command: StrictParsedCommand,
    math: MathBreakdown,
    currentStockList: StockItem[]
  ) => {
    setVoiceState('COMMITTING');

    const newTx = createTransactionRecord(party, command, math, currentStockList);
    soundEngine.playCommitChime();

    // 1. Atomically update inventory
    let lowStockTriggered = false;
    setStock(prevStock => {
      return prevStock.map(item => {
        const changeRecord = newTx.stockChanges.find(sc => sc.sku === item.sku);
        if (changeRecord) {
          const newQty = item.quantity + changeRecord.change;
          if (newQty < item.minThreshold && item.quantity >= item.minThreshold) {
            lowStockTriggered = true;
          }
          return { ...item, quantity: newQty };
        }
        return item;
      });
    });

    if (lowStockTriggered) {
      setTimeout(() => soundEngine.playLowStockAlert(), 400);
    }

    // 2. Atomically update party's overdue udhaar
    setParties(prevParties => {
      return prevParties.map(p => {
        if (p.id === party.id) {
          return { ...p, overdue: p.overdue + math.netUdhaar };
        }
        return p;
      });
    });

    // 3. Update drawer cash
    if (math.cashPaid > 0) {
      setTodayCash(prev => prev + math.cashPaid);
    }

    // 4. Push to transaction ledger
    setTransactions(prev => [newTx, ...prev]);

    // 5. Activate 10-Second Undo Banner
    setCanUndoId(newTx.id);
    startUndoCountdown(newTx.id);

    setTimeout(() => {
      setVoiceState('IDLE');
      setHighlightedPartyId(undefined);
    }, 700);
  };

  const startUndoCountdown = (txId: string) => {
    if (undoTimerRef.current) clearInterval(undoTimerRef.current);
    setUndoCountdown(10);

    undoTimerRef.current = setInterval(() => {
      setUndoCountdown(prev => {
        if (prev <= 1) {
          clearInterval(undoTimerRef.current);
          setCanUndoId(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleUndo = (txId: string) => {
    if (undoTimerRef.current) clearInterval(undoTimerRef.current);
    setCanUndoId(null);

    const txToUndo = transactions.find(t => t.id === txId);
    if (!txToUndo || txToUndo.status === 'UNDONE') return;

    soundEngine.playUndo();

    // 1. Rollback stock
    setStock(prevStock => {
      return prevStock.map(item => {
        const changeRecord = txToUndo.stockChanges.find(sc => sc.sku === item.sku);
        if (changeRecord) {
          return { ...item, quantity: item.quantity - changeRecord.change };
        }
        return item;
      });
    });

    // 2. Rollback party udhaar
    setParties(prevParties => {
      return prevParties.map(p => {
        if (p.id === txToUndo.partyId) {
          return { ...p, overdue: p.overdue - txToUndo.math.netUdhaar };
        }
        return p;
      });
    });

    // 3. Rollback cash
    if (txToUndo.cashLogged > 0) {
      setTodayCash(prev => prev - txToUndo.cashLogged);
    }

    setTransactions(prev =>
      prev.map(t => (t.id === txId ? { ...t, status: 'UNDONE', undoneAt: new Date().toLocaleTimeString('en-IN') } : t))
    );
  };

  // Simulates realistic voice streaming
  const handleRunScenario = (spokenText: string) => {
    soundEngine.playFootPedal(true);
    setIsFootPedalPressed(true);
    setVoiceState('LISTENING');
    setCurrentTranscript('');
    setInterimTranscript('');
    setSilenceProgress(0);

    const words = spokenText.split(' ');
    let currentWordIndex = 0;
    let accumulated = '';

    if (typingTimerRef.current) clearInterval(typingTimerRef.current);

    typingTimerRef.current = setInterval(() => {
      if (currentWordIndex < words.length) {
        accumulated += (currentWordIndex === 0 ? '' : ' ') + words[currentWordIndex];
        setInterimTranscript(accumulated);
        currentWordIndex++;
      } else {
        clearInterval(typingTimerRef.current);
        soundEngine.playFootPedal(false);
        setIsFootPedalPressed(false);
        setCurrentTranscript(accumulated);
        setInterimTranscript('');

        let progress = 0;
        const progressInterval = setInterval(() => {
          progress += 10;
          setSilenceProgress(progress);
          if (progress >= 100) {
            clearInterval(progressInterval);
            setSilenceProgress(0);
            handleProcessSpeech(accumulated);
          }
        }, 120);
      }
    }, 110);
  };

  const handleResolveNeedsReviewItem = (item: NeedsReviewItem) => {
    setIsReviewDrawerOpen(false);
    handleProcessSpeech(item.rawTranscript);
    setNeedsReviewItems(prev => prev.filter(i => i.id !== item.id));
  };

  const handleClearNeedsReviewItem = (id: string) => {
    setNeedsReviewItems(prev => prev.filter(i => i.id !== id));
  };

  return (
    // FIX ISSUE 2: Clean full-viewport flexbox (h-screen overflow-hidden)
    <div className="h-screen w-screen overflow-hidden bg-[#09090B] text-zinc-100 flex flex-col font-sans select-none relative">
      
      {/* 1. Fixed Top KPI Bar */}
      <AmbientHUDHeader
        todayCash={todayCash}
        totalUdhaar={totalUdhaar}
        lowStockCount={lowStockCount}
        isFootPedalPressed={isFootPedalPressed}
        needsReviewCount={needsReviewItems.length}
        onOpenNeedsReview={() => setIsReviewDrawerOpen(true)}
        isMuted={isMuted}
        onToggleMute={() => {
          const next = !isMuted;
          setIsMuted(next);
          soundEngine.setMuted(next);
        }}
        voiceStatus={voiceState}
      />

      {/* 2. Middle 3 Independently Scrollable Columns with Zero Collision */}
      <main className="flex-1 min-h-0 w-full max-w-[1720px] mx-auto px-6 py-3 flex flex-col overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 h-full min-h-0 overflow-hidden">
          
          {/* Column 1: Live Ledger & Swaps */}
          <LiveLedgerColumn
            transactions={transactions}
            onUndo={handleUndo}
            canUndoId={canUndoId}
            undoCountdown={undoCountdown}
          />

          {/* Column 2: Parties & Udhaar Khata */}
          <PartiesColumn
            parties={parties}
            highlightedPartyId={highlightedPartyId}
            onSelectParty={p => {
              handleRunScenario(`${p.name} ko 2 Dayco belt de do, jama zero baki udhaar.`);
            }}
          />

          {/* Column 3: Inventory & Low Stock Alerts (Auto-Sorted with <5 Pinned) */}
          <InventoryColumn
            stock={stock}
            highlightedSku={highlightedSku}
            onSelectSku={sku => {
              const item = stock.find(s => s.sku === sku);
              if (item) {
                handleRunScenario(`Ramesh Motors took 1 ${item.name}, paid cash.`);
              }
            }}
          />

        </div>
      </main>

      {/* 3. Anchored Bottom Voice Dock (With Centerpiece 68px Audio-Reactive Orb + Floating Command Pill) */}
      <AudioOrb
        voiceState={voiceState}
        isFootPedalPressed={isFootPedalPressed}
        onPedalDown={handlePedalDown}
        onPedalUp={handlePedalUp}
        currentTranscript={currentTranscript}
        interimTranscript={interimTranscript}
        onTriggerSpecDemo={() => {
          handleRunScenario(
            'Arre, Suresh returned the 14-inch JAI patta, swap with 16-inch, add 2 Bosch oil filters—nahi wait, 3—he paid 500 cash, put the rest on udhaar.'
          );
        }}
        onTriggerShriHariDemo={() => {
          handleRunScenario(
            'Shri Hari Ne ₹40 ki dibbi Lekar Gaya Udhar per'
          );
        }}
        silenceProgress={silenceProgress}
      />

      {/* 5-Second Identity / Item Disambiguation Modal */}
      <DisambiguationModal
        ambiguity={pendingAmbiguity}
        onSelectOption={handleDisambiguate}
        onCancel={() => {
          if (ambiguityTimerRef.current) clearInterval(ambiguityTimerRef.current);
          handleAmbiguityTimeout(pendingAmbiguity?.contextData);
        }}
        secondsRemaining={ambiguityCountdown}
      />

      {/* Non-Blocking Full-Screen Amber Edge Glow & Credit Pushback Banner */}
      {pendingCreditApproval && (
        <CreditWarningBanner
          partyName={pendingCreditApproval.party.name}
          overdueAmount={pendingCreditApproval.party.overdue}
          creditAmount={pendingCreditApproval.math.netUdhaar}
          secondsRemaining={creditCountdown}
          onApprove={handleApproveCredit}
          onReject={handleRejectCredit}
        />
      )}

      {/* Amber Needs Review Drawer (Zero-Interruption Fallback) */}
      <NeedsReviewDrawer
        isOpen={isReviewDrawerOpen}
        onClose={() => setIsReviewDrawerOpen(false)}
        items={needsReviewItems}
        onResolveItem={handleResolveNeedsReviewItem}
        onClearItem={handleClearNeedsReviewItem}
      />

    </div>
  );
};
export default App;
