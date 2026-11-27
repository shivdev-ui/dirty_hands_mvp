import React from 'react';

export interface JudgeScenario {
  id: string;
  badge: string;
  badgeColor: 'emerald' | 'amber' | 'rose' | 'cyan';
  title: string;
  transcript: string;
  verifies: string;
}

export const JUDGE_SCENARIOS: JudgeScenario[] = [
  {
    id: 'swap-correction',
    badge: 'Core Voice Flow',
    badgeColor: 'cyan',
    title: 'Swap + Mid-Sentence Correction (2 → 3)',
    transcript: 'Arre Suresh returned the 14-inch JAI patta, swap with 16-inch, add 2—nahi wait, 3—Bosch oil filters, he paid 500 cash, put the rest on udhaar.',
    verifies: 'Swap delta (+₹400), self-correction 2→3, ₹14,200 overdue credit pushback, atomic commit & 10s undo.',
  },
  {
    id: 'jit-creation',
    badge: 'JIT Party & SKU',
    badgeColor: 'emerald',
    title: 'Unseen Party & New SKU Creation',
    transcript: 'Shri Hari Ne 40 ki dibbi lekar gaya udhar par.',
    verifies: 'Arbitrary Hinglish extraction, creates new "Shri Hari" khata on the fly, logs ₹40 udhaar safely.',
  },
  {
    id: 'phonetic-cash',
    badge: 'Phonetic Accents',
    badgeColor: 'amber',
    title: 'Indian Accent Aliases & Full Cash Payment',
    transcript: 'Ramesh Motors ko do boss filter aur ek dico belt diya, poora cash jama.',
    verifies: 'Phonetic aliases ("boss"→Bosch, "dico"→Dayco, "jama"→cash), settles 100% in cash with 0 udhaar.',
  },
  {
    id: 'hindi-numbers',
    badge: 'Hindi Numerals',
    badgeColor: 'cyan',
    title: 'Hindi Numbers (Ek, Do, Teen) + Heavy Duty SKU',
    transcript: 'Balaji Transport ek 16 inch Jay Patta aur do Bosch heavy filter le gaya udhaar par.',
    verifies: 'Hindi numbers ("ek"=1, "do"=2), resolves Bosch Heavy Duty SKU (₹420), adds ₹3,040 to fleet khata.',
  },
  {
    id: 'zero-rupee-guard',
    badge: 'Zero-Rupee Guardrail',
    badgeColor: 'rose',
    title: 'Garbled / Inaudible Command (Safety Check)',
    transcript: 'Arre bhai kal subah baat karte hain kuch samajh nahi aaya.',
    verifies: 'Zero valid amount/SKU extracted → NEVER commits ₹0 to live books; parks in Amber Needs Review queue.',
  },
];

interface ScenarioDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectScenario: (scenario: JudgeScenario) => void;
}

export const ScenarioDrawer: React.FC<ScenarioDrawerProps> = ({
  isOpen,
  onClose,
  onSelectScenario,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeSlideIn">
      <div className="relative w-full max-w-xl rounded-2xl bg-[#0D0F14] border border-white/10 p-6 shadow-2xl text-slate-100 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 flex-shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
              <h2 className="text-base font-semibold text-white">Judge Evaluation Scenarios</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Click any scenario below to test real voice parsing, deterministic math, and risk pushbacks in 1 click.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition p-1"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Scenario List */}
        <div className="py-4 overflow-y-auto space-y-3 flex-1 pr-1">
          {JUDGE_SCENARIOS.map((sc) => (
            <div
              key={sc.id}
              onClick={() => {
                onSelectScenario(sc);
                onClose();
              }}
              className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-cyan-400/50 hover:bg-white/[0.06] transition cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-semibold text-sm text-white group-hover:text-cyan-300 transition">
                  {sc.title}
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-medium ${
                    sc.badgeColor === 'cyan'
                      ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/20'
                      : sc.badgeColor === 'emerald'
                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                      : sc.badgeColor === 'amber'
                      ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                      : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                  }`}
                >
                  {sc.badge}
                </span>
              </div>
              <p className="text-xs text-slate-300 italic mb-2">"{sc.transcript}"</p>
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className="text-cyan-400 font-medium">Verifies:</span>
                <span>{sc.verifies}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
