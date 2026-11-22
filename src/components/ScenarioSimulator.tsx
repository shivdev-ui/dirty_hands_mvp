import React, { useState } from 'react';
import { DEMO_SCENARIOS, TRADE_SLANG_DICTIONARY } from '../data/seedData';
import { Sparkles, Play, Volume2, BookOpen, ChevronDown, ChevronUp, Radio } from 'lucide-react';

interface Props {
  onRunScenario: (spokenText: string) => void;
  isNoiseSimulated: boolean;
  onToggleNoise: () => void;
}

export const ScenarioSimulator: React.FC<Props> = ({
  onRunScenario,
  isNoiseSimulated,
  onToggleNoise,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showSlang, setShowSlang] = useState(false);

  return (
    <div className="w-full bg-[#101014] border-t border-white/[0.08] px-6 py-3 select-none">
      <div className="max-w-[1720px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
        
        {/* Left: Quick Scenario Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            Counter Scenarios:
          </span>

          {DEMO_SCENARIOS.slice(0, 4).map(scenario => (
            <button
              key={scenario.id}
              onClick={() => onRunScenario(scenario.spokenText)}
              className="px-3 py-1.5 rounded-lg bg-[#18181D] hover:bg-cyan-950/40 border border-white/10 hover:border-cyan-500/40 text-xs text-zinc-300 hover:text-cyan-200 transition-all flex items-center gap-1.5 group"
              title={scenario.description}
            >
              <Play className="w-3 h-3 text-cyan-400 group-hover:scale-110 transition-transform" />
              <span className="font-medium">{scenario.title}</span>
            </button>
          ))}
        </div>

        {/* Right: Workshop Noise Toggle & Trade Slang Dictionary */}
        <div className="flex items-center gap-3">
          
          {/* Simulated Workshop Noise Resilience Indicator */}
          <button
            onClick={onToggleNoise}
            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-all flex items-center gap-1.5 ${
              isNoiseSimulated
                ? 'bg-amber-950/60 border-amber-500/60 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
                : 'bg-[#18181D] border-white/10 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Simulate Tier-2 workshop ambient noise (air wrenches, diesel engines, traffic horns)"
          >
            <Radio className={`w-3.5 h-3.5 ${isNoiseSimulated ? 'text-amber-400 animate-pulse' : 'text-zinc-500'}`} />
            <span>{isNoiseSimulated ? 'NOISE SHIELD: ON (85dB)' : 'WORKSHOP NOISE: OFF'}</span>
          </button>

          {/* Trade Slang Dictionary Modal Toggle */}
          <button
            onClick={() => setShowSlang(!showSlang)}
            className="px-3 py-1.5 rounded-lg bg-[#18181D] hover:bg-zinc-800 border border-white/10 text-xs font-mono text-zinc-300 flex items-center gap-1.5 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
            <span>Trade Slang</span>
            {showSlang ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

        </div>

      </div>

      {/* Expandable Trade Slang Quick Reference */}
      {showSlang && (
        <div className="max-w-[1720px] mx-auto mt-3 p-4 rounded-xl bg-[#141417] border border-white/10 animate-in fade-in duration-200">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-bold">
              Shop Alias & Trade Slang Dictionary (Tier-2/3 Automotive)
            </h4>
            <span className="text-[11px] font-mono text-zinc-500">
              Auto-mapped to exact inventory SKUs and ledger operations
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
            {Object.entries(TRADE_SLANG_DICTIONARY).map(([slang, meaning]) => (
              <div key={slang} className="p-2 rounded bg-black/40 border border-white/5">
                <span className="font-mono text-cyan-300 font-bold block">{slang}</span>
                <span className="text-zinc-400 text-[11px]">{meaning}</span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
