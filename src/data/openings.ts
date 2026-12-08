import { Chess } from 'chess.js';
import type { OpeningLesson, OpeningMoveNode } from '../types/chess';

export const OPENING_LESSONS: OpeningLesson[] = [
  // ======================== GAMBITS ========================
  {
    id: 'queens-gambit',
    eco: 'D06',
    name: "Queen's Gambit",
    category: 'gambit',
    color: 'w',
    difficulty: 'Beginner',
    summary:
      'White offers the c4 wing pawn to deflect Black’s central d5 pawn, fighting for central dominance and rapid piece development.',
    keyIdeas: [
      'Not a true sacrifice: if Black takes 2...dxc4, White easily recovers it with e3/Bxc4 or Qa4+.',
      'Control the e4 square and build pressure along the c-file.',
      'Use minority attack (b4-b5) or central break e4 in Declined lines.',
    ],
    trapsToKnow: [
      'Elephant Trap (QGD): 1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 Nbd7 5.cxd5 exd5 6.Nxd5? Nxd5! 7.Bxd8 Bb4+ winning the queen back.',
      'If Black clings to c4 with ...b5, undermine with 4.a4 c6 5.axb5 cxb5 6.Qf3! winning the a8 rook.',
    ],
    tree: [
      {
        san: 'd4',
        note: 'Claims central space and opens lines for the dark-squared bishop and queen.',
        tag: 'mainline',
        children: [
          {
            san: 'd5',
            note: 'Black stakes an equal claim in the center, preventing White from playing e4 freely.',
            tag: 'mainline',
            children: [
              {
                san: 'c4',
                note: "The Queen's Gambit! Attacks Black's d5 pawn from the flank to lure it off the center.",
                tag: 'mainline',
                children: [
                  {
                    san: 'e6',
                    note: "Queen's Gambit Declined (QGD): reinforces d5 solidly, keeping a central pawn.",
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nc3',
                        note: 'Increases pressure on d5 and prepares e4 or Bg5.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Nf6',
                            note: 'Develops naturally and defends d5.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Bg5',
                                note: 'Pins the f6 knight to the queen, indirectly pressuring d5.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Be7',
                                    note: 'Breaks the pin calmly before preparing ...O-O and ...c5.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'e3',
                                        note: 'Solidifies d4 and frees the f1 bishop to develop.',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    san: 'dxc4',
                    note: "Queen's Gambit Accepted (QGA): Black surrenders the center to gain temporary pawn + active play.",
                    tag: 'sideline',
                    children: [
                      {
                        san: 'Nf3',
                        note: 'Prevents ...e5 and develops cleanly; White will recapture c4 with e3 + Bxc4.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Nf6',
                            note: 'Black develops instead of trying to cling to the c4 pawn.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'e3',
                                note: 'Opens the f1 bishop to win back c4 immediately with a huge center.',
                                tag: 'mainline',
                              },
                            ],
                          },
                        ],
                      },
                      {
                        san: 'e3',
                        note: 'Immediately prepares Bxc4; invites Black to make the classic ...b5 mistake.',
                        tag: 'sideline',
                        children: [
                          {
                            san: 'b5',
                            note: 'Greedy! Trying to defend c4 fails to White’s queenside undermining.',
                            tag: 'trap',
                            children: [
                              {
                                san: 'a4',
                                note: 'Refutation: attacks b5 immediately.',
                                tag: 'refutation',
                                children: [
                                  {
                                    san: 'c6',
                                    note: 'Defends b5, but fatally weakens the a8-h1 diagonal.',
                                    tag: 'trap',
                                    children: [
                                      {
                                        san: 'axb5',
                                        note: 'Opens the a-file.',
                                        tag: 'refutation',
                                        children: [
                                          {
                                            san: 'cxb5',
                                            note: 'Looks protected, until White’s next move!',
                                            tag: 'trap',
                                            children: [
                                              {
                                                san: 'Qf3',
                                                note: 'Double attack! Threatens Qxa8 winning a rook or knight.',
                                                tag: 'refutation',
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    san: 'c6',
                    note: 'Slav Defense: supports d5 while keeping the c8-h3 diagonal open for the light-squared bishop.',
                    tag: 'sideline',
                    children: [
                      {
                        san: 'Nf3',
                        note: 'Develops toward the center and controls e5.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Nf6',
                            note: 'Solid development controlling e4.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Nc3',
                                note: 'Classical Slav setup putting maximum pressure on d5.',
                                tag: 'mainline',
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'kings-gambit',
    eco: 'C30',
    name: "King's Gambit",
    category: 'gambit',
    color: 'w',
    difficulty: 'Intermediate',
    summary:
      'One of the oldest, sharpest gambits in chess: White sacrifices the f4 pawn on move 2 to rip open the f-file and build a massive d4+e4 center.',
    keyIdeas: [
      'Control the f-file for your rook after castling kingside.',
      'Prevent ...Qh4+ checks with Nf3 (or accept the chaotic Cunningham/Kieseritzky lines).',
      'Punish Black’s exposed kingside dark squares and uncastled king.',
    ],
    trapsToKnow: [
      'Never play 3.Bc4? blindly allowing 3...Qh4+! 4.Kf1 losing castling rights.',
      'If Black tries to hold f4 with 3...g5, strike the center with h4 or Bc4 + O-O.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'Claims central space and opens lines for Queen and Bishop.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical response fighting for d4.',
            tag: 'mainline',
            children: [
              {
                san: 'f4',
                note: "The King's Gambit! Offers the f-pawn to deflect Black's e5 pawn and open the f-file.",
                tag: 'mainline',
                children: [
                  {
                    san: 'exf4',
                    note: "King's Gambit Accepted: Black wins a pawn, but White gains rapid central play.",
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nf3',
                        note: 'Crucial! Stops 3...Qh4+ while developing a knight toward the center.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'g5',
                            note: 'Classical Defense: Black guards f4 and threatens ...g4.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'h4',
                                note: 'Undermines the g5 pawn chain immediately.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'g4',
                                    note: 'Kicks the f3 knight forward into active squares.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Ne5',
                                        note: 'Kieseritzky Gambit! Knight leaps to a commanding outpost eyeing f7 and g4.',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            san: 'd5',
                            note: 'Modern Defense (Abbazia): Black returns the pawn to free development.',
                            tag: 'sideline',
                            children: [
                              {
                                san: 'exd5',
                                note: 'Captures and opens the e-file.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nf6',
                                    note: 'Attacks d5 and develops quickly.',
                                    tag: 'mainline',
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    san: 'd5',
                    note: 'Falkbeer Countergambit: Black strikes back in the center instead of defending f4.',
                    tag: 'sideline',
                    children: [
                      {
                        san: 'exd5',
                        note: 'White takes the central pawn; Black typically responds with 3...e4 or 3...exf4.',
                        tag: 'mainline',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'stafford-gambit',
    eco: 'C42',
    name: 'Stafford Gambit',
    category: 'gambit',
    color: 'b',
    difficulty: 'Intermediate',
    summary:
      'A deadly, trick-filled Black gambit out of the Petrov Defense. Black gives up a pawn on move 4 for explosive piece activity and lethal mating traps.',
    keyIdeas: [
      'Aim bishops and knights at f2 and the uncastled White king.',
      'Use ...h5 and ...Ng4 ideas to attack g2 and f2 simultaneously.',
      'Know the refutation (5.d3 or 5.Nc3) so you are ready if White knows theory.',
    ],
    trapsToKnow: [
      'Oh No My Queen Trap: After 5.d3 Bc5 6.Bg5? Nxe4!! 7.Bxd8 Bxf2+ 8.Ke2 Nd4#!',
      'After 5.e5? Ng4 6.d4 d6, Black unleashes devastating pressure on e5 and f2.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'White opens with the king pawn.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical central contest.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Attacks e5.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nf6',
                    note: 'Petrov Defense — counterattacking e4.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nxe5',
                        note: 'White captures the e5 pawn.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Nc6',
                            note: 'The Stafford Gambit! Instead of 4...d6, Black sacrifices a pawn for rapid development and traps.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Nxc6',
                                note: 'White accepts the gambit pawn.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'dxc6',
                                    note: 'Opens the d-file for the queen and frees both bishops instantaneously!',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'd3',
                                        note: 'Solid defense of e4, but walks straight into Black’s signature bishop setup.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Bc5',
                                            note: 'Targets f2 directly and prepares ...Ng4.',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'Bg5',
                                                note: 'Common blunder! Pins the knight, forgetting the f2 weakness.',
                                                tag: 'trap',
                                                children: [
                                                  {
                                                    san: 'Nxe4',
                                                    note: 'Brilliant queen sacrifice! Legal’s Mate motif.',
                                                    tag: 'refutation',
                                                    children: [
                                                      {
                                                        san: 'Bxd8',
                                                        note: 'White takes the "free" queen...',
                                                        tag: 'trap',
                                                        children: [
                                                          {
                                                            san: 'Bxf2+',
                                                            note: 'Forces the White king to e2.',
                                                            tag: 'refutation',
                                                            children: [
                                                              {
                                                                san: 'Ke2',
                                                                note: 'Only legal move.',
                                                                tag: 'trap',
                                                                children: [
                                                                  {
                                                                    san: 'Bg4#',
                                                                    note: 'Checkmate! Both bishops and the e4 knight weave a mating net.',
                                                                    tag: 'refutation',
                                                                  },
                                                                ],
                                                              },
                                                            ],
                                                          },
                                                        ],
                                                      },
                                                    ],
                                                  },
                                                ],
                                              },
                                              {
                                                san: 'Be2',
                                                note: 'Best defensive move: covers g4 and prepares O-O.',
                                                tag: 'sideline',
                                                children: [
                                                  {
                                                    san: 'h5',
                                                    note: 'Black still keeps attacking ideas like ...Ng4 and ...Qd6.',
                                                    tag: 'mainline',
                                                  },
                                                ],
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                      {
                                        san: 'e5',
                                        note: 'Mistake! Chasing the knight loses control of the center.',
                                        tag: 'trap',
                                        children: [
                                          {
                                            san: 'Ne4',
                                            note: 'Threatens ...Bxf2+ and ...Nxf2!',
                                            tag: 'refutation',
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'evans-gambit',
    eco: 'C51',
    name: 'Evans Gambit',
    category: 'gambit',
    color: 'w',
    difficulty: 'Intermediate',
    summary:
      'A classic romantic weapon against the Italian Game: White sacrifices the b4 pawn to gain a huge tempo on Black’s c5 bishop, build a rapid c3+d4 center, and launch a ferocious attack.',
    keyIdeas: [
      'Gain time on the c5 bishop with b4 and c3 + d4.',
      'Target f7 with Qb3 and Ba3 (stopping Black from castling!).',
      'Even at GM level, the Evans Gambit gives White dynamic long-term compensation.',
    ],
    trapsToKnow: [
      'If Black plays 5...Ba5 6.d4 exd4 7.O-O dxc3 8.Qb3 Qf6 9.e5 Qg6 10.Nxc3, White has overwhelming development.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'Controls d5 and f5.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical reply.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Attacks e5.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nc6',
                    note: 'Defends e5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Bc4',
                        note: 'Italian Game — eyes the vulnerable f7 square.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Bc5',
                            note: 'Giuoco Piano.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'b4',
                                note: 'The Evans Gambit! Deflects the c5 bishop so c3 and d4 come with tempo.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Bxb4',
                                    note: 'Accepted: Black wins a pawn, losing time.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'c3',
                                        note: 'Attacks the bishop again while preparing d4.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Ba5',
                                            note: 'Most common retreat, pinning c3 later if d4 opens.',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'd4',
                                                note: 'Strikes at the center immediately!',
                                                tag: 'mainline',
                                                children: [
                                                  {
                                                    san: 'exd4',
                                                    note: 'Opens the e-file and c-file.',
                                                    tag: 'mainline',
                                                    children: [
                                                      {
                                                        san: 'O-O',
                                                        note: 'White tucks the king away and prepares Qb3 or cxd4.',
                                                        tag: 'mainline',
                                                      },
                                                    ],
                                                  },
                                                ],
                                              },
                                            ],
                                          },
                                          {
                                            san: 'Bc5',
                                            note: 'Retreats to c5.',
                                            tag: 'sideline',
                                            children: [
                                              {
                                                san: 'd4',
                                                note: 'Hits the bishop again with full central control.',
                                                tag: 'mainline',
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                  {
                                    san: 'Bb6',
                                    note: 'Evans Gambit Declined: solid, avoids White’s attack.',
                                    tag: 'sideline',
                                    children: [
                                      {
                                        san: 'a4',
                                        note: 'Gains queenside space and threatens a5 trapping the bishop.',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'danish-gambit',
    eco: 'C21',
    name: 'Danish Gambit',
    category: 'gambit',
    color: 'w',
    difficulty: 'Beginner',
    summary:
      'Ultra-aggressive double pawn sacrifice! White gives up both c3 and b2 pawns so the two bishops slice straight through Black’s kingside.',
    keyIdeas: [
      'Rapidly deploy Bc4 and Bxb2 targeting g7 and f7.',
      'Keep Black’s king stuck in the center.',
      'Watch out for Black returning one pawn with 5...d5! (Schlechter Defense).',
    ],
    trapsToKnow: [
      'After 5...cxb2 6.Bxb2, both White bishops rake the board toward g7 and f7.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'Central opening.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical response.',
            tag: 'mainline',
            children: [
              {
                san: 'd4',
                note: 'Center Game.',
                tag: 'mainline',
                children: [
                  {
                    san: 'exd4',
                    note: 'Black takes.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'c3',
                        note: 'Danish Gambit! Offers a pawn for rapid development.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'dxc3',
                            note: 'Black takes the first pawn.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Bc4',
                                note: 'Leaves b2 hanging for an even bigger lead in development!',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'cxb2',
                                    note: 'Black takes the second pawn—falling into the double gambit.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Bxb2',
                                        note: 'Monster bishop pair aimed straight at Black’s kingside!',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'd5',
                                            note: 'Best counter-sacrifice: Black returns a pawn to trade queens or block the c4 bishop.',
                                            tag: 'sideline',
                                            children: [
                                              {
                                                san: 'Bxd5',
                                                note: 'White keeps strong piece pressure.',
                                                tag: 'mainline',
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'scotch-gambit',
    eco: 'C44',
    name: 'Scotch Gambit',
    category: 'gambit',
    color: 'w',
    difficulty: 'Beginner',
    summary:
      'Instead of immediately recapturing on d4 with Nxd4, White develops Bc4 targeting f7 and forcing Black into sharp tactical complications.',
    keyIdeas: [
      'Combine Bc4 pressure on f7 with quick castling and c3/e5 breaks.',
      'If Black plays ...Bc5, 5.c3 or 5.Ng5 creates instant tactics.',
    ],
    trapsToKnow: [
      'After 4...Bc5 5.Ng5 Nh6 6.Nxf7! Nxf7 7.Bxf7+ Kxf7 8.Qh5+ wins the c5 bishop back with an exposed king.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'King pawn opening.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical response.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Attacks e5.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nc6',
                    note: 'Defends e5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'd4',
                        note: 'Scotch Game: breaks open the center immediately.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'exd4',
                            note: 'Forced to avoid losing control of e5.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Bc4',
                                note: 'The Scotch Gambit! Ignores d4 temporarily to aim at f7.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Bc5',
                                    note: 'Natural defense of d4 and development.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'c3',
                                        note: 'Threatens cxd4 with a giant center, or invites dxc3.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Nf6',
                                            note: 'Counterattacks e4 (transposes to Italian Giuoco Piano).',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'cxd4',
                                                note: 'White gets the ideal e4+d4 pawn center.',
                                                tag: 'mainline',
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                      {
                                        san: 'Ng5',
                                        note: 'Aggressive tactical lunge at f7!',
                                        tag: 'trap',
                                        children: [
                                          {
                                            san: 'Nh6',
                                            note: 'Blocks f7, allowing a classic sacrifice.',
                                            tag: 'trap',
                                            children: [
                                              {
                                                san: 'Nxf7',
                                                note: 'Sacrifice on f7!',
                                                tag: 'refutation',
                                                children: [
                                                  {
                                                    san: 'Nxf7',
                                                    note: 'Forced.',
                                                    tag: 'trap',
                                                    children: [
                                                      {
                                                        san: 'Bxf7+',
                                                        note: 'Draws the king out.',
                                                        tag: 'refutation',
                                                        children: [
                                                          {
                                                            san: 'Kxf7',
                                                            note: 'King is exposed.',
                                                            tag: 'trap',
                                                            children: [
                                                              {
                                                                san: 'Qh5+',
                                                                note: 'Forks King and c5 Bishop!',
                                                                tag: 'refutation',
                                                              },
                                                            ],
                                                          },
                                                        ],
                                                      },
                                                    ],
                                                  },
                                                ],
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                  {
                                    san: 'Nf6',
                                    note: 'Attacks e4 immediately.',
                                    tag: 'sideline',
                                    children: [
                                      {
                                        san: 'e5',
                                        note: 'Pushes the knight around and grabs space!',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'englund-gambit',
    eco: 'A40',
    name: 'Englund Gambit',
    category: 'gambit',
    color: 'b',
    difficulty: 'Beginner',
    summary:
      'A provocative blitz surprise against 1.d4: Black sacrifices the e5 pawn immediately to drag White off autopilot and set sneaky queen/bishop traps.',
    keyIdeas: [
      'Put maximum pressure on White’s e5 pawn with ...Nc6 and ...Qe7.',
      'Know White’s strong refutations (like 4.Bf4 Qb4+ 5.Bd2 Qxb2 6.Nc3!) if you face prepared opponents.',
    ],
    trapsToKnow: [
      'Famous Trap: 1.d4 e5 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4 Qb4+ 5.Bd2 Qxb2 6.Bc3? Bb4! 7.Qd2 Bxc3 8.Qxc3 Qc1#.',
    ],
    tree: [
      {
        san: 'd4',
        note: 'Queen pawn opening.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'The Englund Gambit! Immediately shocks d4 players.',
            tag: 'mainline',
            children: [
              {
                san: 'dxe5',
                note: 'White accepts the pawn.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nc6',
                    note: 'Develops and attacks e5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nf3',
                        note: 'Defends e5.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Qe7',
                            note: 'Adds a second attacker to e5.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Bf4',
                                note: 'Defends e5 again—setting up the famous Qb4+ fork.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Qb4+',
                                    note: 'Triple attack on King, f4 Bishop, and b2 pawn!',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Bd2',
                                        note: 'Blocks check and saves the bishop.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Qxb2',
                                            note: 'Targets the a1 rook.',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'Bc3',
                                                note: 'Common mistake! Allows a crushing pin.',
                                                tag: 'trap',
                                                children: [
                                                  {
                                                    san: 'Bb4',
                                                    note: 'Pins the c3 bishop to the queen and king!',
                                                    tag: 'refutation',
                                                    children: [
                                                      {
                                                        san: 'Qd2',
                                                        note: 'Tries to hold c3...',
                                                        tag: 'trap',
                                                        children: [
                                                          {
                                                            san: 'Bxc3',
                                                            note: 'Eliminates the defender of c1!',
                                                            tag: 'refutation',
                                                            children: [
                                                              {
                                                                san: 'Qxc3',
                                                                note: 'Blunder—unprotects c1.',
                                                                tag: 'trap',
                                                                children: [
                                                                  {
                                                                    san: 'Qc1#',
                                                                    note: 'Checkmate in 8 moves!',
                                                                    tag: 'refutation',
                                                                  },
                                                                ],
                                                              },
                                                            ],
                                                          },
                                                        ],
                                                      },
                                                    ],
                                                  },
                                                ],
                                              },
                                              {
                                                san: 'Nc3',
                                                note: 'White’s actual refutation: defends a1 and threatens Rb1 + Nb5!',
                                                tag: 'sideline',
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'budapest-gambit',
    eco: 'A51',
    name: 'Budapest Gambit',
    category: 'gambit',
    color: 'b',
    difficulty: 'Intermediate',
    summary:
      'A sound, venomous counterattack against 1.d4 Nf6 2.c4: Black sacrifices the e5 pawn to seize active piece play, target e5, and set Kieninger smothered-mate traps.',
    keyIdeas: [
      'Use ...Ng4 and ...Bc5 to gang up on e5 and f2.',
      'Even if White returns the pawn, Black often wins a strong initiative.',
    ],
    trapsToKnow: [
      'Kieninger Trap: 1.d4 Nf6 2.c4 e5 3.dxe5 Ng4 4.Bf4 Nc6 5.Nf3 Bb4+ 6.Nbd2 Qe7 7.a3 Ngxe5 8.axb4?? Nd3# (smothered mate!).',
    ],
    tree: [
      {
        san: 'd4',
        note: 'Queen pawn opening.',
        tag: 'mainline',
        children: [
          {
            san: 'Nf6',
            note: 'Controls e4 and d5.',
            tag: 'mainline',
            children: [
              {
                san: 'c4',
                note: 'White grabs queenside space.',
                tag: 'mainline',
                children: [
                  {
                    san: 'e5',
                    note: 'The Budapest Gambit! Attacks d4 and sacrifices a pawn for rapid activity.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'dxe5',
                        note: 'Accepted.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Ng4',
                            note: 'Attacks e5 immediately.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Bf4',
                                note: 'Solidly defends e5.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nc6',
                                    note: 'Adds pressure on e5.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nf3',
                                        note: 'Second defender on e5.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Bb4+',
                                            note: 'Develops with check!',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'Nbd2',
                                                note: 'Blocks while keeping pieces flexible.',
                                                tag: 'mainline',
                                                children: [
                                                  {
                                                    san: 'Qe7',
                                                    note: 'Third attacker on e5—preparing the Kieninger Trap!',
                                                    tag: 'mainline',
                                                    children: [
                                                      {
                                                        san: 'a3',
                                                        note: 'Questions the bishop.',
                                                        tag: 'mainline',
                                                        children: [
                                                          {
                                                            san: 'Ngxe5',
                                                            note: 'Recaptures e5 cleanly—d3 is pinned!',
                                                            tag: 'mainline',
                                                            children: [
                                                              {
                                                                san: 'axb4',
                                                                note: 'Greedy blunder! Leaves d3 undefended.',
                                                                tag: 'trap',
                                                                children: [
                                                                  {
                                                                    san: 'Nd3#',
                                                                    note: 'Smothered checkmate! The e2 pawn is pinned by Qe7.',
                                                                    tag: 'refutation',
                                                                  },
                                                                ],
                                                              },
                                                            ],
                                                          },
                                                        ],
                                                      },
                                                    ],
                                                  },
                                                ],
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'smith-morra-gambit',
    eco: 'B21',
    name: 'Smith-Morra Gambit',
    category: 'gambit',
    color: 'w',
    difficulty: 'Intermediate',
    summary:
      'A high-energy Sicilian slayer: White gives up the c3 pawn on move 2 to achieve wide-open c- and d-files, effortless piece development, and crushing kingside attacks.',
    keyIdeas: [
      'Recapture on c3 with Nxc3, put bishops on c4 and f4/g5, rooks on c1 and d1.',
      'Strike with Nd5 or e5 once Black lags in development.',
    ],
    trapsToKnow: [
      'Watch for ...a6, ...Qc7, ...Nf6 setups; White’s e5 push or Nd5 sacrifice often blows the center wide open.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'King pawn opening.',
        tag: 'mainline',
        children: [
          {
            san: 'c5',
            note: 'Sicilian Defense.',
            tag: 'mainline',
            children: [
              {
                san: 'd4',
                note: 'Challenges c5 right away.',
                tag: 'mainline',
                children: [
                  {
                    san: 'cxd4',
                    note: 'Black exchanges flank pawn for central pawn.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'c3',
                        note: 'The Smith-Morra Gambit! Offers c3 so White can develop Nxc3 with open lines.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'dxc3',
                            note: 'Accepted.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Nxc3',
                                note: 'White gains huge lead in development and an open d-file.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nc6',
                                    note: 'Natural development.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nf3',
                                        note: 'Prepares Bc4 and O-O.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'e6',
                                            note: 'Covers d5 and prepares ...Bb4 or ...Qc7.',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'Bc4',
                                                note: 'Eyes f7 and clears the way for castling and Qe2+Rd1.',
                                                tag: 'mainline',
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            san: 'Nf6',
                            note: 'Morra Declined (transposes to Alapin Sicilian).',
                            tag: 'sideline',
                            children: [
                              {
                                san: 'e5',
                                note: 'Gains space and forces the knight to d5.',
                                tag: 'mainline',
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'benko-gambit',
    eco: 'A57',
    name: 'Benko Gambit',
    category: 'gambit',
    color: 'b',
    difficulty: 'Advanced',
    summary:
      'A positional masterclass gambit: Black sacrifices a queenside pawn on b5 to seize permanent pressure down the open a- and b-files and dominate the long h8-a1 diagonal.',
    keyIdeas: [
      'Even after queen trades, Black’s queenside rook pressure lasts into the endgame!',
      'Fianchetto the dark-squared bishop on g7 to slice through White’s queenside.',
    ],
    trapsToKnow: [
      'Avoid trading your dark-squared bishop unnecessarily; it is the lifeblood of the queenside bind.',
    ],
    tree: [
      {
        san: 'd4',
        note: 'White opens with d4.',
        tag: 'mainline',
        children: [
          {
            san: 'Nf6',
            note: 'Indian Defense.',
            tag: 'mainline',
            children: [
              {
                san: 'c4',
                note: 'Claims queenside space.',
                tag: 'mainline',
                children: [
                  {
                    san: 'c5',
                    note: 'Benoni counterattack.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'd5',
                        note: 'Gains central space.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'b5',
                            note: 'The Benko Gambit! Sacrifices a flank pawn for permanent a- and b-file pressure.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'cxb5',
                                note: 'White accepts.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'a6',
                                    note: 'Offers a second pawn to open both a- and b-files!',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'bxa6',
                                        note: 'Full acceptance.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Bxa6',
                                            note: 'Develops with tempo on f1, aiming to stop White’s castling.',
                                            tag: 'mainline',
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'blackmar-diemer-gambit',
    eco: 'D00',
    name: 'Blackmar-Diemer Gambit',
    category: 'gambit',
    color: 'w',
    difficulty: 'Intermediate',
    summary:
      'A bold 1.d4 attack! White gives up the e4 pawn to open the f-file and unleash Bc4, Bg5, and O-O-O for a blistering kingside storm.',
    keyIdeas: [
      'Recapture on e4 with f3 (Nxf3) and castle quickly—often queenside.',
      'Aim everything at f7 and h7.',
    ],
    trapsToKnow: [
      'Halosar Trap: ...Bf5? can run into Qb5+ or e4/Nxf3 tactics if Black neglects king safety.',
    ],
    tree: [
      {
        san: 'd4',
        note: 'Queen pawn opening.',
        tag: 'mainline',
        children: [
          {
            san: 'd5',
            note: 'Symmetrical reply.',
            tag: 'mainline',
            children: [
              {
                san: 'e4',
                note: 'Blackmar-Diemer Gambit setup!',
                tag: 'mainline',
                children: [
                  {
                    san: 'dxe4',
                    note: 'Black accepts.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nc3',
                        note: 'Attacks e4.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Nf6',
                            note: 'Defends e4.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'f3',
                                note: 'True BDG gambit move! Opens the f-file after exf3 Nxf3.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'exf3',
                                    note: 'Accepted.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nxf3',
                                        note: 'White gets a semi-open f-file, central lead, and easy Bd3/Bc4 attacks.',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'halloween-gambit',
    eco: 'C47',
    name: 'Halloween Gambit',
    category: 'gambit',
    color: 'w',
    difficulty: 'Intermediate',
    summary:
      'Shock value from the Four Knights Game! White sacrifices a whole knight on e5 on move 4 to roll a giant pawn steamroller down the center.',
    keyIdeas: [
      'Push d4, d5, and c4/e5 to drive Black’s knights back into passivity.',
      'Play energetically—never trade queens down a piece!',
    ],
    trapsToKnow: [
      'If Black retreats 5...Ng6? 6.d5 Nce7 7.d6! cxd6 8.Nb5! crushes Black’s dark squares.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'King pawn.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical reply.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Develops knight.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nc6',
                    note: 'Defends e5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nc3',
                        note: 'Three Knights.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Nf6',
                            note: 'Four Knights Game.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Nxe5',
                                note: 'The Halloween Gambit! Sacrifices a full knight for central pawn momentum.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nxe5',
                                    note: 'Forced to accept.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'd4',
                                        note: 'Strikes immediately, chasing the knight.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Ng6',
                                            note: 'Retreats to g6.',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'e5',
                                                note: 'Kicks the other knight! White rolls forward.',
                                                tag: 'mainline',
                                                children: [
                                                  {
                                                    san: 'Ng8',
                                                    note: 'Black is shoved all the way back to the 8th rank!',
                                                    tag: 'mainline',
                                                  },
                                                ],
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'rousseau-gambit',
    eco: 'C50',
    name: 'Rousseau Gambit',
    category: 'gambit',
    color: 'b',
    difficulty: 'Beginner',
    summary:
      'An aggressive counter-gambit against the Italian Game: Black immediately hits e4 with ...f5 to grab the open f-file and surprise passive Bc4 players.',
    keyIdeas: [
      'If White plays 4.exf5, advance ...e4! or develop ...Nf6 and ...d5.',
      'If White plays 4.d3, Black gets a very comfortable King’s Gambit Reversed.',
    ],
    trapsToKnow: [
      '4.Ng5? Qxg5! hangs a knight, wait—4.d4? fxe4 5.Nxe5 Nf6 gives Black an active game.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'King pawn.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Attacks e5.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nc6',
                    note: 'Defends e5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Bc4',
                        note: 'Italian Game.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'f5',
                            note: 'The Rousseau Gambit! Counterattacks e4 aggressively.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'd3',
                                note: 'Solid reply defending e4.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nf6',
                                    note: 'Develops naturally toward the center.',
                                    tag: 'mainline',
                                  },
                                ],
                              },
                              {
                                san: 'exf5',
                                note: 'Accepted.',
                                tag: 'sideline',
                                children: [
                                  {
                                    san: 'e4',
                                    note: 'Kicks the f3 knight immediately!',
                                    tag: 'mainline',
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'vienna-gambit',
    eco: 'C29',
    name: 'Vienna Gambit',
    category: 'gambit',
    color: 'w',
    difficulty: 'Intermediate',
    summary:
      'A safer, modernized cousin of the King’s Gambit: playing Nc3 first stops ...Qh4+, making f4 deadly if Black accepts the gambit.',
    keyIdeas: [
      'If Black takes 3...exf4, push 4.e5! driving the knight back and dominating.',
      'If Black plays 3...d5 (best), meet it with 4.fxe5 Nxe4 5.Qf3! or 5.Nf3.',
    ],
    trapsToKnow: [
      '3...exf4?? 4.e5 Qe7 5.Qe2 Ng8 6.Nf3 gives White a winning position by move 6.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'King pawn.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical.',
            tag: 'mainline',
            children: [
              {
                san: 'Nc3',
                note: 'Vienna Game: guards e4 and prepares f4 without allowing ...Qh4+.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nf6',
                    note: 'Develops and prevents Qh5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'f4',
                        note: 'The Vienna Gambit! Strikes at e5.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'd5',
                            note: 'Best response! Counterattacks in the center.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'fxe5',
                                note: 'Opens the f-file and attacks the f6 knight.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nxe4',
                                    note: 'Knight jumps to an active square.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Qf3',
                                        note: 'Pressures e4 and eyes the f7 pawn.',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            san: 'exf4',
                            note: 'Mistake! Allows White to chase the f6 knight immediately.',
                            tag: 'trap',
                            children: [
                              {
                                san: 'e5',
                                note: 'Refutation! Knight has nowhere good to go.',
                                tag: 'refutation',
                                children: [
                                  {
                                    san: 'Qe7',
                                    note: 'Pins the e5 pawn to the king.',
                                    tag: 'trap',
                                    children: [
                                      {
                                        san: 'Qe2',
                                        note: 'Breaks the pin and forces the knight back to g8.',
                                        tag: 'refutation',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  // ======================== CORE OPENINGS ========================
  {
    id: 'italian-game',
    eco: 'C50',
    name: 'Italian Game (Giuoco Piano & Fried Liver)',
    category: 'e4',
    color: 'w',
    difficulty: 'Beginner',
    summary:
      'One of chess’s oldest and finest openings. White targets f7 early and prepares either slow positional buildup (c3+d3) or explosive sacrifices (Ng5 Fried Liver).',
    keyIdeas: [
      'Control the center with c3 + d4 (or solid d3 + Nbd2).',
      'Punish 3...Nf6 with 4.Ng5 attacking f7 immediately.',
    ],
    trapsToKnow: [
      'Fried Liver Attack: 4.Ng5 d5 5.exd5 Nxd5? 6.Nxf7! Kxf7 7.Qf3+ launching a devastating king hunt.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'Claims central space.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical reply.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Attacks e5.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nc6',
                    note: 'Defends e5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Bc4',
                        note: 'Italian Game! Eyes f7, Black’s weakest starting square.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Bc5',
                            note: 'Giuoco Piano ("Quiet Game").',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'c3',
                                note: 'Prepares d4 to build a strong central pawn duo.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nf6',
                                    note: 'Counterattacks e4.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'd3',
                                        note: 'Giuoco Pianissimo: solid, flexible middlegame play.',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            san: 'Nf6',
                            note: 'Two Knights Defense.',
                            tag: 'sideline',
                            children: [
                              {
                                san: 'Ng5',
                                note: 'Attacks f7 twice! Forces Black to find precise theory.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'd5',
                                    note: 'Only good move to block the bishop.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'exd5',
                                        note: 'Opens the center.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Na5',
                                            note: 'Best theoretical defense (Polerio Defense).',
                                            tag: 'sideline',
                                            children: [
                                              {
                                                san: 'Bb5+',
                                                note: 'Keeps the extra pawn safely.',
                                                tag: 'mainline',
                                              },
                                            ],
                                          },
                                          {
                                            san: 'Nxd5',
                                            note: 'Allows the famous Fried Liver Attack!',
                                            tag: 'trap',
                                            children: [
                                              {
                                                san: 'Nxf7',
                                                note: 'Fried Liver Sacrifice! Drags the king into the open.',
                                                tag: 'refutation',
                                                children: [
                                                  {
                                                    san: 'Kxf7',
                                                    note: 'Forced.',
                                                    tag: 'trap',
                                                    children: [
                                                      {
                                                        san: 'Qf3+',
                                                        note: 'Checks the king and piles on the pinned d5 knight.',
                                                        tag: 'refutation',
                                                      },
                                                    ],
                                                  },
                                                ],
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'ruy-lopez',
    eco: 'C60',
    name: 'Ruy Lopez (Spanish Game)',
    category: 'e4',
    color: 'w',
    difficulty: 'Intermediate',
    summary:
      'The gold standard of classical chess: White pressures the c6 defender of e5, building lasting central tension and rich strategic play.',
    keyIdeas: [
      '3.Bb5 doesn’t immediately win e5 (due to ...d6 or ...a6 ...b5), it creates long-term pressure.',
      'Build with O-O, Re1, c3, and d4 while routing Nbd2-f1-g3.',
    ],
    trapsToKnow: [
      'Noah’s Ark Trap: Never grab b5 with Bb3-Bc2 carelessly if ...c5/...c4 can trap your bishop on b3!',
    ],
    tree: [
      {
        san: 'e4',
        note: 'King pawn.',
        tag: 'mainline',
        children: [
          {
            san: 'e5',
            note: 'Symmetrical reply.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Attacks e5.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nc6',
                    note: 'Defends e5.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Bb5',
                        note: 'The Ruy Lopez! Pressures the defender of e5.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'a6',
                            note: 'Morphy Defense: asks the bishop where it wants to go.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Ba4',
                                note: 'Maintains the pin pressure.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nf6',
                                    note: 'Attacks e4.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'O-O',
                                        note: 'Ignores e4 because Re1 will win it back with interest!',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Be7',
                                            note: 'Closed Ruy Lopez: solid development.',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'Re1',
                                                note: 'Overprotects e4 and threatens Bxc6 followed by Nxe5.',
                                                tag: 'mainline',
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                          {
                            san: 'Nf6',
                            note: 'Berlin Defense: ultra-solid endgame weapon.',
                            tag: 'sideline',
                            children: [
                              {
                                san: 'O-O',
                                note: 'Prepares Re1 or d4.',
                                tag: 'mainline',
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'sicilian-defense',
    eco: 'B20',
    name: 'Sicilian Defense (Najdorf & Dragon)',
    category: 'defense',
    color: 'b',
    difficulty: 'Intermediate',
    summary:
      'Black’s sharpest, highest-scoring response to 1.e4. Instead of mirroring e5, Black fights asymmetrically for d4 with the c-pawn and creates counterplay on the c-file.',
    keyIdeas: [
      'Trade your c-pawn for White’s d-pawn to gain a 2-to-1 central pawn majority.',
      'Use the half-open c-file with ...Rc8 and ...Nc6/...Na5.',
    ],
    trapsToKnow: [
      'In the Dragon/Najdorf, watch out for White’s Yugoslav Attack (Be3, f3, Qd2, O-O-O, h4-h5) and strike back with ...Rxc3! exchange sacrifices.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'White opens e4.',
        tag: 'mainline',
        children: [
          {
            san: 'c5',
            note: 'Sicilian Defense! Creates immediate asymmetry and controls d4.',
            tag: 'mainline',
            children: [
              {
                san: 'Nf3',
                note: 'Prepares d4.',
                tag: 'mainline',
                children: [
                  {
                    san: 'd6',
                    note: 'Controls e5 and prepares ...Nf6.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'd4',
                        note: 'Open Sicilian.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'cxd4',
                            note: 'Opens the c-file for Black.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Nxd4',
                                note: 'Centralized knight.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nf6',
                                    note: 'Attacks e4.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nc3',
                                        note: 'Defends e4.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'a6',
                                            note: 'Sicilian Najdorf! Stops Bb5+ and prepares ...e5 or ...b5.',
                                            tag: 'mainline',
                                          },
                                          {
                                            san: 'g6',
                                            note: 'Sicilian Dragon! Fianchettoes the bishop on the long diagonal.',
                                            tag: 'sideline',
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                san: 'c3',
                note: 'Alapin Sicilian: avoids main theory to build a d4 pawn center.',
                tag: 'sideline',
                children: [
                  {
                    san: 'Nf6',
                    note: 'Attacks e4 immediately.',
                    tag: 'mainline',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'french-defense',
    eco: 'C00',
    name: 'French Defense',
    category: 'defense',
    color: 'b',
    difficulty: 'Beginner',
    summary:
      'A rock-solid, counterattacking defense where Black supports ...d5 with ...e6, then immediately undermines White’s central pawn chain with ...c5.',
    keyIdeas: [
      'Attack the base of White’s pawn chain (d4) with ...c5, ...Nc6, and ...Qb6.',
      'Trade off or activate your "French bishop" (c8) via ...b6 + ...Ba6 or ...f6.',
    ],
    trapsToKnow: [
      'In the Advance Variation (3.e5 c5 4.c3 Nc6 5.Nf3 Qb6), White often blunders the d4 pawn if they forget it is pinned/overloaded.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'White opens e4.',
        tag: 'mainline',
        children: [
          {
            san: 'e6',
            note: 'French Defense! Prepares ...d5 with solid pawn support.',
            tag: 'mainline',
            children: [
              {
                san: 'd4',
                note: 'Claims full center.',
                tag: 'mainline',
                children: [
                  {
                    san: 'd5',
                    note: 'Challenges e4 directly.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'e5',
                        note: 'Advance Variation: locks the center and gains space.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'c5',
                            note: 'Core French idea! Attacks the d4 base of White’s chain.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'c3',
                                note: 'Supports d4.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nc6',
                                    note: 'Piles more pressure onto d4.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nf3',
                                        note: 'Defends d4.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Qb6',
                                            note: 'Hits d4 and b2 simultaneously!',
                                            tag: 'mainline',
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                      {
                        san: 'Nc3',
                        note: 'Classical / Winawer setup.',
                        tag: 'sideline',
                        children: [
                          {
                            san: 'Bb4',
                            note: 'Winawer Variation: pins the knight and pressures e4.',
                            tag: 'mainline',
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'caro-kann',
    eco: 'B10',
    name: 'Caro-Kann Defense',
    category: 'defense',
    color: 'b',
    difficulty: 'Beginner',
    summary:
      'Known for supreme solidity without blocking the light-squared bishop! Black prepares ...d5 with ...c6, then brings the c8 bishop outside the pawn chain.',
    keyIdeas: [
      'Get your c8 bishop out to f5 or g4 before playing ...e6.',
      'Challenge White’s center cleanly with ...c5.',
    ],
    trapsToKnow: [
      'Avoid 4...Nd7 5.Qe2 Ngf6?? 6.Nd6# (classic smothered mate trap if Black carelessly develops!).',
    ],
    tree: [
      {
        san: 'e4',
        note: 'King pawn.',
        tag: 'mainline',
        children: [
          {
            san: 'c6',
            note: 'Caro-Kann Defense! Supports ...d5 without locking in the c8 bishop.',
            tag: 'mainline',
            children: [
              {
                san: 'd4',
                note: 'Claims central space.',
                tag: 'mainline',
                children: [
                  {
                    san: 'd5',
                    note: 'Strikes e4.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nc3',
                        note: 'Classical Variation.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'dxe4',
                            note: 'Clarifies the center.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'Nxe4',
                                note: 'Centralizes the knight.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Bf5',
                                    note: 'Signature Caro-Kann move! Develops the bishop actively with tempo.',
                                    tag: 'mainline',
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                      {
                        san: 'e5',
                        note: 'Advance Variation: White grabs space.',
                        tag: 'sideline',
                        children: [
                          {
                            san: 'Bf5',
                            note: 'Develops the bishop outside the pawn chain before playing ...e6!',
                            tag: 'mainline',
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'london-system',
    eco: 'D02',
    name: 'London System',
    category: 'd4',
    color: 'w',
    difficulty: 'Beginner',
    summary:
      'A reliable, low-theory system for White: build a rock-solid pyramid with d4, Bf4, e3, Nf3, c3, and Nbd2, then attack on the kingside or control e5.',
    keyIdeas: [
      'Plant a knight on the e5 outpost supported by f4 or d4.',
      'Keep your dark-squared bishop on g3 if Black challenges with ...Bd6.',
    ],
    trapsToKnow: [
      'If Black plays ...Qb6 hitting b2, you can often ignore b2 or play Qb3 / Qc1 depending on ...c5.',
    ],
    tree: [
      {
        san: 'd4',
        note: 'Claims d4.',
        tag: 'mainline',
        children: [
          {
            san: 'd5',
            note: 'Symmetrical response.',
            tag: 'mainline',
            children: [
              {
                san: 'Bf4',
                note: 'The London System! Brings the dark-squared bishop out before closing with e3.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Nf6',
                    note: 'Develops naturally.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'e3',
                        note: 'Builds the solid triangle structure.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'c5',
                            note: 'Black challenges White’s center.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'c3',
                                note: 'Reinforces d4 and opens a retreat for the queen on a4 if needed.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nc6',
                                    note: 'Develops and eyes d4.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nd2',
                                        note: 'Prepares Ngf3 and Ne5 outpost.',
                                        tag: 'mainline',
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'kings-indian-defense',
    eco: 'E60',
    name: "King's Indian Defense",
    category: 'defense',
    color: 'b',
    difficulty: 'Advanced',
    summary:
      'Hypermodern dynamism against 1.d4! Black lets White build a big center, fianchettoes on g7, castles, and launches a lethal ...e5 + ...f5 kingside pawn storm.',
    keyIdeas: [
      'Strike at White’s center with ...e5 (or ...c5), then close the center and attack the White king with ...f5, ...g5, ...Rf6-g6.',
      'Guard against White’s queenside breakthrough on the c-file.',
    ],
    trapsToKnow: [
      'Watch out for White’s Exchange/Saemisch setups; time your ...f5 break carefully.',
    ],
    tree: [
      {
        san: 'd4',
        note: 'White opens d4.',
        tag: 'mainline',
        children: [
          {
            san: 'Nf6',
            note: 'Stops e4.',
            tag: 'mainline',
            children: [
              {
                san: 'c4',
                note: 'Claims queenside space.',
                tag: 'mainline',
                children: [
                  {
                    san: 'g6',
                    note: "King's Indian Defense! Prepares to fianchetto the monster g7 bishop.",
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nc3',
                        note: 'Prepares e4.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Bg7',
                            note: 'Controls the h8-a1 diagonal.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'e4',
                                note: 'White builds the full broad center.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'd6',
                                    note: 'Stops e5 and prepares ...e5!',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nf3',
                                        note: 'Classical Variation.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'O-O',
                                            note: 'King safety first.',
                                            tag: 'mainline',
                                            children: [
                                              {
                                                san: 'Be2',
                                                note: 'Prepares castling.',
                                                tag: 'mainline',
                                                children: [
                                                  {
                                                    san: 'e5',
                                                    note: 'Black strikes at the center to launch a kingside attack!',
                                                    tag: 'mainline',
                                                  },
                                                ],
                                              },
                                            ],
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  {
    id: 'scandinavian-defense',
    eco: 'B01',
    name: 'Scandinavian Defense',
    category: 'defense',
    color: 'b',
    difficulty: 'Beginner',
    summary:
      'Direct and practical: Black immediately challenges White’s e4 pawn on move 1, creating an open game with clear piece placement (...Qa5, ...c6, ...Bf5).',
    keyIdeas: [
      'After 2.exd5 Qxd5 3.Nc3, retreat to ...Qa5 (or ...Qd6/...Qd8) and build a Caro-Kann-like structure.',
      'Bring the light-squared bishop out to f5 or g4 before playing ...e6.',
    ],
    trapsToKnow: [
      'Always watch out for Ne5 / Bb5+ pins on your a5 queen; ...c6 gives the queen a safe escape on c7.',
    ],
    tree: [
      {
        san: 'e4',
        note: 'White opens e4.',
        tag: 'mainline',
        children: [
          {
            san: 'd5',
            note: 'Scandinavian Defense! Immediately attacks e4.',
            tag: 'mainline',
            children: [
              {
                san: 'exd5',
                note: 'White’s best move.',
                tag: 'mainline',
                children: [
                  {
                    san: 'Qxd5',
                    note: 'Recaptures directly with the queen.',
                    tag: 'mainline',
                    children: [
                      {
                        san: 'Nc3',
                        note: 'Gains tempo on the queen.',
                        tag: 'mainline',
                        children: [
                          {
                            san: 'Qa5',
                            note: 'Mainline retreat: pins c3 once ...Nf6/...Bg4 come in.',
                            tag: 'mainline',
                            children: [
                              {
                                san: 'd4',
                                note: 'Claims central space.',
                                tag: 'mainline',
                                children: [
                                  {
                                    san: 'Nf6',
                                    note: 'Develops toward the center.',
                                    tag: 'mainline',
                                    children: [
                                      {
                                        san: 'Nf3',
                                        note: 'Natural development.',
                                        tag: 'mainline',
                                        children: [
                                          {
                                            san: 'Bf5',
                                            note: 'Develops the light-squared bishop actively before ...e6.',
                                            tag: 'mainline',
                                          },
                                        ],
                                      },
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    san: 'Nf6',
                    note: 'Modern Scandinavian: avoids moving the queen early.',
                    tag: 'sideline',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

// Build an ECO position lookup table across all nodes so transpositions & custom lines still recognize openings
interface RecognizedOpening {
  lessonId: string;
  eco: string;
  name: string;
  category: OpeningLesson['category'];
  note: string;
  depth: number;
}

function normalizeFenKey(fen: string): string {
  // Piece placement + turn + castling rights
  return fen.split(' ').slice(0, 3).join(' ');
}

const fenIndex = new Map<string, RecognizedOpening>();

function indexLessonTree(
  lesson: OpeningLesson,
  nodes: OpeningMoveNode[],
  chess: Chess,
  depth: number,
) {
  for (const node of nodes) {
    const clone = new Chess(chess.fen());
    try {
      const m = clone.move(node.san);
      if (!m) continue;
      const key = normalizeFenKey(clone.fen());
      const existing = fenIndex.get(key);
      if (!existing || depth >= existing.depth) {
        fenIndex.set(key, {
          lessonId: lesson.id,
          eco: lesson.eco,
          name: lesson.name,
          category: lesson.category,
          note: node.note,
          depth,
        });
      }
      if (node.children) {
        indexLessonTree(lesson, node.children, clone, depth + 1);
      }
    } catch {
      // ignore invalid
    }
  }
}

for (const lesson of OPENING_LESSONS) {
  indexLessonTree(lesson, lesson.tree, new Chess(), 1);
}

// Also add common first moves if not matched more deeply
const EXTRA_ECO: Array<{ moves: string[]; eco: string; name: string }> = [
  { moves: ['e4'], eco: 'B00', name: "King's Pawn Opening" },
  { moves: ['d4'], eco: 'A40', name: "Queen's Pawn Opening" },
  { moves: ['c4'], eco: 'A10', name: 'English Opening' },
  { moves: ['Nf3'], eco: 'A04', name: 'Réti Opening' },
  { moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], eco: 'C44', name: 'Scotch Game' },
  { moves: ['e4', 'e5', 'Nf3', 'Nf6'], eco: 'C42', name: 'Petrov Defense' },
  { moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], eco: 'E20', name: 'Nimzo-Indian Defense' },
  { moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'], eco: 'B07', name: 'Pirc Defense' },
];

for (const entry of EXTRA_ECO) {
  const c = new Chess();
  for (const san of entry.moves) {
    c.move(san);
  }
  const key = normalizeFenKey(c.fen());
  if (!fenIndex.has(key)) {
    fenIndex.set(key, {
      lessonId: '',
      eco: entry.eco,
      name: entry.name,
      category: 'e4',
      note: '',
      depth: entry.moves.length,
    });
  }
}

export function recognizeOpeningByFen(fen: string): RecognizedOpening | null {
  return fenIndex.get(normalizeFenKey(fen)) ?? null;
}

export interface BookLookupResult {
  isOnBook: boolean;
  currentNote?: string;
  nextBookMoves: OpeningMoveNode[];
}

/**
 * Walk a specific OpeningLesson tree along the played SAN moves.
 */
export function lookupLessonProgress(lesson: OpeningLesson, movesSan: string[]): BookLookupResult {
  let candidates: OpeningMoveNode[] = lesson.tree;
  let currentNote: string | undefined;

  for (const san of movesSan) {
    const match = candidates.find((n) => n.san === san);
    if (!match) {
      return { isOnBook: false, nextBookMoves: [] };
    }
    currentNote = match.note;
    candidates = match.children ?? [];
  }

  return {
    isOnBook: true,
    currentNote,
    nextBookMoves: candidates,
  };
}

/**
 * Extract the primary mainline SAN sequence for quick preview/walkthrough.
 */
export function getMainlineSequence(lesson: OpeningLesson): Array<{ san: string; note: string; tag?: string }> {
  const seq: Array<{ san: string; note: string; tag?: string }> = [];
  let nodes = lesson.tree;
  while (nodes.length > 0) {
    const pick = nodes.find((n) => n.tag === 'mainline') ?? nodes[0];
    seq.push({ san: pick.san, note: pick.note, tag: pick.tag });
    nodes = pick.children ?? [];
  }
  return seq;
}
