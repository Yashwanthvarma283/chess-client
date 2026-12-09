import type { BoardAction } from '../types/chess';

const ACTION_PREFIX = '[[ACTION:';

/**
 * Incrementally parses streamed LLM text, stripping `[[ACTION:{...}]]` blocks
 * even when split across arbitrary chunk boundaries, and emits parsed BoardActions.
 */
export function createActionStreamParser(
  onVisibleText: (text: string) => void,
  onAction: (action: BoardAction) => void,
) {
  let buffer = '';

  const processBuffer = (flushAll: boolean) => {
    while (buffer.length > 0) {
      const startIdx = buffer.indexOf(ACTION_PREFIX);

      if (startIdx === -1) {
        if (flushAll) {
          onVisibleText(buffer);
          buffer = '';
          return;
        }
        // Check if buffer ends with a partial prefix of '[[ACTION:'
        let holdLen = 0;
        for (let len = Math.min(ACTION_PREFIX.length - 1, buffer.length); len >= 1; len--) {
          if (ACTION_PREFIX.startsWith(buffer.slice(-len))) {
            holdLen = len;
            break;
          }
        }
        const safeOut = buffer.slice(0, buffer.length - holdLen);
        if (safeOut) onVisibleText(safeOut);
        buffer = buffer.slice(buffer.length - holdLen);
        return;
      }

      // Emit any visible text before [[ACTION:
      if (startIdx > 0) {
        onVisibleText(buffer.slice(0, startIdx));
        buffer = buffer.slice(startIdx);
      }

      const endIdx = buffer.indexOf(']]', ACTION_PREFIX.length);
      if (endIdx === -1) {
        if (flushAll) {
          onVisibleText(buffer);
          buffer = '';
        }
        return;
      }

      const jsonStr = buffer.slice(ACTION_PREFIX.length, endIdx).trim();
      buffer = buffer.slice(endIdx + 2);
      // Trim a single leading newline after an action tag to keep text tidy
      if (buffer.startsWith('\n')) buffer = buffer.slice(1);
      else if (buffer.startsWith('\r\n')) buffer = buffer.slice(2);

      try {
        const parsed = JSON.parse(jsonStr) as BoardAction;
        if (parsed && typeof parsed.type === 'string') {
          onAction(parsed);
        }
      } catch {
        // Ignore malformed action JSON
      }
    }
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      processBuffer(false);
    },
    flush() {
      processBuffer(true);
    },
  };
}
