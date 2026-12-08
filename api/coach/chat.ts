export const config = {
  runtime: 'edge',
};

interface CoachPositionContext {
  mode: 'learn' | 'practice' | 'sandbox' | 'review' | 'multiplayer';
  fen: string;
  turn: 'w' | 'b';
  moveHistorySan: string[];
  opening?: {
    eco: string;
    name: string;
    category?: string;
    description?: string;
    stepNote?: string;
    isOnBook?: boolean;
  };
  lastMove?: {
    san: string;
    classification?: string;
    evalBefore?: string;
    evalAfter?: string;
    winPercentLoss?: number;
    bestMoveSan?: string;
  };
  engineLines?: Array<{
    multipv: number;
    evalDisplay: string;
    pvSan: string[];
  }>;
}

interface CoachMessage {
  role: 'user' | 'assistant';
  content: string;
}

function getModelList(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const fallbacks = (
    process.env.GEMINI_FALLBACK_MODELS ||
    'gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.8-flash,gemini-4-hydrogen'
  )
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

  return Array.from(new Set([primary, ...fallbacks]));
}

function buildSystemInstruction(ctx: CoachPositionContext): string {
  const sideToMove = ctx.turn === 'w' ? 'White' : 'Black';
  const historyStr = ctx.moveHistorySan.length > 0 ? ctx.moveHistorySan.join(' ') : '(Starting position)';

  const linesStr =
    ctx.engineLines && ctx.engineLines.length > 0
      ? ctx.engineLines
          .map((l) => `  #${l.multipv} [${l.evalDisplay}]: ${l.pvSan.slice(0, 6).join(' ')}`)
          .join('\n')
      : '  (No engine lines available)';

  const openingStr = ctx.opening
    ? `${ctx.opening.eco ? `[${ctx.opening.eco}] ` : ''}${ctx.opening.name} (${
        ctx.opening.isOnBook ? 'On book' : 'Custom deviation'
      })${ctx.opening.stepNote ? ` | Note: ${ctx.opening.stepNote}` : ''}`
    : 'Custom / Free Play';

  const lastMoveStr = ctx.lastMove
    ? `${ctx.lastMove.san} (${ctx.lastMove.classification ?? 'played'}, ${ctx.lastMove.evalBefore ?? '?'} -> ${ctx.lastMove.evalAfter ?? '?'}, Stockfish best: ${ctx.lastMove.bestMoveSan ?? 'N/A'})`
    : 'None (initial position)';

  return `You are GambitAI Coach. Give ultra-concise, accurate chess coaching grounded strictly in the Stockfish data below.
NEVER use markdown bold (**), headers (#), or conversational filler ("Welcome!", "Great question!").
ALWAYS format your entire reply using ONLY these exact 4 single-line labels (1 concise sentence each):
VERDICT: <1-sentence assessment of the move or position, citing exact eval if relevant>
IDEA: <1-sentence core strategic or tactical reason why it works or fails>
WATCH: <1-sentence key opponent threat, trap, or weakness to guard against>
NEXT: <exact best SAN move to play next + short reason, e.g. "Nf3 — attacks e5 and prepares castling">

=== BOARD CONTEXT ===
Mode: ${ctx.mode} | Side to Move: ${sideToMove}
FEN: ${ctx.fen}
Moves: ${historyStr}
Opening: ${openingStr}
Last Move: ${lastMoveStr}
Stockfish Top Lines:
${linesStr}`;
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'GEMINI_API_KEY is not configured on Vercel' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: { context?: CoachPositionContext; messages?: CoachMessage[] };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!body.context || !Array.isArray(body.messages) || body.messages.length === 0) {
    return new Response(JSON.stringify({ error: 'context and messages are required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const models = getModelList();
  const systemInstruction = buildSystemInstruction(body.context);
  const contents = body.messages.slice(-6).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      let lastError = 'No Gemini models succeeded';
      let succeeded = false;

      for (const model of models) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model,
          )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: {
                temperature: 0.2,
                maxOutputTokens: 180,
              },
            }),
          });

          if (!response.ok) {
            const errBody = await response.text().catch(() => '');
            lastError = `${model} (${response.status}): ${errBody.slice(0, 180)}`;
            if ([404, 429, 500, 503].includes(response.status)) continue;
            throw new Error(lastError);
          }

          if (!response.body) {
            lastError = `${model}: empty stream`;
            continue;
          }

          sendEvent('meta', { model });
          const reader = response.body.getReader();
          let sseBuffer = '';
          let fullText = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });

            const lines = sseBuffer.split(/\r?\n/);
            sseBuffer = lines.pop() ?? '';

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const payload = line.slice(5).trim();
              if (!payload || payload === '[DONE]') continue;

              try {
                const parsed = JSON.parse(payload);
                const parts = parsed?.candidates?.[0]?.content?.parts;
                if (Array.isArray(parts)) {
                  for (const part of parts) {
                    if (typeof part?.text === 'string' && part.text.length > 0) {
                      fullText += part.text;
                      sendEvent('token', { text: part.text });
                    }
                  }
                }
              } catch {
                // ignore partial frame
              }
            }
          }

          if (!fullText) {
            lastError = `${model}: empty output`;
            continue;
          }

          sendEvent('done', { model });
          succeeded = true;
          break;
        } catch (err) {
          lastError = err instanceof Error ? err.message : String(err);
        }
      }

      if (!succeeded) {
        sendEvent('error', { error: lastError });
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
