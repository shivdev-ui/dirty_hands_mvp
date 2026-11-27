import React, { useState } from 'react';
import { getGroqApiKey, setGroqApiKey } from '../utils/nlpParser';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResetFactoryData: () => void;
  onExportData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onResetFactoryData,
  onExportData,
}) => {
  const [apiKey, setApiKey] = useState<string>(getGroqApiKey());
  const [isSaved, setIsSaved] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    setGroqApiKey(apiKey);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeSlideIn">
      <div className="relative w-full max-w-md rounded-2xl bg-[#0D0F14] border border-white/10 p-6 shadow-2xl text-slate-100">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
            <h2 className="text-base font-semibold text-white">Engine &amp; Database Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition p-1"
            aria-label="Close settings"
          >
            ✕
          </button>
        </div>

        <div className="py-4 space-y-5 text-xs">
          {/* Groq API Key Input */}
          <div>
            <label className="block text-slate-300 font-medium mb-1.5">
              Groq API Key (Optional — LLaMA 3.3 70B Engine)
            </label>
            <form onSubmit={handleSaveKey} className="flex gap-2">
              <input
                type="password"
                className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                placeholder="gsk_..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-white text-black font-semibold hover:bg-slate-200 transition"
              >
                {isSaved ? 'Saved!' : 'Save'}
              </button>
            </form>
            <p className="text-[11px] text-slate-500 mt-1.5">
              {apiKey
                ? '✅ LLaMA 3.3 70B active. Local smart Hinglish parser will act as auto-fallback.'
                : '⚡ Smart Local Hinglish Engine active (zero external API dependencies needed).'}
            </p>
          </div>

          {/* Database & Storage Status */}
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Database Engine:</span>
              <span className="font-mono text-emerald-400">IndexedDB (Dexie.js)</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Persistence Mode:</span>
              <span className="text-slate-200">Offline-First Local Counter</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Voice Latency:</span>
              <span className="font-mono text-cyan-400">&lt; 180ms</span>
            </div>
          </div>

          {/* Factory Reset & Export Actions */}
          <div className="pt-2 flex flex-col gap-2.5">
            <button
              onClick={() => {
                onExportData();
              }}
              className="w-full py-2.5 px-3 rounded-lg bg-white/5 border border-white/10 text-slate-200 font-medium hover:bg-white/10 transition flex items-center justify-center gap-2"
            >
              📥 Export Ledger &amp; Inventory Backup (JSON)
            </button>
            <button
              onClick={() => {
                onResetFactoryData();
                onClose();
              }}
              className="w-full py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 font-medium hover:bg-rose-500/20 transition flex items-center justify-center gap-2"
            >
              🔄 Reset to Factory Demo State
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
