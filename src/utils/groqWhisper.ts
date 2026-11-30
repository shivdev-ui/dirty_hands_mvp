// Groq Whisper Large v3 Turbo Voice Transcription Engine
// Ultra-fast (~150ms) speech-to-text with Hindi, Hinglish & English domain accuracy

export async function transcribeAudioWithGroqWhisper(
  audioBlob: Blob,
  apiKey: string,
  preferredLang: 'en-IN' | 'hi-IN' = 'en-IN'
): Promise<string> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('Groq API Key is missing. Please add your key in .env or Settings.');
  }

  // Audio size check: minimum 600 bytes
  if (audioBlob.size < 600) {
    return '';
  }

  const formData = new FormData();

  // Detect file extension from MIME type
  let ext = 'webm';
  if (audioBlob.type.includes('ogg')) ext = 'ogg';
  else if (audioBlob.type.includes('mp4') || audioBlob.type.includes('m4a')) ext = 'mp4';
  else if (audioBlob.type.includes('wav')) ext = 'wav';

  formData.append('file', audioBlob, `counter_audio.${ext}`);
  formData.append('model', 'whisper-large-v3-turbo');
  formData.append('response_format', 'json');
  formData.append('temperature', '0.0');

  // Explicitly set language to prevent Whisper from auto-detecting Icelandic/Nordic languages on short Hindi audio!
  if (preferredLang === 'hi-IN') {
    formData.append('language', 'hi');
  } else {
    formData.append('language', 'en');
  }

  // Domain-specific prompt primes Whisper to recognize Indian counter vocabulary,
  // party names, Hindi number words, auto parts, and financial terms accurately.
  formData.append(
    'prompt',
    'Auto parts counter transactions in Hinglish and Hindi: Ramu, Chintu, Suresh, Manoj, Ramesh, Balaji, Kisan, Shri Hari, Bosch oil filter, Dayco belt, JAI patta 14-inch 16-inch, Castrol engine oil, cash, jama, diya, udhaar, baki, khata, rupaye, ek, do, teen, chaar, paanch.'
  );

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000); // 12s safety timeout

  try {
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Groq Whisper HTTP ${res.status}: ${errorText}`);
    }

    const data = await res.json();
    const raw = (data.text || '').trim();
    // Clean punctuation-only artifacts like "." or "..." from quiet noise
    const clean = raw.replace(/^[\s.,?!;:'"“”]+|[\s.,?!;:'"“”]+$/g, '').trim();
    return clean;
  } catch (err: any) {
    clearTimeout(timeoutId);
    throw err;
  }
}
