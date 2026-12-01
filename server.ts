import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import { createServer as createHttpServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type CpuDifficulty = 'aprendiz' | 'concursante' | 'maestro';

interface RackWordMatch {
  word: string;
  length: number;
  detail: string;
  category: 'base' | 'plural' | 'flexion' | 'verbo' | 'derivada';
}

interface CpuLetrasPlay {
  word: string;
  points: number;
  detail: string;
}

const GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
type GeminiModelId = (typeof GEMINI_MODELS)[number];

let activeModelIndex = 0;
let fallbackCooldownUntil = 0;
const FALLBACK_COOLDOWN_MS = 5 * 60 * 1000;

function getPreferredModelOrder(): GeminiModelId[] {
  if (activeModelIndex !== 0 && Date.now() >= fallbackCooldownUntil) {
    activeModelIndex = 0;
  }
  const primary = GEMINI_MODELS[activeModelIndex];
  const rest = GEMINI_MODELS.filter((_, idx) => idx !== activeModelIndex);
  return [primary, ...rest];
}

function isTokenLimitError(err: unknown): boolean {
  if (!err) return false;
  const rec = err as { status?: unknown; code?: unknown; message?: unknown };
  const status =
    typeof rec.status === 'number'
      ? rec.status
      : typeof rec.code === 'number'
        ? rec.code
        : 0;
  const msg =
    err instanceof Error
      ? err.message
      : typeof rec.message === 'string'
        ? rec.message
        : String(err);
  if (status === 429) return true;
  return /token|max_tokens|resource_exhausted|quota|rate.?limit|limit|exceeded|too.?large|context|tpm|tpd|rpm|429/i.test(
    msg,
  );
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateJsonWithModelFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  },
): Promise<{ rawText: string; modelUsed: GeminiModelId }> {
  const modelOrder = getPreferredModelOrder();
  let lastErr: unknown = null;

  for (let i = 0; i < modelOrder.length; i++) {
    const model = modelOrder[i];
    const thinkingLevel =
      model === 'gemini-3.1-flash-lite'
        ? ThinkingLevel.MINIMAL
        : ThinkingLevel.LOW;

    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });

      const finishReason = response.candidates?.[0]?.finishReason;
      const rawText = (response.text ?? '').trim();

      if (finishReason === 'MAX_TOKENS') {
        throw new Error('TOKEN_LIMIT_EXCEEDED: MAX_TOKENS');
      }
      if (!rawText) {
        throw new Error('Gemini devolvió una respuesta vacía.');
      }

      // Validate JSON parses cleanly before committing; truncated JSON triggers token fallback
      JSON.parse(rawText);
      return { rawText, modelUsed: model };
    } catch (err) {
      lastErr = err;
      const hasNext = i + 1 < modelOrder.length;
      if (hasNext && isTokenLimitError(err)) {
        const nextModel = modelOrder[i + 1];
        const nextIdx = GEMINI_MODELS.indexOf(nextModel);
        if (nextIdx >= 0) {
          activeModelIndex = nextIdx;
          fallbackCooldownUntil = Date.now() + FALLBACK_COOLDOWN_MS;
        }
        console.warn(
          `[Gemini] Límite de tokens/cuota en ${model}; cambiando automáticamente a ${nextModel}.`,
        );
        continue;
      }
      throw err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('Error al consultar la API de Gemini.');
}

function normalizeSpanishWord(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[ÁÀÄÂ]/g, 'A')
    .replace(/[ÉÈËÊ]/g, 'E')
    .replace(/[ÍÌÏÎ]/g, 'I')
    .replace(/[ÓÒÖÔ]/g, 'O')
    .replace(/[ÚÙÜÛ]/g, 'U');
}

function canFormFromRack(word: string, rack: string[]): boolean {
  const pool = new Map<string, number>();
  for (const ch of rack) {
    const norm = normalizeSpanishWord(ch);
    pool.set(norm, (pool.get(norm) ?? 0) + 1);
  }
  for (const ch of word) {
    const rem = pool.get(ch) ?? 0;
    if (rem <= 0) return false;
    pool.set(ch, rem - 1);
  }
  return true;
}

function sanitizeRackSuggestions(
  rawList: unknown,
  rack: string[],
): RackWordMatch[] {
  if (!Array.isArray(rawList) || rack.length === 0) return [];
  const seen = new Set<string>();
  const out: RackWordMatch[] = [];

  for (const item of rawList) {
    const rec = item as { word?: unknown; detail?: unknown };
    if (typeof rec?.word !== 'string') continue;
    const norm = normalizeSpanishWord(rec.word).replace(/[^A-ZÑ]/g, '');
    if (
      norm.length < 2 ||
      norm.length > rack.length ||
      seen.has(norm) ||
      !canFormFromRack(norm, rack)
    ) {
      continue;
    }
    seen.add(norm);
    out.push({
      word: norm,
      length: norm.length,
      detail:
        typeof rec.detail === 'string' && rec.detail.trim()
          ? rec.detail.trim()
          : 'palabra española verificada',
      category: 'base',
    });
  }

  return out.sort(
    (a, b) => b.length - a.length || a.word.localeCompare(b.word, 'es'),
  );
}

function pickCpuFromSuggestions(
  matches: RackWordMatch[],
  difficulty?: CpuDifficulty,
): CpuLetrasPlay | undefined {
  if (!difficulty) return undefined;
  if (matches.length === 0) {
    return { word: '-', points: 0, detail: 'Sin palabra válida' };
  }
  if (difficulty === 'maestro') {
    const best = matches[0];
    return { word: best.word, points: best.length, detail: best.detail };
  }
  if (difficulty === 'concursante') {
    const targetLen = Math.max(
      4,
      matches[0].length - (Math.random() < 0.6 ? 1 : 2),
    );
    const pool = matches.filter(
      (m) => m.length >= targetLen - 1 && m.length <= targetLen + 1,
    );
    const pick =
      pool.length > 0
        ? pool[Math.floor(Math.random() * pool.length)]
        : matches[Math.min(matches.length - 1, 2)];
    return { word: pick.word, points: pick.length, detail: pick.detail };
  }
  const mid = matches.filter((m) => m.length >= 3 && m.length <= 6);
  const pick =
    mid.length > 0
      ? mid[Math.floor(Math.random() * mid.length)]
      : matches[matches.length - 1];
  return { word: pick.word, points: pick.length, detail: pick.detail };
}

interface VerifyGeminiResult {
  valid: boolean;
  reason: string;
  bestWords?: RackWordMatch[];
  cpuPlay?: CpuLetrasPlay;
  modelUsed?: GeminiModelId;
}

async function verifyWordWithGemini(
  ai: GoogleGenAI,
  word: string,
  rack: string[],
  includeSuggestions: boolean,
  cpuDifficulty?: CpuDifficulty,
): Promise<VerifyGeminiResult> {
  const wantRackWords = includeSuggestions && rack.length >= 2;
  const rackStr = rack.map((c) => normalizeSpanishWord(c)).join(', ');

  const prompt = wantRackWords
    ? `1) Verifica si la palabra española "${word}" es válida según las reglas oficiales del concurso Cifras y Letras (España / RAE).\n2) Además, a partir únicamente de estas ${rack.length} fichas disponibles [${rackStr}] (cada ficha puede usarse como máximo una vez), sugiere hasta 12 palabras españolas válidas reales (priorizando las más largas de 5 a ${rack.length} letras y también algunas de 3-4 letras).`
    : `Verifica si la palabra española "${word}" es válida según las reglas oficiales del concurso Cifras y Letras (España / RAE).`;

  const responseSchema = wantRackWords
    ? {
        type: Type.OBJECT,
        properties: {
          valid: {
            type: Type.BOOLEAN,
            description:
              'true solo si la palabra existe oficialmente en español y es válida en Cifras y Letras.',
          },
          reason: {
            type: Type.STRING,
            description:
              'Explicación breve en español (máximo 14 palabras) sobre su validez o motivo de rechazo.',
          },
          suggestions: {
            type: Type.ARRAY,
            description:
              'Lista de palabras españolas reales válidas formables usando únicamente el atril dado.',
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                detail: { type: Type.STRING },
              },
              required: ['word', 'detail'],
            },
          },
        },
        required: ['valid', 'reason', 'suggestions'],
      }
    : {
        type: Type.OBJECT,
        properties: {
          valid: {
            type: Type.BOOLEAN,
            description:
              'true solo si la palabra existe oficialmente en español y es válida en Cifras y Letras.',
          },
          reason: {
            type: Type.STRING,
            description:
              'Explicación breve en español (máximo 14 palabras) sobre su validez o motivo de rechazo.',
          },
        },
        required: ['valid', 'reason'],
      };

  const { rawText, modelUsed } = await generateJsonWithModelFallback(ai, {
    contents: prompt,
    systemInstruction:
      'Eres el juez lingüístico oficial de Cifras y Letras España. Responde únicamente en JSON validando si la palabra existe en el español estándar (DRAE/RAE): se aceptan sustantivos comunes, adjetivos, adverbios, infinitivos y formas verbales conjugadas reales (sin plurales/femeninos inventados ni neologismos no recogidos). Se rechazan siglas, abreviaturas, símbolos, palabras en otros idiomas, interjecciones raras o nombres propios. Si se te piden sugerencias para un atril, propón exclusivamente palabras españolas reales formables con las letras exactas del atril sin exceder la frecuencia de cada letra. Tu explicación ("reason") debe ir en español natural y ser breve (máximo 14 palabras).',
    responseSchema,
  });

  const parsed = JSON.parse(rawText) as {
    valid?: unknown;
    reason?: unknown;
    suggestions?: unknown;
  };
  if (typeof parsed.valid !== 'boolean') {
    throw new Error('Formato de verificación inesperado desde Gemini.');
  }

  const bestWords = wantRackWords
    ? sanitizeRackSuggestions(parsed.suggestions, rack)
    : undefined;

  return {
    valid: parsed.valid,
    reason:
      typeof parsed.reason === 'string' && parsed.reason.trim().length > 0
        ? parsed.reason.trim()
        : parsed.valid
          ? 'Palabra válida reconocida por el diccionario español.'
          : 'Palabra no válida según las reglas del concurso.',
    bestWords,
    cpuPlay: bestWords ? pickCpuFromSuggestions(bestWords, cpuDifficulty) : undefined,
    modelUsed,
  };
}

async function solveRackWithGemini(
  ai: GoogleGenAI,
  rack: string[],
  cpuDifficulty?: CpuDifficulty,
): Promise<{
  bestWords: RackWordMatch[];
  cpuPlay?: CpuLetrasPlay;
  modelUsed: GeminiModelId;
}> {
  const rackStr = rack.map((c) => normalizeSpanishWord(c)).join(', ');
  const { rawText, modelUsed } = await generateJsonWithModelFallback(ai, {
    contents: `Dado este atril de ${rack.length} fichas de Cifras y Letras España: [${rackStr}], encuentra hasta 16 palabras españolas reales y válidas en la RAE (cada ficha del atril solo puede usarse una vez por palabra). Incluye las más largas posibles (6-${rack.length} letras) y algunas de 3-5 letras.`,
    systemInstruction:
      'Eres el juez experto de Cifras y Letras España. Devuelve únicamente un JSON con palabras españolas reales del diccionario oficial (sustantivos, adjetivos, infinitivos, conjugaciones reales; nunca nombres propios ni siglas) formables estrictamente con las letras del atril dado sin repetir más fichas de las disponibles.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        suggestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              detail: { type: Type.STRING },
            },
            required: ['word', 'detail'],
          },
        },
      },
      required: ['suggestions'],
    },
  });

  const parsed = JSON.parse(rawText) as { suggestions?: unknown };
  const bestWords = sanitizeRackSuggestions(parsed.suggestions, rack);
  return {
    bestWords,
    cpuPlay: pickCpuFromSuggestions(bestWords, cpuDifficulty),
    modelUsed,
  };
}

async function startServer() {
  const app = express();
  const httpServer = createHttpServer(app);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      app: 'Cifras y Letras TV',
      runtime: 'express-node',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/verify-word', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        word?: unknown;
        rackLetters?: unknown;
        includeSuggestions?: unknown;
        cpuDifficulty?: unknown;
      };
      if (typeof body.word !== 'string') {
        res.status(400).json({ error: 'Debes enviar una palabra de texto.' });
        return;
      }

      const rack = Array.isArray(body.rackLetters)
        ? body.rackLetters
            .filter((item): item is string => typeof item === 'string')
            .map((s) => normalizeSpanishWord(s))
            .filter((s) => /^[A-ZÑ]$/.test(s))
        : [];
      const includeSuggestions = body.includeSuggestions === true;
      const cpuDifficulty =
        body.cpuDifficulty === 'aprendiz' ||
        body.cpuDifficulty === 'concursante' ||
        body.cpuDifficulty === 'maestro'
          ? body.cpuDifficulty
          : undefined;

      const normalized = normalizeSpanishWord(body.word);
      if (normalized.length < 2 || normalized.length > 20 || !/^[A-ZÑ]+$/.test(normalized)) {
        res.json({
          ok: true,
          word: normalized,
          valid: false,
          reason: 'La palabra debe contener al menos 2 letras españolas válidas.',
        });
        return;
      }

      if (rack.length > 0 && !canFormFromRack(normalized, rack)) {
        res.json({
          ok: true,
          word: normalized,
          valid: false,
          reason: 'La palabra usa letras que no estaban disponibles en el atril.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'No hay clave GEMINI_API_KEY configurada en el servidor (Settings > Secrets).',
        });
        return;
      }

      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await verifyWordWithGemini(
            ai,
            normalized,
            rack,
            includeSuggestions,
            cpuDifficulty,
          );
          res.json({
            ok: true,
            word: normalized,
            valid: result.valid,
            reason: result.reason,
            bestWords: result.bestWords,
            cpuPlay: result.cpuPlay,
          });
          return;
        } catch (err) {
          lastErr = err;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 350));
          }
        }
      }

      const errMessage =
        lastErr instanceof Error
          ? lastErr.message
          : 'Error al consultar la API de Gemini.';
      res.status(502).json({
        error: `No se pudo completar la verificación con Gemini: ${errMessage}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error interno del servidor.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/solve-rack', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        rackLetters?: unknown;
        cpuDifficulty?: unknown;
      };
      const rack = Array.isArray(body.rackLetters)
        ? body.rackLetters
            .filter((item): item is string => typeof item === 'string')
            .map((s) => normalizeSpanishWord(s))
            .filter((s) => /^[A-ZÑ]$/.test(s))
        : [];

      if (rack.length < 2 || rack.length > 10) {
        res.status(400).json({
          error: 'Debes enviar un atril de entre 2 y 10 letras válidas.',
        });
        return;
      }

      const cpuDifficulty =
        body.cpuDifficulty === 'aprendiz' ||
        body.cpuDifficulty === 'concursante' ||
        body.cpuDifficulty === 'maestro'
          ? body.cpuDifficulty
          : undefined;

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'No hay clave GEMINI_API_KEY configurada en el servidor (Settings > Secrets).',
        });
        return;
      }

      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const solved = await solveRackWithGemini(ai, rack, cpuDifficulty);
          res.json({
            ok: true,
            bestWords: solved.bestWords,
            cpuPlay: solved.cpuPlay,
          });
          return;
        } catch (err) {
          lastErr = err;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 350));
          }
        }
      }

      const errMessage =
        lastErr instanceof Error
          ? lastErr.message
          : 'Error al consultar la API de Gemini.';
      res.status(502).json({
        error: `No se pudo resolver el atril con Gemini: ${errMessage}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error interno del servidor.';
      res.status(500).json({ error: msg });
    }
  });

  if (!IS_PROD) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay {
  close() {}
}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: hmrDisabled ? false : { server: httpServer },
        hmr: !hmrDisabled,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Cifras y Letras TV server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
