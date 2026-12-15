import { describe, expect, it } from 'vitest';
import {
  GM_COACHES,
  buildGmLevelIntroNarration,
  buildGmQuizPromptNarration,
  buildGmQuizResultNarration,
  buildGmStepNarration,
  getGmCoachById,
} from './gmCoaches';
import {
  DEFAULT_CURRICULUM_PROGRESS,
  computeStars,
  getCurriculumForLesson,
  getOpeningCompletionSummary,
  levelStorageKey,
} from './openingCurriculum';
import { OPENING_LESSONS } from './openings';
import { GmVoiceEngine } from '../utils/gmVoice';

describe('GM Coaches & Voice Narration', () => {
  it('exposes 5 distinct Grandmaster coaches with tailored voice settings', () => {
    expect(GM_COACHES).toHaveLength(5);
    const ids = new Set(GM_COACHES.map((g) => g.id));
    expect(ids).toEqual(new Set(['magnus', 'hikaru', 'vishy', 'judit', 'tal']));

    for (const gm of GM_COACHES) {
      expect(gm.peakRating).toBeGreaterThan(2700);
      expect(gm.voiceConfig.preferredVoiceNames.length).toBeGreaterThan(0);
    }
  });

  it('generates distinct GM-voiced commentary for lesson steps and quizzes', () => {
    const italian = OPENING_LESSONS.find((l) => l.id === 'italian-game')!;
    const curr = getCurriculumForLesson(italian);
    const firstStep = curr.levels[0].steps[0];
    const firstQuiz = curr.levels[0].quiz[0];

    const magnusNar = buildGmStepNarration(getGmCoachById('magnus'), firstStep, italian, true);
    const talNar = buildGmStepNarration(getGmCoachById('tal'), firstStep, italian, true);
    expect(magnusNar.spokenText).not.toBe(talNar.spokenText);

    const intro = buildGmLevelIntroNarration(getGmCoachById('hikaru'), italian, 1, curr.levels[0].title);
    expect(intro).toContain('Level 1');
    expect(intro).toContain('Italian Game');

    const quizPrompt = buildGmQuizPromptNarration(getGmCoachById('judit'), firstQuiz, 0, curr.levels[0].quiz.length);
    expect(quizPrompt).toContain('1 of');

    const rightFeedback = buildGmQuizResultNarration(getGmCoachById('vishy'), true, 'Great move.');
    expect(rightFeedback).toContain('Precisely right.');
  });

  it('formats chess SAN into natural spoken chess words', () => {
    expect(GmVoiceEngine.formatChessSpeech('Play O-O and then Nxf7+')).toBe(
      'Play castles kingside and then Knight takes f7 check',
    );
    expect(GmVoiceEngine.formatChessSpeech('Counter with O-O-O')).toBe(
      'Counter with castles queenside',
    );
  });

  it('computes stars and opening completion summaries accurately', () => {
    expect(computeStars(0, 3)).toBe(0);
    expect(computeStars(1, 3)).toBe(1);
    expect(computeStars(2, 3)).toBe(2);
    expect(computeStars(3, 3)).toBe(3);

    const state = {
      ...DEFAULT_CURRICULUM_PROGRESS,
      levels: {
        [levelStorageKey('italian-game', 1)]: {
          lessonCompleted: true,
          quizCompleted: true,
          bestQuizScore: 3,
          quizTotal: 3,
          stars: 3 as const,
          updatedAt: 1,
        },
        [levelStorageKey('italian-game', 2)]: {
          lessonCompleted: true,
          quizCompleted: true,
          bestQuizScore: 2,
          quizTotal: 3,
          stars: 2 as const,
          updatedAt: 2,
        },
      },
    };
    const summary = getOpeningCompletionSummary(state, 'italian-game');
    expect(summary.levelsDone).toBe(2);
    expect(summary.quizzesDone).toBe(2);
    expect(summary.totalStars).toBe(5);
  });
});
