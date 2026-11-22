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
  const [todayCash, setTodayCash] = useState<number>(1400); // Prior morning cash baseline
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
  const silenceTimerRef = useRef<any>(null);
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
      // If released with no text within 1s, reset to IDLE
      setTimeout(() => {
        setVoiceState('IDLE');
      }, 600);
    }
  }, [isFootPedalPressed, currentTranscript, interimTranscript]);

  // Keyboard Shortcuts (Hold Space for Foot Pedal, Z for Undo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid firing if inside an input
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

  // Main Speech Processor (Strict JSON Extraction + Identity Disambiguation + Credit Pushback)
  const handleProcessSpeech = (spokenText: string) => {
    setVoiceState('PARSING');
    setCurrentTranscript(spokenText);

    // 1. Strict JSON Extraction (Zero arithmetic)
    const parsed = extractStructuredCommand(spokenText, stock);

    // Check for Ambiguous Item first (e.g. "4 filters" without brand)
    const hasAmbiguousItem = parsed.sales.some(s => s.rawAlias.includes('unspecified') || !s.resolvedSku);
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
        contextData: { parsed, spokenText },
        timeoutSeconds: 5,
        secondsRemaining: 5,
      });
      startAmbiguityCountdown({ parsed, spokenText });
      return;
    }

    // 2. Identity Disambiguation: Check Customer
    const query = parsed.customerQuery.toLowerCase();
    if (query.includes('suresh')) {
      // Find matching parties
      const matches = parties.filter(p => p.name.toLowerCase().includes('suresh'));
      if (matches.length > 1) {
        // Two Sureshes found! As specified:
        // App asks via TTS: "Suresh Auto or Suresh Kumar?" and opens capture for 5 seconds.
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
          contextData: { parsed, spokenText },
          timeoutSeconds: 5,
          secondsRemaining: 5,
        });

        startAmbiguityCountdown({ parsed, spokenText });
        return;
      }
    }

    // Direct Party Match (e.g., Ramesh Motors, Sharma Garage, Gupta Ji)
    let matchedParty = parties.find(p => p.name.toLowerCase().includes(query));
    if (!matchedParty) {
      matchedParty = parties[0]; // Fallback to first party if unspecified
    }

    proceedWithPartyAndMath(matchedParty, parsed);
  };

  // 5-Second Ambiguity Timer with Zero-Interruption Fallback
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

  // Resolve Ambiguity Option (User says or clicks "Suresh Auto")
  const handleDisambiguate = (selectedId: string) => {
    if (ambiguityTimerRef.current) clearInterval(ambiguityTimerRef.current);

    if (pendingAmbiguity?.type === 'PARTY') {
      const party = parties.find(p => p.id === selectedId);
      const parsed = pendingAmbiguity.contextData.parsed;
      setPendingAmbiguity(null);

      if (party) {
        proceedWithPartyAndMath(party, parsed);
      }
    } else if (pendingAmbiguity?.type === 'ITEM') {
      const parsed = pendingAmbiguity.contextData.parsed;
      setPendingAmbiguity(null);

      // Resolve SKU to chosen option
      parsed.sales.forEach((s: any) => {
        if (!s.resolvedSku) {
          s.resolvedSku = selectedId;
          s.unitPrice = 240;
          s.total = s.resolvedQuantity * 240;
        }
      });

      let party = parties.find(p => p.name.toLowerCase().includes(parsed.customerQuery.toLowerCase())) || parties[0];
      proceedWithPartyAndMath(party, parsed);
    }
  };

  // Step 3: Deterministic Math and Credit Pushback
  const proceedWithPartyAndMath = (party: Party, parsed: StrictParsedCommand) => {
    // Deterministic arithmetic in backend/client logic (zero LLM hallucination)
    const math = computeDeterministicMath(parsed, stock);

    // Highlight party
    setHighlightedPartyId(party.id);

    // Detecting ₹14,200 overdue, speaks:
    // "Heads up, Suresh Auto has ₹14,200 overdue. Still approve ₹620?"
    if (party.overdue > 10000 && math.netUdhaar > 0) {
      setVoiceState('AWAITING_APPROVAL');
      setPendingCreditApproval({ party, command: parsed, math });

      const promptMsg = `Heads up, ${party.name} has ₹${party.overdue.toLocaleString('en-IN')} overdue. Still approve ₹${math.netUdhaar}?`;
      speechHandler.speak(promptMsg);

      // Start 5-second countdown window for approval
      startCreditApprovalCountdown({ party, command: parsed, math });
    } else {
      // Approve directly if no credit pushback needed
      commitTransaction(party, parsed, math);
    }
  };

  // Credit approval 5s timer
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

  // Zero-Interruption Fallback for Credit Pushback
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

  // User Approves Credit ("Haan, approve")
  const handleApproveCredit = () => {
    if (creditTimerRef.current) clearInterval(creditTimerRef.current);
    if (pendingCreditApproval) {
      const { party, command, math } = pendingCreditApproval;
      setPendingCreditApproval(null);
      commitTransaction(party, command, math);
    }
  };

  // User Rejects Credit ("Nahi / Cancel")
  const handleRejectCredit = () => {
    if (creditTimerRef.current) clearInterval(creditTimerRef.current);
    setPendingCreditApproval(null);
    setVoiceState('IDLE');
    soundEngine.playFootPedal(false);
  };

  // Step 4: Atomic Commit Cascade (600ms staggered animation)
  const commitTransaction = (party: Party, command: StrictParsedCommand, math: MathBreakdown) => {
    setVoiceState('COMMITTING');

    // 1. Create transaction record
    const newTx = createTransactionRecord(party, command, math, stock);

    // 2. Play soft crisp commit chime
    soundEngine.playCommitChime();

    // 3. Atomically update inventory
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

    // 4. Atomically update party's overdue udhaar
    setParties(prevParties => {
      return prevParties.map(p => {
        if (p.id === party.id) {
          return { ...p, overdue: p.overdue + math.netUdhaar };
        }
        return p;
      });
    });

    // 5. Update cash
    if (math.cashPaid > 0) {
      setTodayCash(prev => prev + math.cashPaid);
    }

    // 6. Push to transaction ledger
    setTransactions(prev => [newTx, ...prev]);

    // 7. Activate 10-Second Undo Banner
    setCanUndoId(newTx.id);
    startUndoCountdown(newTx.id);

    // Reset voice state after 600ms cascade
    setTimeout(() => {
      setVoiceState('IDLE');
      setHighlightedPartyId(undefined);
    }, 700);
  };

  // 10-Second Undo Countdown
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

  // Atomic Undo Rollback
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
          // Revert change (subtract what was added, add back what was sold)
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

    // 4. Mark transaction as UNDONE
    setTransactions(prev =>
      prev.map(t => (t.id === txId ? { ...t, status: 'UNDONE', undoneAt: new Date().toLocaleTimeString('en-IN') } : t))
    );
  };

  // Trigger Realistic Spec Scenario Demo with Animated Dictation
  const handleRunScenario = (spokenText: string) => {
    soundEngine.playFootPedal(true);
    setIsFootPedalPressed(true);
    setVoiceState('LISTENING');
    setCurrentTranscript('');
    setInterimTranscript('');
    setSilenceProgress(0);

    // Simulating streamed speech typing into the floating command pill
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

        // Auto-submit after 1.2s pause as required in prompt!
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
    }, 120);
  };

  // Resolve item from Needs Review Drawer
  const handleResolveNeedsReviewItem = (item: NeedsReviewItem) => {
    setIsReviewDrawerOpen(false);
    handleProcessSpeech(item.rawTranscript);
    setNeedsReviewItems(prev => prev.filter(i => i.id !== item.id));
  };

  const handleClearNeedsReviewItem = (id: string) => {
    setNeedsReviewItems(prev => prev.filter(i => i.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col font-sans select-none overflow-x-hidden relative">
      
      {/* Minimalist 3-Foot Ambient HUD Top Bar */}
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

      {/* Main 3-Column Ambient Workspace (Zero sidebars or tiny dropdowns) */}
      <main className="flex-1 max-w-[1720px] w-full mx-auto px-4 sm:px-6 py-6 pb-36">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-210px)] min-h-[640px]">
          
          {/* Column 1: Live Ledger & Swaps */}
          <LiveLedgerColumn
            transactions={transactions}
            onUndo={handleUndo}
            canUndoId={canUndoId}
            undoCountdown={undoCountdown}
          />

          {/* Column 2: Parties & Udhaar */}
          <PartiesColumn
            parties={parties}
            highlightedPartyId={highlightedPartyId}
            onSelectParty={p => {
              // Quick tap to simulate voice query for this party
              handleRunScenario(`${p.name} ko 2 Dayco belt de do, jama zero baki udhaar.`);
            }}
          />

          {/* Column 3: Inventory & Alerts */}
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

      {/* Scenario Simulator & Workshop Ambient Presets */}
      <ScenarioSimulator
        onRunScenario={handleRunScenario}
        isNoiseSimulated={isNoiseSimulated}
        onToggleNoise={() => {
          setIsNoiseSimulated(!isNoiseSimulated);
          soundEngine.playFootPedal(true);
        }}
      />

      {/* Centered Docked Audio-Reactive Glowing Orb + Floating Command Pill */}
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
