import type { GmCoachId, GmCoachProfile, LessonLevelNumber, LessonStep, OpeningLesson, QuizChallenge } from '../types/chess';

export const GM_COACHES: GmCoachProfile[] = [
  {
    id: 'magnus',
    name: 'Magnus Carlsen',
    shortName: 'Magnus',
    title: 'GM',
    peakRating: 2882,
    country: 'Norway',
    countryCode: 'NO',
    specialty: 'Universal Strategy & Squeeze',
    tagline: 'Play clean moves, fight for every micro-advantage, and outplay them effortlessly.',
    styleSummary: 'Calm, authoritative positional clarity with focus on long-term piece harmony and imbalances.',
    accentHex: '#81B64C',
    surfaceHex: '#2A3621',
    voiceConfig: {
      preferredVoiceNames: ['Daniel', 'Google UK English Male', 'Microsoft George', 'Microsoft Ryan', 'Alex'],
      pitch: 0.94,
      rate: 0.98,
    },
  },
  {
    id: 'hikaru',
    name: 'Hikaru Nakamura',
    shortName: 'Hikaru',
    title: 'GM',
    peakRating: 2816,
    country: 'USA',
    countryCode: 'US',
    specialty: 'Practical Calculation & Speed',
    tagline: 'Spot the practical trap, calculate fast, and keep the pressure cranked up.',
    styleSummary: 'Sharp, energetic, practical chess intuition built for rapid pattern recognition and tricky sidelines.',
    accentHex: '#F0C15C',
    surfaceHex: '#3B301B',
    voiceConfig: {
      preferredVoiceNames: ['Microsoft Guy', 'Google US English', 'Microsoft Mark', 'Aaron', 'Fred'],
      pitch: 1.05,
      rate: 1.08,
    },
  },
  {
    id: 'vishy',
    name: 'Viswanathan Anand',
    shortName: 'Vishy',
    title: 'GM',
    peakRating: 2817,
    country: 'India',
    countryCode: 'IN',
    specialty: 'Classical Precision & Speed',
    tagline: 'Understand the central tension first—great tactics flow naturally from harmonious pieces.',
    styleSummary: 'Warm, crystal-clear classical teaching that connects opening move orders to middlegame plans.',
    accentHex: '#5BB6E5',
    surfaceHex: '#1D313D',
    voiceConfig: {
      preferredVoiceNames: ['Microsoft Ravi', 'Google UK English Male', 'Microsoft Mark', 'Oliver', 'Arthur'],
      pitch: 0.98,
      rate: 1.0,
    },
  },
  {
    id: 'judit',
    name: 'Judit Polgar',
    shortName: 'Judit',
    title: 'GM',
    peakRating: 2735,
    country: 'Hungary',
    countryCode: 'HU',
    specialty: 'Fearless Attack & Initiative',
    tagline: 'Never settle for passive defense—seize the initiative and hunt the enemy king.',
    styleSummary: 'Aggressive, fearless attacking vision highlighting open diagonals, tempo gains, and king hunts.',
    accentHex: '#E07A5F',
    surfaceHex: '#3D241E',
    voiceConfig: {
      preferredVoiceNames: ['Microsoft Sonia', 'Google UK English Female', 'Microsoft Zira', 'Samantha', 'Victoria', 'Karen'],
      pitch: 1.08,
      rate: 1.01,
    },
  },
  {
    id: 'tal',
    name: 'Mikhail Tal',
    shortName: 'Tal',
    title: 'GM',
    peakRating: 2705,
    country: 'Latvia',
    countryCode: 'LV',
    specialty: 'Romantic Sacrifices & Chaos',
    tagline: 'You must take your opponent into a deep dark forest where 2+2=5.',
    styleSummary: 'Dramatic, imaginative attacking narration celebrating sacrifices, open files, and relentless initiative.',
    accentHex: '#D9822B',
    surfaceHex: '#3D2818',
    voiceConfig: {
      preferredVoiceNames: ['Google UK English Male', 'Microsoft George', 'Daniel', 'Thomas', 'Alex'],
      pitch: 0.88,
      rate: 0.96,
    },
  },
];

export function getGmCoachById(id: GmCoachId | string | undefined): GmCoachProfile {
  return GM_COACHES.find((gm) => gm.id === id) ?? GM_COACHES[0];
}

function formatMoveNumberPrefix(step: LessonStep): string {
  return step.color === 'w' ? `${step.moveNumber}. ${step.san}` : `${step.moveNumber}... ${step.san}`;
}

/**
 * Generates GM-voiced narration for any lesson intro, step move, or quiz state.
 * Keeps every chess fact faithful to the underlying step while delivering each GM's signature coaching voice.
 */
export function buildGmLevelIntroNarration(
  gm: GmCoachProfile,
  lesson: OpeningLesson,
  levelNumber: LessonLevelNumber,
  levelTitle: string,
): string {
  const side = lesson.color === 'w' ? 'White' : 'Black';
  switch (gm.id) {
    case 'magnus':
      return `Welcome to Level ${levelNumber}, ${levelTitle}, in the ${lesson.name}. Playing as ${side}, focus on clean piece harmony and subtle central control. Let's walk through each move together.`;
    case 'hikaru':
      return `Alright! Level ${levelNumber}: ${levelTitle} for the ${lesson.name}. We're playing ${side} here—watch how practical every move is and how quickly we build pressure. Let's jump right in.`;
    case 'vishy':
      return `In Level ${levelNumber}, ${levelTitle}, we examine the ${lesson.name} from ${side}'s perspective. Pay close attention to move order and central tension—every piece has an exact job.`;
    case 'judit':
      return `Let's attack! In Level ${levelNumber}, ${levelTitle} of the ${lesson.name}, we play ${side} with maximum energy and initiative. Watch how every tempo opens lines toward the opponent's king.`;
    case 'tal':
      return `Step into the magic of Level ${levelNumber}, ${levelTitle}, in the ${lesson.name}! With ${side}, we seek complications, open lines, and fearless piece activity from move one.`;
  }
}

export function buildGmStepNarration(
  gm: GmCoachProfile,
  step: LessonStep,
  lesson: OpeningLesson,
  isUserTurn: boolean,
): { headline: string; spokenText: string; badgeText: string } {
  const moveLabel = formatMoveNumberPrefix(step);
  const tagNote =
    step.tag === 'trap'
      ? 'Trap Alert'
      : step.tag === 'refutation'
        ? 'Refutation'
        : step.tag === 'sideline'
          ? 'Sideline'
          : 'Mainline';

  const baseIdea = step.explanation.trim();
  const actorLead = isUserTurn ? 'Your move' : 'Opponent plays';

  switch (gm.id) {
    case 'magnus':
      return {
        headline: `${moveLabel} — ${step.title}`,
        badgeText: `${tagNote} · Positional Clarity`,
        spokenText:
          step.tag === 'refutation'
            ? `${moveLabel}. Now we punish their overextension cleanly. ${baseIdea}`
            : step.tag === 'trap'
              ? `${moveLabel}. Careful—this looks tempting for them, but watch the flaw. ${baseIdea}`
              : `${actorLead} ${step.san}. ${baseIdea} Keep the position flexible and harmonious.`,
      };
    case 'hikaru':
      return {
        headline: `${moveLabel} — ${step.title}`,
        badgeText: `${tagNote} · Practical Speed`,
        spokenText:
          step.tag === 'refutation'
            ? `Boom! ${moveLabel}! That immediately punishes the mistake. ${baseIdea}`
            : step.tag === 'trap'
              ? `Look at ${moveLabel}—super tricky stuff here. ${baseIdea}`
              : `Okay, ${step.san} on the board. ${baseIdea} Very clean, very practical.`,
      };
    case 'vishy':
      return {
        headline: `${moveLabel} — ${step.title}`,
        badgeText: `${tagNote} · Classical Precision`,
        spokenText:
          step.tag === 'refutation'
            ? `${moveLabel} is the exact tactical refutation. ${baseIdea}`
            : `${moveLabel} is a classic, well-timed decision in the ${lesson.name}. ${baseIdea}`,
      };
    case 'judit':
      return {
        headline: `${moveLabel} — ${step.title}`,
        badgeText: `${tagNote} · Active Initiative`,
        spokenText:
          step.tag === 'refutation'
            ? `${moveLabel}! Never let a mistake go unpunished—strike immediately! ${baseIdea}`
            : `Play ${step.san} with purpose! ${baseIdea} Always keep the initiative on your side.`,
      };
    case 'tal':
      return {
        headline: `${moveLabel} — ${step.title}`,
        badgeText: `${tagNote} · Tactical Fire`,
        spokenText:
          step.tag === 'refutation'
            ? `Aha! ${moveLabel}! The tactics explode in our favor. ${baseIdea}`
            : `${moveLabel}! Feel the tension rising across the board. ${baseIdea}`,
      };
  }
}

export function buildGmQuizPromptNarration(
  gm: GmCoachProfile,
  challenge: QuizChallenge,
  index: number,
  total: number,
): string {
  const prefix =
    gm.id === 'hikaru'
      ? `Quiz ${index + 1} of ${total}!`
      : gm.id === 'tal'
        ? `Challenge ${index + 1} of ${total}—trust your calculation!`
        : gm.id === 'judit'
          ? `Test ${index + 1} of ${total}—seize the initiative!`
          : gm.id === 'vishy'
            ? `Question ${index + 1} of ${total}. Take a moment to check the key squares.`
            : `Challenge ${index + 1} of ${total}.`;
  return `${prefix} ${challenge.prompt} ${challenge.subPrompt}`;
}

export function buildGmQuizResultNarration(
  gm: GmCoachProfile,
  isCorrect: boolean,
  explanation: string,
): string {
  if (isCorrect) {
    const praise: Record<GmCoachId, string> = {
      magnus: 'Exact and effortless.',
      hikaru: 'Nice! Super clean find.',
      vishy: 'Precisely right.',
      judit: 'Brilliant strike!',
      tal: 'Magnificent! Just like a Grandmaster.',
    };
    return `${praise[gm.id]} ${explanation}`;
  }
  const gentle: Record<GmCoachId, string> = {
    magnus: 'Not quite the cleanest move here.',
    hikaru: 'Ooh, careful—that misses the main point.',
    vishy: 'Look a little closer at the position.',
    judit: 'Too passive—there is a sharper continuation!',
    tal: 'Don’t hold back—look for the boldest idea!',
  };
  return `${gentle[gm.id]} ${explanation}`;
}
