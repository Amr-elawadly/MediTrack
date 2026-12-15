/**
 * Pure-JS Medicine Box OCR Parser
 * Extracts the most likely Medicine Name, alternative candidate chips, and Dosage
 * from Google ML Kit raw text recognition output without cloud/network dependencies.
 */

const UNIT_MAP = {
  mg: 'mg',
  mcg: 'mcg',
  ug: 'mcg',
  'µg': 'mcg',
  g: 'g',
  iu: 'iu',
  ml: 'ml',
  drop: 'drops',
  drops: 'drops',
};

const STRENGTH_UNITS = new Set(['mg', 'mcg', 'g', 'iu']);

const DOSAGE_REGEX = /\b(\d+(?:[.,]\d+)?)\s*(mg|mcg|ug|µg|g|iu|ml|drops?)\b/gi;

const NOISE_PATTERNS = [
  /\b(exp|expiry|lot|batch|mfg|mfd|b\.?no|reg\.?\s*no)\b/i,
  /\b(www\.|http|\.com|\.net|\.org)\b/i,
  /\b(keep out of reach|store below|room temperature|for oral use|external use|prescription only|rx only|manufactured by|made in|pack of|each tablet|each capsule|each ml)\b/i,
  /^(?:film[- ]?coated|coated tablets?|hard capsules?|softgels?|tablets?|capsules?|sachets?|ampoules?|syrup|drops|suspension|cream|ointment)$/i,
];

const KEEP_UPPER_TOKENS = new Set([
  'XR',
  'SR',
  'CR',
  'ER',
  'LA',
  'DS',
  'XL',
  'IV',
  'IM',
  'HCL',
  'USP',
  'BP',
  'OTC',
]);

function normalizeAmount(raw) {
  const dotted = String(raw).replace(',', '.');
  const num = Number(dotted);
  if (!Number.isFinite(num) || num <= 0) return null;
  return dotted.includes('.') ? String(parseFloat(dotted)) : String(Math.floor(num));
}

function smartCaseCandidate(text) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      // Keep short alphanumeric vitamin/grade tokens like D3, B12, K2, C uppercase
      if (/^[A-Z]\d{1,2}$/.test(word) || /^[A-Z]$/.test(word)) {
        return word;
      }
      if (KEEP_UPPER_TOKENS.has(word.toUpperCase()) && word === word.toUpperCase()) {
        return word;
      }
      if (/^[A-Z]{3,}$/.test(word)) {
        return word[0] + word.slice(1).toLowerCase();
      }
      return word;
    })
    .join(' ');
}

function extractDosageFromLines(lines) {
  const candidates = [];

  for (const line of lines) {
    const rawText = String(line?.text || '');
    for (const match of rawText.matchAll(DOSAGE_REGEX)) {
      const amount = normalizeAmount(match[1]);
      const unitKey = UNIT_MAP[String(match[2]).toLowerCase()];
      if (!amount || !unitKey) continue;

      const isStrength = STRENGTH_UNITS.has(unitKey);
      const score = (isStrength ? 1000 : 100) + (line?.height || 0);
      candidates.push({ amount, unit: unitKey, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return {
    amount: candidates[0].amount,
    unit: candidates[0].unit,
  };
}

function cleanCandidateLine(rawText) {
  let cleaned = String(rawText || '')
    .replace(/[®™©*•|]/g, ' ')
    .replace(DOSAGE_REGEX, ' ');

  // Remove trailing/standalone packaging count notes like "24 Film-Coated Tablets"
  cleaned = cleaned
    .replace(/\b\d+\s+(?:film[- ]?coated\s+)?(?:tablets?|capsules?|sachets?|ampoules?|caplets?|pills?)\b/gi, ' ')
    .replace(/\b(?:film[- ]?coated\s+)?(?:tablets?|capsules?|sachets?|ampoules?|caplets?)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
    .trim();

  return cleaned;
}

function isNoiseLine(rawText, cleanedText) {
  if (!cleanedText || cleanedText.length < 2 || cleanedText.length > 36) {
    return true;
  }
  const letters = cleanedText.match(/[A-Za-z]/g);
  if (!letters || letters.length < 2) {
    return true;
  }
  for (const pattern of NOISE_PATTERNS) {
    if (pattern.test(rawText) || pattern.test(cleanedText)) {
      return true;
    }
  }
  return false;
}

/**
 * Parses ML Kit OCR payload (`{ fullText, lines }`) into suggested medicine name,
 * ranked alternative candidate chips, and optional extracted dosage.
 */
export function parseMedicineOcrResult(ocrPayload) {
  if (!ocrPayload || typeof ocrPayload !== 'object') {
    return { suggestedName: null, candidateNames: [], detectedDosage: null };
  }

  let rawLines = Array.isArray(ocrPayload.lines) ? ocrPayload.lines : [];
  if (rawLines.length === 0 && typeof ocrPayload.fullText === 'string' && ocrPayload.fullText.trim()) {
    rawLines = ocrPayload.fullText
      .split(/\r?\n/)
      .map((lineText, idx) => ({ text: lineText, height: 24, top: idx * 30 }));
  }

  if (rawLines.length === 0) {
    return { suggestedName: null, candidateNames: [], detectedDosage: null };
  }

  const detectedDosage = extractDosageFromLines(rawLines);
  const scored = [];

  for (const line of rawLines) {
    const rawText = String(line?.text || '').trim();
    if (!rawText) continue;

    const cleaned = cleanCandidateLine(rawText);
    if (isNoiseLine(rawText, cleaned)) continue;

    const formatted = smartCaseCandidate(cleaned);
    const wordCount = formatted.split(/\s+/).length;

    let score = (Number(line?.height) || 20) * 2;
    if (wordCount >= 1 && wordCount <= 3) {
      score += 25;
    } else if (wordCount > 4) {
      score -= 30;
    }
    score -= Math.min(20, Math.floor((Number(line?.top) || 0) / 100));

    scored.push({ name: formatted, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const seen = new Set();
  const candidateNames = [];
  for (const item of scored) {
    const key = item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    candidateNames.push(item.name);
    if (candidateNames.length >= 6) break;
  }

  return {
    suggestedName: candidateNames[0] || null,
    candidateNames,
    detectedDosage,
  };
}
