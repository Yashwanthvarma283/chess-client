import { Chess } from 'chess.js';
import { OPENING_LESSONS } from './openings';
import type {
  CurriculumProgressState,
  GmCoachId,
  LessonLevelNumber,
  LessonStep,
  LevelProgressRecord,
  OpeningCurriculum,
  OpeningLesson,
  OpeningLevel,
  OpeningMoveNode,
  QuizChallenge,
} from '../types/chess';

const PROGRESS_STORAGE_KEY = 'gambitai_curriculum_v1';

interface RawBranchStep {
  san: string;
  note: string;
  tag: 'mainline' | 'trap' | 'refutation' | 'sideline';
}

function collectMainlinePath(tree: OpeningMoveNode[]): RawBranchStep[] {
  const path: RawBranchStep[] = [];
  let nodes = tree;
  while (nodes.length > 0) {
    const pick = nodes.find((n) => n.tag === 'mainline') ?? nodes[0];
    path.push({ san: pick.san, note: pick.note, tag: pick.tag ?? 'mainline' });
    nodes = pick.children ?? [];
  }
  return path;
}

/**
 * Finds all non-mainline paths (traps, refutations, sidelines) in the tree,
 * preferring trap/refutation paths first so Level 3 teaches the sharpest ideas.
 */
function collectInterestingSideBranches(tree: OpeningMoveNode[]): Array<{
  branchPointPly: number;
  steps: RawBranchStep[];
  priority: number;
}> {
  const results: Array<{ branchPointPly: number; steps: RawBranchStep[]; priority: number }> = [];

  function walk(nodes: OpeningMoveNode[], prefix: RawBranchStep[], onMainline: boolean) {
    if (nodes.length === 0) {
      if (!onMainline && prefix.length > 0) {
        const hasRefutation = prefix.some((s) => s.tag === 'refutation');
        const hasTrap = prefix.some((s) => s.tag === 'trap');
        const priority = hasRefutation ? 3 : hasTrap ? 2 : 1;
        results.push({ branchPointPly: prefix.length, steps: prefix, priority });
      }
      return;
    }

    const mainPick = nodes.find((n) => n.tag === 'mainline') ?? nodes[0];
    for (const node of nodes) {
      const nextStep: RawBranchStep = {
        san: node.san,
        note: node.note,
        tag: node.tag ?? 'mainline',
      };
      const isMain = onMainline && node === mainPick;
      walk(node.children ?? [], [...prefix, nextStep], isMain);
    }
  }

  walk(tree, [], true);
  return results.sort((a, b) => b.priority - a.priority || b.steps.length - a.steps.length);
}

function materializeSteps(raw: RawBranchStep[]): LessonStep[] {
  const chess = new Chess();
  const steps: LessonStep[] = [];

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    const fenBefore = chess.fen();
    const move = chess.move(item.san);
    if (!move) break;
    const fenAfter = chess.fen();
    const ply = i + 1;
    const moveNumber = Math.ceil(ply / 2);

    const title =
      item.tag === 'refutation'
        ? 'Punish the Mistake'
        : item.tag === 'trap'
          ? 'Watch the Trap'
          : item.tag === 'sideline'
            ? 'Key Sideline'
            : ply <= 4
              ? 'Opening Setup'
              : 'Mainline Plan';

    const coachTip =
      item.tag === 'refutation'
        ? 'Strike immediately before the opponent consolidates.'
        : item.tag === 'trap'
          ? 'Notice why this tempting move leaves tactical weaknesses behind.'
          : item.tag === 'sideline'
            ? 'Be ready for this practical alternative in your own games.'
            : 'Focus on piece activity, central control, and king safety.';

    steps.push({
      ply,
      moveNumber,
      color: move.color,
      san: move.san,
      from: move.from,
      to: move.to,
      fenBefore,
      fenAfter,
      tag: item.tag,
      title,
      explanation: item.note,
      coachTip,
      targetSquares: [move.to],
    });
  }

  return steps;
}

function buildMoveQuizChallenge(
  id: string,
  step: LessonStep,
  lesson: OpeningLesson,
  prompt: string,
  subPrompt: string,
): QuizChallenge {
  const orientation = lesson.color === 'w' ? 'white' : 'black';
  return {
    id,
    kind: 'play-move',
    prompt,
    subPrompt,
    fen: step.fenBefore,
    orientation,
    expectedSan: step.san,
    fromSquare: step.from,
    toSquare: step.to,
    hintText: `Look at moving your ${pieceDisplayName(step)} from ${step.from} toward ${step.to}.`,
    successExplanation: step.explanation,
    wrongExplanation: `The best move here is ${step.san}. ${step.explanation}`,
  };
}

function pieceDisplayName(step: LessonStep): string {
  const c = step.san[0];
  if (c === 'O') return 'king';
  if (c === 'K') return 'king';
  if (c === 'Q') return 'queen';
  if (c === 'R') return 'rook';
  if (c === 'B') return 'bishop';
  if (c === 'N') return 'knight';
  return 'pawn';
}

function pickUserMoves(steps: LessonStep[], userColor: 'w' | 'b'): LessonStep[] {
  return steps.filter((s) => s.color === userColor);
}

function buildChoiceChallenge(
  id: string,
  lesson: OpeningLesson,
  fen: string,
  correctIdea: string,
  distractors: string[],
  prompt: string,
): QuizChallenge {
  const orientation = lesson.color === 'w' ? 'white' : 'black';
  // Deterministic rotation based on id hash so correct answer isn't always index 0
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  const correctIndex = Math.abs(hash) % 3;
  const trimmedDistractors = distractors.slice(0, 2);
  const options: string[] = [];
  let dIdx = 0;
  for (let i = 0; i < 3; i++) {
    if (i === correctIndex) options.push(correctIdea);
    else options.push(trimmedDistractors[dIdx++] ?? 'Trade queens immediately and play passively.');
  }

  return {
    id,
    kind: 'choice',
    prompt,
    subPrompt: `Choose the core strategic plan in the ${lesson.name}.`,
    fen,
    orientation,
    options,
    correctIndex,
    hintText: `Think about the primary goal of ${lesson.name}: ${lesson.summary}`,
    successExplanation: correctIdea,
    wrongExplanation: `In the ${lesson.name}, the key plan is: ${correctIdea}`,
  };
}

function deduplicateMoveQuizzes(candidates: QuizChallenge[]): QuizChallenge[] {
  const seenFens = new Set<string>();
  const out: QuizChallenge[] = [];
  for (const q of candidates) {
    if (q.kind === 'play-move') {
      if (seenFens.has(q.fen)) continue;
      seenFens.add(q.fen);
    }
    out.push(q);
  }
  return out;
}

export function buildCurriculumForLesson(lesson: OpeningLesson): OpeningCurriculum {
  const mainlineSteps = materializeSteps(collectMainlinePath(lesson.tree));
  const sideBranches = collectInterestingSideBranches(lesson.tree);
  const primaryBranchSteps =
    sideBranches.length > 0 ? materializeSteps(sideBranches[0].steps) : mainlineSteps;

  // Level 1: Foundations (first 4-6 plies of the mainline)
  const l1SliceEnd = Math.min(mainlineSteps.length, Math.max(4, Math.min(6, mainlineSteps.length)));
  const l1Steps = mainlineSteps.slice(0, l1SliceEnd);
  const l1UserMoves = pickUserMoves(l1Steps, lesson.color);

  const l1QuizRaw: QuizChallenge[] = [];
  if (l1UserMoves[0]) {
    l1QuizRaw.push(
      buildMoveQuizChallenge(
        `${lesson.id}-l1-q1`,
        l1UserMoves[0],
        lesson,
        `Play your opening foundation move (${l1UserMoves[0].moveNumber}${lesson.color === 'b' ? '...' : '.'})`,
        `Recall how ${lesson.color === 'w' ? 'White' : 'Black'} launches the ${lesson.name}.`,
      ),
    );
  }
  if (l1UserMoves[1]) {
    l1QuizRaw.push(
      buildMoveQuizChallenge(
        `${lesson.id}-l1-q2`,
        l1UserMoves[1],
        lesson,
        `Continue the ${lesson.name} setup`,
        `Find the next natural developing or gambit move.`,
      ),
    );
  }
  l1QuizRaw.push(
    buildChoiceChallenge(
      `${lesson.id}-l1-q3`,
      lesson,
      l1Steps[l1Steps.length - 1]?.fenAfter ?? new Chess().fen(),
      lesson.keyIdeas[0] ?? lesson.summary,
      [
        'Push both rook pawns early and avoid castling for the whole game.',
        'Lock every central pawn and trade all minor pieces blindly.',
      ],
      'Which strategic principle guides this opening?',
    ),
  );

  const level1: OpeningLevel = {
    level: 1,
    key: 'foundations',
    title: 'Foundations & Core Setup',
    subtitle: 'First moves, piece placement & central idea',
    objective: `Learn the signature opening moves of the ${lesson.name} and why every square matters.`,
    steps: l1Steps,
    focusStartPly: 0,
    drillMode: false,
    quiz: deduplicateMoveQuizzes(l1QuizRaw),
  };

  // Level 2: Mainline Mastery (full mainline sequence)
  const l2Steps = mainlineSteps;
  const l2UserMoves = pickUserMoves(l2Steps, lesson.color);
  const l2QuizRaw: QuizChallenge[] = [];

  const midMoves = l2UserMoves.slice(Math.max(0, l2UserMoves.length - 3));
  midMoves.forEach((step, idx) => {
    l2QuizRaw.push(
      buildMoveQuizChallenge(
        `${lesson.id}-l2-q${idx + 1}`,
        step,
        lesson,
        `Mainline Checkpoint (${step.moveNumber}${lesson.color === 'b' ? '...' : '.'})`,
        `Find the Grandmaster mainline continuation in this position.`,
      ),
    );
  });
  if (lesson.keyIdeas[1]) {
    l2QuizRaw.push(
      buildChoiceChallenge(
        `${lesson.id}-l2-q-idea`,
        lesson,
        l2Steps[l2Steps.length - 1]?.fenAfter ?? new Chess().fen(),
        lesson.keyIdeas[1],
        [
          'Sacrifice the queen on move 6 regardless of opponent development.',
          'Retreat all developed pieces back to the first rank.',
        ],
        'What is your key middlegame plan after the mainline?',
      ),
    );
  }

  const level2: OpeningLevel = {
    level: 2,
    key: 'mainline',
    title: 'Mainline Mastery',
    subtitle: 'Full canonical line & piece coordination',
    objective: `Master the complete ${lesson.name} mainline and smoothly transition into the middlegame.`,
    steps: l2Steps,
    focusStartPly: Math.max(0, l1SliceEnd - 1),
    drillMode: false,
    quiz: deduplicateMoveQuizzes(l2QuizRaw).slice(0, 4),
  };

  // Level 3: Traps, Sidelines & Refutations
  const l3Steps = primaryBranchSteps;
  const l3UserMoves = pickUserMoves(l3Steps, lesson.color);
  const refutationMoves = l3UserMoves.filter((s) => s.tag === 'refutation');
  const branchTail = l3UserMoves.slice(-2);
  const l3QuizTargets = (refutationMoves.length > 0 ? refutationMoves : branchTail).slice(0, 2);

  const l3QuizRaw: QuizChallenge[] = l3QuizTargets.map((step, idx) =>
    buildMoveQuizChallenge(
      `${lesson.id}-l3-q${idx + 1}`,
      step,
      lesson,
      step.tag === 'refutation'
        ? `Punish the Opponent's Mistake!`
        : `Handle the Critical Sideline`,
      step.tag === 'refutation'
        ? `Your opponent stepped into a known trap—play the winning refutation!`
        : `Find the accurate response against this popular sideline.`,
    ),
  );

  l3QuizRaw.push(
    buildChoiceChallenge(
      `${lesson.id}-l3-q-trap`,
      lesson,
      l3Steps[l3Steps.length - 1]?.fenAfter ?? new Chess().fen(),
      lesson.trapsToKnow[0] ?? lesson.keyIdeas[0] ?? lesson.summary,
      [
        'Always ignore opponent threats on f2/f7 and push the a-pawn.',
        'Trade your active bishop for a knight on the edge without compensation.',
      ],
      'Which tactical warning or refutation must you remember here?',
    ),
  );

  const branchDiversionIdx = l3Steps.findIndex((s) => s.tag !== 'mainline');
  const level3: OpeningLevel = {
    level: 3,
    key: 'traps',
    title: 'Traps, Sidelines & Refutations',
    subtitle: 'Punish mistakes & handle deviations',
    objective: `Spot common traps in the ${lesson.name} and punish greedy or inaccurate opponent replies.`,
    steps: l3Steps,
    focusStartPly: branchDiversionIdx > 0 ? branchDiversionIdx : 0,
    drillMode: false,
    quiz: deduplicateMoveQuizzes(l3QuizRaw),
  };

  // Level 4: Grandmaster Precision Drill (interactive recall + final mastery exam)
  const l4UserMoves = pickUserMoves(mainlineSteps, lesson.color);
  const l4QuizRaw: QuizChallenge[] = [];
  for (let i = 0; i < l4UserMoves.length; i++) {
    const step = l4UserMoves[i];
    if (i === 0 || i >= l4UserMoves.length - 2 || step.tag === 'refutation') {
      l4QuizRaw.push(
        buildMoveQuizChallenge(
          `${lesson.id}-l4-q${i + 1}`,
          step,
          lesson,
          `GM Precision Test — Move ${step.moveNumber}${lesson.color === 'b' ? '...' : '.'}`,
          `Play the exact Grandmaster move without hints.`,
        ),
      );
    }
  }
  if (refutationMoves[0]) {
    l4QuizRaw.push(
      buildMoveQuizChallenge(
        `${lesson.id}-l4-q-ref`,
        refutationMoves[0],
        lesson,
        `Final Tactical Check: Refutation!`,
        `Spot the sharpest refutation in the ${lesson.name}.`,
      ),
    );
  }

  const level4: OpeningLevel = {
    level: 4,
    key: 'mastery',
    title: 'Grandmaster Precision Drill',
    subtitle: 'Play every move from memory + final exam',
    objective: `Prove full command of the ${lesson.name} by executing every move from memory and passing the GM Mastery Exam.`,
    steps: mainlineSteps,
    focusStartPly: 0,
    drillMode: true,
    quiz: deduplicateMoveQuizzes(l4QuizRaw).slice(0, 4),
  };

  return {
    lessonId: lesson.id,
    levels: [level1, level2, level3, level4],
  };
}

const curriculumCache = new Map<string, OpeningCurriculum>();

export function getCurriculumForLesson(lesson: OpeningLesson): OpeningCurriculum {
  const cached = curriculumCache.get(lesson.id);
  if (cached) return cached;
  const built = buildCurriculumForLesson(lesson);
  curriculumCache.set(lesson.id, built);
  return built;
}

export function getAllCurricula(): OpeningCurriculum[] {
  return OPENING_LESSONS.map((l) => getCurriculumForLesson(l));
}

export const DEFAULT_CURRICULUM_PROGRESS: CurriculumProgressState = {
  selectedGmId: 'magnus',
  voiceEnabled: true,
  autoNarrate: true,
  voiceRate: 1,
  xp: 0,
  levels: {},
};

export function loadCurriculumProgress(): CurriculumProgressState {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return DEFAULT_CURRICULUM_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<CurriculumProgressState>;
    return {
      selectedGmId: (parsed.selectedGmId as GmCoachId) || 'magnus',
      voiceEnabled: typeof parsed.voiceEnabled === 'boolean' ? parsed.voiceEnabled : true,
      autoNarrate: typeof parsed.autoNarrate === 'boolean' ? parsed.autoNarrate : true,
      voiceRate: typeof parsed.voiceRate === 'number' ? parsed.voiceRate : 1,
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
    };
  } catch {
    return DEFAULT_CURRICULUM_PROGRESS;
  }
}

export function saveCurriculumProgress(next: CurriculumProgressState): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function levelStorageKey(lessonId: string, level: LessonLevelNumber): string {
  return `${lessonId}:${level}`;
}

export function computeStars(score: number, total: number): 0 | 1 | 2 | 3 {
  if (total <= 0 || score <= 0) return 0;
  const pct = score / total;
  if (pct >= 0.99) return 3;
  if (pct >= 0.66) return 2;
  return 1;
}

export function getOpeningCompletionSummary(
  progress: CurriculumProgressState,
  lessonId: string,
): {
  levelsDone: number;
  quizzesDone: number;
  totalStars: number;
  maxStars: number;
  levelRecords: Record<LessonLevelNumber, LevelProgressRecord | undefined>;
} {
  const levels: LessonLevelNumber[] = [1, 2, 3, 4];
  let levelsDone = 0;
  let quizzesDone = 0;
  let totalStars = 0;
  const levelRecords = {} as Record<LessonLevelNumber, LevelProgressRecord | undefined>;

  for (const lvl of levels) {
    const rec = progress.levels[levelStorageKey(lessonId, lvl)];
    levelRecords[lvl] = rec;
    if (rec?.lessonCompleted || rec?.quizCompleted) levelsDone++;
    if (rec?.quizCompleted) quizzesDone++;
    totalStars += rec?.stars ?? 0;
  }

  return {
    levelsDone,
    quizzesDone,
    totalStars,
    maxStars: 12,
    levelRecords,
  };
}
