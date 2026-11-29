import React, { useState, useEffect } from 'react';
import { speechHandler } from '../utils/speech';

interface AudioFrequencyVisualizerProps {
  realMicActive: boolean;
  onApplyTranscript?: (text: string) => void;
}

export const AudioFrequencyVisualizer: React.FC<AudioFrequencyVisualizerProps> = ({
  realMicActive,
  onApplyTranscript,
}) => {
  const [bands, setBands] = useState<number[]>(new Array(16).fill(0));
  const [volumePercent, setVolumePercent] = useState<number>(0);
  const [deviceLabel, setDeviceLabel] = useState<string>('Microphone (Realtek Audio)');
  const [isTestOpen, setIsTestOpen] = useState<boolean>(true); // Open by default for easy debugging

  // Device list state
  const [availableDevices, setAvailableDevices] = useState<{ id: string; label: string }[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('default');

  // Self-test states
  const [testStage, setTestStage] = useState<'idle' | 'recording' | 'processing' | 'done'>('idle');
  const [countdown, setCountdown] = useState<number>(3);
  const [testResult, setTestResult] = useState<{
    audioUrl?: string;
    whisperText?: string;
    avgVolumePercent?: number;
    error?: string;
  } | null>(null);

  // Enumerate audio input devices
  useEffect(() => {
    const loadDevices = async () => {
      try {
        if (navigator.mediaDevices?.enumerateDevices) {
          const list = await navigator.mediaDevices.enumerateDevices();
          const inputs = list
            .filter((d) => d.kind === 'audioinput')
            .map((d, idx) => ({
              id: d.deviceId,
              label: d.label || `Microphone Input ${idx + 1}`,
            }));
          setAvailableDevices(inputs);
        }
      } catch (_) {}
    };
    loadDevices();
  }, [realMicActive]);

  // Animation frame loop for 16-band live frequency spectrum
  useEffect(() => {
    let animId: number;
    const updateSpectrum = () => {
      if (realMicActive) {
        const rawBands = speechHandler.getFrequencyBands(16);
        setBands(rawBands);
        const micLvl = speechHandler.getMicLevel();
        setVolumePercent(Math.min(100, Math.round(micLvl * 65)));

        const dev = speechHandler.getActiveDeviceInfo();
        if (dev && dev.label) {
          setDeviceLabel(dev.label);
        }
      } else {
        setBands(new Array(16).fill(0));
        setVolumePercent(0);
      }
      animId = requestAnimationFrame(updateSpectrum);
    };

    animId = requestAnimationFrame(updateSpectrum);
    return () => cancelAnimationFrame(animId);
  }, [realMicActive]);

  // Handle switching audio device
  const handleDeviceChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const devId = e.target.value;
    setSelectedDeviceId(devId);
    await speechHandler.setAudioDevice(devId);
  };

  // Handle 3-second self-test recording
  const handleStartSelfTest = async () => {
    setTestStage('recording');
    setCountdown(3);
    setTestResult(null);

    let secLeft = 3;
    const timer = setInterval(() => {
      secLeft--;
      setCountdown(secLeft);
      if (secLeft <= 0) clearInterval(timer);
    }, 1000);

    try {
      const result = await speechHandler.recordSelfTest(3);
      setTestStage('done');
      setTestResult(result);
    } catch (err: any) {
      setTestStage('done');
      setTestResult({
        error: err.message || 'Microphone capture failed. Check browser permissions.',
      });
    }
  };

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '580px',
        margin: '10px auto 0',
        padding: '12px 14px',
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(56, 189, 248, 0.3)',
        borderRadius: '12px',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.45)',
      }}
    >
      {/* Top Header: Device info & live sound badge */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '8px',
          fontSize: '11.5px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: volumePercent > 8 ? '#10B981' : '#F59E0B',
              boxShadow: volumePercent > 8 ? '0 0 8px #10B981' : 'none',
              animation: volumePercent > 8 ? 'pulse 1s infinite' : 'none',
            }}
          ></span>
          <span style={{ color: '#F8FAFC', fontWeight: 600 }}>
            {volumePercent > 8 ? `🎙️ Sound Detected: ${volumePercent}%` : '💤 Silence / Room Quiet (0%)'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsTestOpen((prev) => !prev)}
          className="glass-chip"
          style={{
            fontSize: '11px',
            padding: '2px 8px',
            borderRadius: '6px',
            borderColor: isTestOpen ? '#38BDF8' : 'rgba(255,255,255,0.2)',
            color: isTestOpen ? '#38BDF8' : '#CBD5E1',
          }}
        >
          {isTestOpen ? 'Hide Mic Test ▲' : '🧪 Test Mic & Hear Playback ▼'}
        </button>
      </div>

      {/* Audio Input Device Selector Dropdown */}
      {availableDevices.length > 0 && (
        <div style={{ marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <label style={{ fontSize: '11px', color: '#94A3B8', whiteSpace: 'nowrap' }}>
            Input Mic:
          </label>
          <select
            value={selectedDeviceId}
            onChange={handleDeviceChange}
            style={{
              flex: 1,
              background: 'rgba(0, 0, 0, 0.6)',
              color: '#38BDF8',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: '6px',
              padding: '3px 8px',
              fontSize: '11px',
              outline: 'none',
            }}
          >
            {availableDevices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 16-Band Live Frequency Equalizer Spectrum */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          height: '38px',
          gap: '3px',
          padding: '4px 6px',
          background: 'rgba(0, 0, 0, 0.55)',
          borderRadius: '8px',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        {bands.map((val, idx) => {
          const heightPx = Math.max(3, Math.round(val * 32));
          let barColor = '#10B981'; // Green for soft
          if (val > 0.65) barColor = '#EF4444'; // Red peak
          else if (val > 0.35) barColor = '#F59E0B'; // Amber
          else if (val > 0.15) barColor = '#38BDF8'; // Cyan

          return (
            <div
              key={idx}
              style={{
                flex: 1,
                height: `${heightPx}px`,
                background: barColor,
                borderRadius: '2px',
                transition: 'height 0.06s ease-out, background 0.15s ease',
                boxShadow: val > 0.25 ? `0 0 6px ${barColor}` : 'none',
              }}
              title={`Band ${idx + 1}: ${Math.round(val * 100)}%`}
            />
          );
        })}
      </div>

      {/* Self-Test Diagnostic Card (Expanded when user clicks 'Test Mic') */}
      {isTestOpen && (
        <div
          style={{
            marginTop: '12px',
            padding: '12px',
            background: 'rgba(2, 6, 23, 0.95)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: '10px',
            fontSize: '12px',
            animation: 'fadeIn 0.2s ease-out',
          }}
        >
          <div style={{ fontWeight: 600, color: '#38BDF8', marginBottom: '6px' }}>
            Hardware Microphone & Groq Whisper Diagnostic
          </div>
          <div style={{ color: '#94A3B8', fontSize: '11px', marginBottom: '10px' }}>
            Click below to record 3 seconds of raw audio from your microphone. You can immediately play back your voice to confirm your mic hardware is working, and test Groq Whisper STT.
          </div>

          {testStage === 'idle' && (
            <button
              type="button"
              onClick={handleStartSelfTest}
              className="glass-chip primary-amber"
              style={{
                padding: '6px 14px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🔴 Start 3-Second Mic Test
            </button>
          )}

          {testStage === 'recording' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#F43F5E' }}>
              <span
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: '#F43F5E',
                  animation: 'pulse 0.8s infinite',
                }}
              ></span>
              <span style={{ fontWeight: 600 }}>
                Recording... Speak out loud into your microphone! ({countdown}s)
              </span>
            </div>
          )}

          {testStage === 'done' && testResult && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {/* Audio Playback Player */}
              {testResult.audioUrl && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: '#F8FAFC', fontWeight: 500 }}>▶ Listen to your mic:</span>
                  <audio
                    src={testResult.audioUrl}
                    controls
                    style={{ height: '32px', flex: 1, maxWidth: '300px' }}
                  />
                </div>
              )}

              {/* Volume Status */}
              <div style={{ fontSize: '11.5px', color: '#CBD5E1' }}>
                Recorded Signal Energy:{' '}
                <strong
                  style={{
                    color: (testResult.avgVolumePercent || 0) > 8 ? '#10B981' : '#EF4444',
                  }}
                >
                  {testResult.avgVolumePercent}%
                </strong>
                {(testResult.avgVolumePercent || 0) <= 8 && (
                  <div
                    style={{
                      marginTop: '6px',
                      padding: '8px 10px',
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid rgba(239, 68, 68, 0.4)',
                      borderRadius: '6px',
                      color: '#FCA5A5',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#EF4444' }}>
                      ⚠️ Microphone is Muted or Disconnected in Windows!
                    </div>
                    <ul style={{ margin: '4px 0 0 16px', lineHeight: 1.5 }}>
                      <li>
                        <strong>Check your keyboard:</strong> Press <code>Fn + F4</code> or <code>F8</code> (look for an amber LED on your microphone key).
                      </li>
                      <li>
                        <strong>Check Windows Volume:</strong> Press <code>Win + R</code>, type <code>mmsys.cpl</code>, go to <em>Recording ➔ Microphone ➔ Properties ➔ Levels</em>, and unmute/drag slider to 100%!
                      </li>
                      <li>
                        <strong>Switch Input Mic:</strong> In the "Input Mic" dropdown above, switch to <em>Microphone (Realtek High Definition Audio)</em> instead of Stereo Mix.
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              {/* Whisper Transcription Result */}
              {testResult.whisperText ? (
                <div
                  style={{
                    padding: '8px 10px',
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    borderRadius: '6px',
                    color: '#10B981',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 600 }}>
                    ✓ Groq Whisper Recognized:
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>
                    “{testResult.whisperText}”
                  </div>
                  {onApplyTranscript && (
                    <button
                      type="button"
                      onClick={() => onApplyTranscript(testResult.whisperText!)}
                      className="glass-chip"
                      style={{
                        marginTop: '6px',
                        fontSize: '11px',
                        padding: '3px 8px',
                        color: '#10B981',
                        borderColor: '#10B981',
                      }}
                    >
                      Use this command →
                    </button>
                  )}
                </div>
              ) : testResult.error && (testResult.avgVolumePercent || 0) > 8 ? (
                <div style={{ color: '#EF4444', fontSize: '11.5px' }}>
                  ✗ Whisper Error: {testResult.error}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleStartSelfTest}
                className="glass-chip"
                style={{
                  alignSelf: 'flex-start',
                  marginTop: '4px',
                  fontSize: '11px',
                  padding: '4px 10px',
                }}
              >
                🔄 Test Again
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
