import type { GameReview } from "../types";

/**
 * Realistic 35-move (69-ply) mock GameReview covering all 10 move classifications.
 * Every FEN, SAN, UCI, bestMove, and engine line is verified legal with chess.js.
 */
export const SAMPLE_REVIEW: GameReview = {
  "white": {
    "name": "AlexMercer",
    "rating": 1642,
    "accuracy": 88.4,
    "gameRating": 1850,
    "counts": {
      "brilliant": 1,
      "great": 2,
      "best": 21,
      "excellent": 4,
      "good": 1,
      "book": 4,
      "inaccuracy": 1,
      "mistake": 0,
      "miss": 1,
      "blunder": 0
    }
  },
  "black": {
    "name": "ViktorK_99",
    "rating": 1628,
    "accuracy": 73.1,
    "gameRating": 1420,
    "counts": {
      "brilliant": 0,
      "great": 0,
      "best": 4,
      "excellent": 3,
      "good": 13,
      "book": 4,
      "inaccuracy": 3,
      "mistake": 4,
      "miss": 1,
      "blunder": 2
    }
  },
  "result": "1-0",
  "coachSummary": "White built a patient kingside attack in the Italian Game and broke through with a brilliant bishop sacrifice on h6, converting cleanly after Black's defensive slips.",
  "moves": [
    {
      "ply": 1,
      "san": "e4",
      "uci": "e2e4",
      "color": "w",
      "fenBefore": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      "fenAfter": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      "classification": "book",
      "evalAfter": {
        "cp": 25,
        "mate": null
      },
      "bestMoveSan": "e4",
      "bestMoveUci": "e2e4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 25,
          "mate": null,
          "san": [
            "e4",
            "Nc6",
            "a3",
            "Nf6"
          ]
        },
        {
          "rank": 2,
          "evalCp": -20,
          "mate": null,
          "san": [
            "a3",
            "Nc6",
            "b3",
            "Nf6"
          ]
        },
        {
          "rank": 3,
          "evalCp": -65,
          "mate": null,
          "san": [
            "a4",
            "Nc6",
            "b3",
            "Nf6"
          ]
        }
      ],
      "openingName": "King's Pawn Opening",
      "isKeyMoment": false
    },
    {
      "ply": 2,
      "san": "e5",
      "uci": "e7e5",
      "color": "b",
      "fenBefore": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      "fenAfter": "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      "classification": "book",
      "evalAfter": {
        "cp": 22,
        "mate": null
      },
      "bestMoveSan": "e5",
      "bestMoveUci": "e7e5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 22,
          "mate": null,
          "san": [
            "e5",
            "a3",
            "Bxa3",
            "bxa3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 67,
          "mate": null,
          "san": [
            "Nc6",
            "e5",
            "Nxe5",
            "b3"
          ]
        },
        {
          "rank": 3,
          "evalCp": 112,
          "mate": null,
          "san": [
            "Na6",
            "Bxa6",
            "bxa6",
            "a4"
          ]
        }
      ],
      "openingName": "Open Game",
      "isKeyMoment": false
    },
    {
      "ply": 3,
      "san": "Nf3",
      "uci": "g1f3",
      "color": "w",
      "fenBefore": "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      "fenAfter": "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
      "classification": "book",
      "evalAfter": {
        "cp": 28,
        "mate": null
      },
      "bestMoveSan": "Nf3",
      "bestMoveUci": "g1f3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 28,
          "mate": null,
          "san": [
            "Nf3",
            "Nc6",
            "Nxe5",
            "Nxe5"
          ]
        },
        {
          "rank": 2,
          "evalCp": -17,
          "mate": null,
          "san": [
            "a3",
            "Bxa3",
            "bxa3",
            "Qe7"
          ]
        },
        {
          "rank": 3,
          "evalCp": -62,
          "mate": null,
          "san": [
            "a4",
            "Nc6",
            "b3",
            "Qf6"
          ]
        }
      ],
      "openingName": "King's Knight Opening",
      "isKeyMoment": false
    },
    {
      "ply": 4,
      "san": "Nc6",
      "uci": "b8c6",
      "color": "b",
      "fenBefore": "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
      "fenAfter": "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
      "classification": "book",
      "evalAfter": {
        "cp": 26,
        "mate": null
      },
      "bestMoveSan": "Nc6",
      "bestMoveUci": "b8c6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 26,
          "mate": null,
          "san": [
            "Nc6",
            "Nxe5",
            "Nxe5",
            "b3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 71,
          "mate": null,
          "san": [
            "Na6",
            "Nxe5",
            "Qe7",
            "Nxd7"
          ]
        },
        {
          "rank": 3,
          "evalCp": 116,
          "mate": null,
          "san": [
            "Qe7",
            "Nxe5",
            "Qxe5",
            "b3"
          ]
        }
      ],
      "openingName": "King's Knight Opening",
      "isKeyMoment": false
    },
    {
      "ply": 5,
      "san": "Bc4",
      "uci": "f1c4",
      "color": "w",
      "fenBefore": "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
      "fenAfter": "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
      "classification": "book",
      "evalAfter": {
        "cp": 24,
        "mate": null
      },
      "bestMoveSan": "Bc4",
      "bestMoveUci": "f1c4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 24,
          "mate": null,
          "san": [
            "Bc4",
            "Rb8",
            "Bxf7+",
            "Kxf7"
          ]
        },
        {
          "rank": 2,
          "evalCp": -21,
          "mate": null,
          "san": [
            "Nd4",
            "Nxd4",
            "a4",
            "Nf3+"
          ]
        },
        {
          "rank": 3,
          "evalCp": -66,
          "mate": null,
          "san": [
            "Nxe5",
            "Nxe5",
            "a4",
            "Nf3+"
          ]
        }
      ],
      "openingName": "Italian Game",
      "isKeyMoment": false
    },
    {
      "ply": 6,
      "san": "Bc5",
      "uci": "f8c5",
      "color": "b",
      "fenBefore": "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
      "fenAfter": "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      "classification": "book",
      "evalAfter": {
        "cp": 20,
        "mate": null
      },
      "bestMoveSan": "Bc5",
      "bestMoveUci": "f8c5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 20,
          "mate": null,
          "san": [
            "Bc5",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 65,
          "mate": null,
          "san": [
            "Rb8",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 110,
          "mate": null,
          "san": [
            "Qe7",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        }
      ],
      "openingName": "Italian Game: Giuoco Piano",
      "isKeyMoment": false
    },
    {
      "ply": 7,
      "san": "c3",
      "uci": "c2c3",
      "color": "w",
      "fenBefore": "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      "fenAfter": "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq - 0 4",
      "classification": "book",
      "evalAfter": {
        "cp": 28,
        "mate": null
      },
      "bestMoveSan": "c3",
      "bestMoveUci": "c2c3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 28,
          "mate": null,
          "san": [
            "c3",
            "Bxf2+",
            "Kxf2",
            "Qh4+"
          ]
        },
        {
          "rank": 2,
          "evalCp": -17,
          "mate": null,
          "san": [
            "Bb5",
            "Bxf2+",
            "Kxf2",
            "Qh4+"
          ]
        },
        {
          "rank": 3,
          "evalCp": -62,
          "mate": null,
          "san": [
            "Ba6",
            "bxa6",
            "Nxe5",
            "Nxe5"
          ]
        }
      ],
      "openingName": "Italian Game: Giuoco Piano",
      "isKeyMoment": false
    },
    {
      "ply": 8,
      "san": "Nf6",
      "uci": "g8f6",
      "color": "b",
      "fenBefore": "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq - 0 4",
      "fenAfter": "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5",
      "classification": "book",
      "evalAfter": {
        "cp": 18,
        "mate": null
      },
      "bestMoveSan": "Nf6",
      "bestMoveUci": "g8f6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 18,
          "mate": null,
          "san": [
            "Nf6",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 63,
          "mate": null,
          "san": [
            "Rb8",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 108,
          "mate": null,
          "san": [
            "Qe7",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        }
      ],
      "openingName": "Italian Game: Giuoco Piano",
      "isKeyMoment": false
    },
    {
      "ply": 9,
      "san": "d3",
      "uci": "d2d3",
      "color": "w",
      "fenBefore": "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5",
      "fenAfter": "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R b KQkq - 0 5",
      "classification": "best",
      "evalAfter": {
        "cp": 22,
        "mate": null
      },
      "bestMoveSan": "d3",
      "bestMoveUci": "d2d3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 22,
          "mate": null,
          "san": [
            "d3",
            "Nxe4",
            "Bxf7+",
            "Kxf7"
          ]
        },
        {
          "rank": 2,
          "evalCp": -23,
          "mate": null,
          "san": [
            "Bb5",
            "Nxe4",
            "Bxc6",
            "bxc6"
          ]
        },
        {
          "rank": 3,
          "evalCp": -68,
          "mate": null,
          "san": [
            "Ba6",
            "bxa6",
            "Nxe5",
            "Nxe5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 10,
      "san": "d6",
      "uci": "d7d6",
      "color": "b",
      "fenBefore": "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R b KQkq - 0 5",
      "fenAfter": "r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R w KQkq - 0 6",
      "classification": "excellent",
      "evalAfter": {
        "cp": 24,
        "mate": null
      },
      "bestMoveSan": "a6",
      "bestMoveUci": "a7a6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 24,
          "mate": null,
          "san": [
            "a6",
            "Bxa6",
            "Rxa6",
            "Nxe5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 69,
          "mate": null,
          "san": [
            "Rb8",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 114,
          "mate": null,
          "san": [
            "Qe7",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 11,
      "san": "O-O",
      "uci": "e1g1",
      "color": "w",
      "fenBefore": "r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R w KQkq - 0 6",
      "fenAfter": "r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 b kq - 1 6",
      "classification": "best",
      "evalAfter": {
        "cp": 26,
        "mate": null
      },
      "bestMoveSan": "O-O",
      "bestMoveUci": "e1g1",
      "lines": [
        {
          "rank": 1,
          "evalCp": 26,
          "mate": null,
          "san": [
            "O-O",
            "Nxe4",
            "Bxf7+",
            "Kxf7"
          ]
        },
        {
          "rank": 2,
          "evalCp": -19,
          "mate": null,
          "san": [
            "Bb5",
            "Nxe4",
            "Bxc6+",
            "bxc6"
          ]
        },
        {
          "rank": 3,
          "evalCp": -64,
          "mate": null,
          "san": [
            "Ba6",
            "bxa6",
            "Nxe5",
            "Nxe5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 12,
      "san": "a6",
      "uci": "a7a6",
      "color": "b",
      "fenBefore": "r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 b kq - 1 6",
      "fenAfter": "r1bqk2r/1pp2ppp/p1np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w kq - 0 7",
      "classification": "good",
      "evalAfter": {
        "cp": 32,
        "mate": null
      },
      "bestMoveSan": "O-O",
      "bestMoveUci": "e8g8",
      "lines": [
        {
          "rank": 1,
          "evalCp": 32,
          "mate": null,
          "san": [
            "O-O",
            "Bxf7+",
            "Rxf7",
            "Nxe5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 77,
          "mate": null,
          "san": [
            "Rb8",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 122,
          "mate": null,
          "san": [
            "Bd7",
            "Bxf7+",
            "Kxf7",
            "Nxe5+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 13,
      "san": "Re1",
      "uci": "f1e1",
      "color": "w",
      "fenBefore": "r1bqk2r/1pp2ppp/p1np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w kq - 0 7",
      "fenAfter": "r1bqk2r/1pp2ppp/p1np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQR1K1 b kq - 1 7",
      "classification": "excellent",
      "evalAfter": {
        "cp": 28,
        "mate": null
      },
      "bestMoveSan": "Bb3",
      "bestMoveUci": "c4b3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 28,
          "mate": null,
          "san": [
            "Bb3",
            "Nxe4",
            "Bxf7+",
            "Kxf7"
          ]
        },
        {
          "rank": 2,
          "evalCp": -17,
          "mate": null,
          "san": [
            "Bb5",
            "axb5",
            "Nxe5",
            "Rxa2"
          ]
        },
        {
          "rank": 3,
          "evalCp": -62,
          "mate": null,
          "san": [
            "Bxa6",
            "Rxa6",
            "Nxe5",
            "Rxa2"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 14,
      "san": "Ba7",
      "uci": "c5a7",
      "color": "b",
      "fenBefore": "r1bqk2r/1pp2ppp/p1np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQR1K1 b kq - 1 7",
      "fenAfter": "r1bqk2r/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N2/PP3PPP/RNBQR1K1 w kq - 2 8",
      "classification": "best",
      "evalAfter": {
        "cp": 25,
        "mate": null
      },
      "bestMoveSan": "Ba7",
      "bestMoveUci": "c5a7",
      "lines": [
        {
          "rank": 1,
          "evalCp": 25,
          "mate": null,
          "san": [
            "Ba7",
            "Bxa6",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 70,
          "mate": null,
          "san": [
            "Rb8",
            "Bxa6",
            "bxa6",
            "Nxe5"
          ]
        },
        {
          "rank": 3,
          "evalCp": 115,
          "mate": null,
          "san": [
            "Ra7",
            "Bxa6",
            "Rxa6",
            "Nxe5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 15,
      "san": "h3",
      "uci": "h2h3",
      "color": "w",
      "fenBefore": "r1bqk2r/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N2/PP3PPP/RNBQR1K1 w kq - 2 8",
      "fenAfter": "r1bqk2r/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N1P/PP3PP1/RNBQR1K1 b kq - 0 8",
      "classification": "good",
      "evalAfter": {
        "cp": 15,
        "mate": null
      },
      "bestMoveSan": "Nbd2",
      "bestMoveUci": "b1d2",
      "lines": [
        {
          "rank": 1,
          "evalCp": 15,
          "mate": null,
          "san": [
            "Nbd2",
            "Bxf2+",
            "Kxf2",
            "Ng4+"
          ]
        },
        {
          "rank": 2,
          "evalCp": -30,
          "mate": null,
          "san": [
            "Bb5",
            "Bxf2+",
            "Kxf2",
            "axb5"
          ]
        },
        {
          "rank": 3,
          "evalCp": -75,
          "mate": null,
          "san": [
            "Bxa6",
            "Bxf2+",
            "Kxf2",
            "Rxa6"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 16,
      "san": "O-O",
      "uci": "e8g8",
      "color": "b",
      "fenBefore": "r1bqk2r/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N1P/PP3PP1/RNBQR1K1 b kq - 0 8",
      "fenAfter": "r1bq1rk1/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N1P/PP3PP1/RNBQR1K1 w - - 1 9",
      "classification": "best",
      "evalAfter": {
        "cp": 16,
        "mate": null
      },
      "bestMoveSan": "O-O",
      "bestMoveUci": "e8g8",
      "lines": [
        {
          "rank": 1,
          "evalCp": 16,
          "mate": null,
          "san": [
            "O-O",
            "Bxa6",
            "Bxh3",
            "Bxb7"
          ]
        },
        {
          "rank": 2,
          "evalCp": 61,
          "mate": null,
          "san": [
            "Rb8",
            "Bxa6",
            "Bxh3",
            "Bxb7"
          ]
        },
        {
          "rank": 3,
          "evalCp": 106,
          "mate": null,
          "san": [
            "Bd7",
            "Bxa6",
            "Bxf2+",
            "Kxf2"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 17,
      "san": "Nbd2",
      "uci": "b1d2",
      "color": "w",
      "fenBefore": "r1bq1rk1/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N1P/PP3PP1/RNBQR1K1 w - - 1 9",
      "fenAfter": "r1bq1rk1/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N1P/PP1N1PP1/R1BQR1K1 b - - 2 9",
      "classification": "excellent",
      "evalAfter": {
        "cp": 18,
        "mate": null
      },
      "bestMoveSan": "Nbd2",
      "bestMoveUci": "b1d2",
      "lines": [
        {
          "rank": 1,
          "evalCp": 18,
          "mate": null,
          "san": [
            "Nbd2",
            "Bxh3",
            "Bxa6",
            "Bxf2+"
          ]
        },
        {
          "rank": 2,
          "evalCp": -27,
          "mate": null,
          "san": [
            "Bb5",
            "Bxh3",
            "Bxa6",
            "Bxf2+"
          ]
        },
        {
          "rank": 3,
          "evalCp": -72,
          "mate": null,
          "san": [
            "Bxa6",
            "Bxh3",
            "Bxb7",
            "Bxf2+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 18,
      "san": "Be6",
      "uci": "c8e6",
      "color": "b",
      "fenBefore": "r1bq1rk1/bpp2ppp/p1np1n2/4p3/2B1P3/2PP1N1P/PP1N1PP1/R1BQR1K1 b - - 2 9",
      "fenAfter": "r2q1rk1/bpp2ppp/p1npbn2/4p3/2B1P3/2PP1N1P/PP1N1PP1/R1BQR1K1 w - - 3 10",
      "classification": "good",
      "evalAfter": {
        "cp": 24,
        "mate": null
      },
      "bestMoveSan": "h6",
      "bestMoveUci": "h7h6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 24,
          "mate": null,
          "san": [
            "h6",
            "Bxa6",
            "Bxh3",
            "Bxb7"
          ]
        },
        {
          "rank": 2,
          "evalCp": 69,
          "mate": null,
          "san": [
            "Rb8",
            "Bxa6",
            "Bxh3",
            "Bxb7"
          ]
        },
        {
          "rank": 3,
          "evalCp": 114,
          "mate": null,
          "san": [
            "Bd7",
            "Bxa6",
            "Bxf2+",
            "Kxf2"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 19,
      "san": "Bb3",
      "uci": "c4b3",
      "color": "w",
      "fenBefore": "r2q1rk1/bpp2ppp/p1npbn2/4p3/2B1P3/2PP1N1P/PP1N1PP1/R1BQR1K1 w - - 3 10",
      "fenAfter": "r2q1rk1/bpp2ppp/p1npbn2/4p3/4P3/1BPP1N1P/PP1N1PP1/R1BQR1K1 b - - 4 10",
      "classification": "best",
      "evalAfter": {
        "cp": 26,
        "mate": null
      },
      "bestMoveSan": "Bb3",
      "bestMoveUci": "c4b3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 26,
          "mate": null,
          "san": [
            "Bb3",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 2,
          "evalCp": -19,
          "mate": null,
          "san": [
            "Bb5",
            "Bxf2+",
            "Kxf2",
            "axb5"
          ]
        },
        {
          "rank": 3,
          "evalCp": -64,
          "mate": null,
          "san": [
            "Bxa6",
            "Bxf2+",
            "Kxf2",
            "Rxa6"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 20,
      "san": "Re8",
      "uci": "f8e8",
      "color": "b",
      "fenBefore": "r2q1rk1/bpp2ppp/p1npbn2/4p3/4P3/1BPP1N1P/PP1N1PP1/R1BQR1K1 b - - 4 10",
      "fenAfter": "r2qr1k1/bpp2ppp/p1npbn2/4p3/4P3/1BPP1N1P/PP1N1PP1/R1BQR1K1 w - - 5 11",
      "classification": "inaccuracy",
      "evalAfter": {
        "cp": 68,
        "mate": null
      },
      "bestMoveSan": "Bxb3",
      "bestMoveUci": "e6b3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 68,
          "mate": null,
          "san": [
            "Bxb3",
            "Nxe5",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 113,
          "mate": null,
          "san": [
            "Rb8",
            "Bxe6",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 158,
          "mate": null,
          "san": [
            "Rc8",
            "Bxe6",
            "Bxf2+",
            "Kxf2"
          ]
        }
      ],
      "coachText": "Allowing White to keep the dark-squared tension lets White coordinate toward f5. Exchanging on b3 kept equality.",
      "isKeyMoment": true
    },
    {
      "ply": 21,
      "san": "Nf1",
      "uci": "d2f1",
      "color": "w",
      "fenBefore": "r2qr1k1/bpp2ppp/p1npbn2/4p3/4P3/1BPP1N1P/PP1N1PP1/R1BQR1K1 w - - 5 11",
      "fenAfter": "r2qr1k1/bpp2ppp/p1npbn2/4p3/4P3/1BPP1N1P/PP3PP1/R1BQRNK1 b - - 6 11",
      "classification": "best",
      "evalAfter": {
        "cp": 74,
        "mate": null
      },
      "bestMoveSan": "Nf1",
      "bestMoveUci": "d2f1",
      "lines": [
        {
          "rank": 1,
          "evalCp": 74,
          "mate": null,
          "san": [
            "Nf1",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 29,
          "mate": null,
          "san": [
            "Ba4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 3,
          "evalCp": -16,
          "mate": null,
          "san": [
            "Bc4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 22,
      "san": "h6",
      "uci": "h7h6",
      "color": "b",
      "fenBefore": "r2qr1k1/bpp2ppp/p1npbn2/4p3/4P3/1BPP1N1P/PP3PP1/R1BQRNK1 b - - 6 11",
      "fenAfter": "r2qr1k1/bpp2pp1/p1npbn1p/4p3/4P3/1BPP1N1P/PP3PP1/R1BQRNK1 w - - 0 12",
      "classification": "good",
      "evalAfter": {
        "cp": 78,
        "mate": null
      },
      "bestMoveSan": "d5",
      "bestMoveUci": "d6d5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 78,
          "mate": null,
          "san": [
            "d5",
            "exd5",
            "Qxd5",
            "Bxd5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 123,
          "mate": null,
          "san": [
            "Rb8",
            "Bxe6",
            "Rxe6",
            "Nxe5"
          ]
        },
        {
          "rank": 3,
          "evalCp": 168,
          "mate": null,
          "san": [
            "Rc8",
            "Bxe6",
            "Rxe6",
            "Nxe5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 23,
      "san": "Ng3",
      "uci": "f1g3",
      "color": "w",
      "fenBefore": "r2qr1k1/bpp2pp1/p1npbn1p/4p3/4P3/1BPP1N1P/PP3PP1/R1BQRNK1 w - - 0 12",
      "fenAfter": "r2qr1k1/bpp2pp1/p1npbn1p/4p3/4P3/1BPP1NNP/PP3PP1/R1BQR1K1 b - - 1 12",
      "classification": "best",
      "evalAfter": {
        "cp": 82,
        "mate": null
      },
      "bestMoveSan": "Ng3",
      "bestMoveUci": "f1g3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 82,
          "mate": null,
          "san": [
            "Ng3",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 37,
          "mate": null,
          "san": [
            "Ba4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 3,
          "evalCp": -8,
          "mate": null,
          "san": [
            "Bc4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 24,
      "san": "Qd7",
      "uci": "d8d7",
      "color": "b",
      "fenBefore": "r2qr1k1/bpp2pp1/p1npbn1p/4p3/4P3/1BPP1NNP/PP3PP1/R1BQR1K1 b - - 1 12",
      "fenAfter": "r3r1k1/bppq1pp1/p1npbn1p/4p3/4P3/1BPP1NNP/PP3PP1/R1BQR1K1 w - - 2 13",
      "classification": "inaccuracy",
      "evalAfter": {
        "cp": 128,
        "mate": null
      },
      "bestMoveSan": "d5",
      "bestMoveUci": "d6d5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 128,
          "mate": null,
          "san": [
            "d5",
            "exd5",
            "Qxd5",
            "Bxd5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 173,
          "mate": null,
          "san": [
            "Rb8",
            "Bxe6",
            "Rxe6",
            "Nxe5"
          ]
        },
        {
          "rank": 3,
          "evalCp": 218,
          "mate": null,
          "san": [
            "Rc8",
            "Bxe6",
            "Rxe6",
            "Nxe5"
          ]
        }
      ],
      "coachText": "Passive queen placement gives White a free hand on the kingside. Striking in the center with d5 was stronger.",
      "isKeyMoment": true
    },
    {
      "ply": 25,
      "san": "Nh4",
      "uci": "f3h4",
      "color": "w",
      "fenBefore": "r3r1k1/bppq1pp1/p1npbn1p/4p3/4P3/1BPP1NNP/PP3PP1/R1BQR1K1 w - - 2 13",
      "fenAfter": "r3r1k1/bppq1pp1/p1npbn1p/4p3/4P2N/1BPP2NP/PP3PP1/R1BQR1K1 b - - 3 13",
      "classification": "excellent",
      "evalAfter": {
        "cp": 118,
        "mate": null
      },
      "bestMoveSan": "Nh4",
      "bestMoveUci": "f3h4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 118,
          "mate": null,
          "san": [
            "Nh4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 73,
          "mate": null,
          "san": [
            "Ba4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 3,
          "evalCp": 28,
          "mate": null,
          "san": [
            "Bc4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 26,
      "san": "Kh7",
      "uci": "g8h7",
      "color": "b",
      "fenBefore": "r3r1k1/bppq1pp1/p1npbn1p/4p3/4P2N/1BPP2NP/PP3PP1/R1BQR1K1 b - - 3 13",
      "fenAfter": "r3r3/bppq1ppk/p1npbn1p/4p3/4P2N/1BPP2NP/PP3PP1/R1BQR1K1 w - - 4 14",
      "classification": "mistake",
      "evalAfter": {
        "cp": 245,
        "mate": null
      },
      "bestMoveSan": "Ne7",
      "bestMoveUci": "c6e7",
      "lines": [
        {
          "rank": 1,
          "evalCp": 245,
          "mate": null,
          "san": [
            "Ne7",
            "Bxe6",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 290,
          "mate": null,
          "san": [
            "Rab8",
            "Bxe6",
            "Rxe6",
            "Bxh6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 335,
          "mate": null,
          "san": [
            "Rac8",
            "Bxe6",
            "Rxe6",
            "Bxh6"
          ]
        }
      ],
      "coachText": "Tucking the king to h7 leaves the f6-knight overloaded and invites sacrifices on f5 and h6.",
      "isKeyMoment": true
    },
    {
      "ply": 27,
      "san": "Qf3",
      "uci": "d1f3",
      "color": "w",
      "fenBefore": "r3r3/bppq1ppk/p1npbn1p/4p3/4P2N/1BPP2NP/PP3PP1/R1BQR1K1 w - - 4 14",
      "fenAfter": "r3r3/bppq1ppk/p1npbn1p/4p3/4P2N/1BPP1QNP/PP3PP1/R1B1R1K1 b - - 5 14",
      "classification": "miss",
      "evalAfter": {
        "cp": 92,
        "mate": null
      },
      "bestMoveSan": "Bxe6",
      "bestMoveUci": "b3e6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 92,
          "mate": null,
          "san": [
            "Bxe6",
            "Rxe6",
            "Bxh6",
            "Bxf2+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 47,
          "mate": null,
          "san": [
            "Nhf5",
            "Bxf2+",
            "Kxf2",
            "Bxf5"
          ]
        },
        {
          "rank": 3,
          "evalCp": 2,
          "mate": null,
          "san": [
            "Ng6",
            "Bxf2+",
            "Kxf2",
            "fxg6"
          ]
        }
      ],
      "coachText": "You missed Bxe6! After fxe6, Ngf5 breaks open the king's shelter with decisive force.",
      "isKeyMoment": true
    },
    {
      "ply": 28,
      "san": "Ng8",
      "uci": "f6g8",
      "color": "b",
      "fenBefore": "r3r3/bppq1ppk/p1npbn1p/4p3/4P2N/1BPP1QNP/PP3PP1/R1B1R1K1 b - - 5 14",
      "fenAfter": "r3r1n1/bppq1ppk/p1npb2p/4p3/4P2N/1BPP1QNP/PP3PP1/R1B1R1K1 w - - 6 15",
      "classification": "mistake",
      "evalAfter": {
        "cp": 210,
        "mate": null
      },
      "bestMoveSan": "Ne7",
      "bestMoveUci": "c6e7",
      "lines": [
        {
          "rank": 1,
          "evalCp": 210,
          "mate": null,
          "san": [
            "Ne7",
            "Bxe6",
            "Bxf2+",
            "Qxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 255,
          "mate": null,
          "san": [
            "Rab8",
            "Bxe6",
            "Rxe6",
            "Qf5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 300,
          "mate": null,
          "san": [
            "Rac8",
            "Bxe6",
            "Rxe6",
            "Qf5+"
          ]
        }
      ],
      "coachText": "Retreating the knight to g8 surrenders too much space and disconnects your rooks.",
      "isKeyMoment": true
    },
    {
      "ply": 29,
      "san": "Nhf5",
      "uci": "h4f5",
      "color": "w",
      "fenBefore": "r3r1n1/bppq1ppk/p1npb2p/4p3/4P2N/1BPP1QNP/PP3PP1/R1B1R1K1 w - - 6 15",
      "fenAfter": "r3r1n1/bppq1ppk/p1npb2p/4pN2/4P3/1BPP1QNP/PP3PP1/R1B1R1K1 b - - 7 15",
      "classification": "best",
      "evalAfter": {
        "cp": 225,
        "mate": null
      },
      "bestMoveSan": "Nhf5",
      "bestMoveUci": "h4f5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 225,
          "mate": null,
          "san": [
            "Nhf5",
            "Bxf2+",
            "Qxf2",
            "Bxf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 180,
          "mate": null,
          "san": [
            "Ng6",
            "Bxf2+",
            "Qxf2",
            "fxg6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 135,
          "mate": null,
          "san": [
            "Ba4",
            "Bxf2+",
            "Qxf2",
            "Bxh3"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 30,
      "san": "g6",
      "uci": "g7g6",
      "color": "b",
      "fenBefore": "r3r1n1/bppq1ppk/p1npb2p/4pN2/4P3/1BPP1QNP/PP3PP1/R1B1R1K1 b - - 7 15",
      "fenAfter": "r3r1n1/bppq1p1k/p1npb1pp/4pN2/4P3/1BPP1QNP/PP3PP1/R1B1R1K1 w - - 0 16",
      "classification": "blunder",
      "evalAfter": {
        "cp": 580,
        "mate": null
      },
      "bestMoveSan": "Bxb3",
      "bestMoveUci": "e6b3",
      "lines": [
        {
          "rank": 1,
          "evalCp": 580,
          "mate": null,
          "san": [
            "Bxb3",
            "Nxd6",
            "Bxf2+",
            "Qxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 625,
          "mate": null,
          "san": [
            "Rab8",
            "Nxd6",
            "Bxf2+",
            "Qxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 670,
          "mate": null,
          "san": [
            "Rac8",
            "Nxd6",
            "Bxf2+",
            "Qxf2"
          ]
        }
      ],
      "coachText": "Pushing g6 fatally weakens the dark squares around your king and walks straight into a sacrifice on h6.",
      "isKeyMoment": true
    },
    {
      "ply": 31,
      "san": "Bxh6",
      "uci": "c1h6",
      "color": "w",
      "fenBefore": "r3r1n1/bppq1p1k/p1npb1pp/4pN2/4P3/1BPP1QNP/PP3PP1/R1B1R1K1 w - - 0 16",
      "fenAfter": "r3r1n1/bppq1p1k/p1npb1pB/4pN2/4P3/1BPP1QNP/PP3PP1/R3R1K1 b - - 0 16",
      "classification": "brilliant",
      "evalAfter": {
        "cp": 615,
        "mate": null
      },
      "bestMoveSan": "Bxh6",
      "bestMoveUci": "c1h6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 615,
          "mate": null,
          "san": [
            "Bxh6",
            "Nxh6",
            "Nxd6",
            "Bxf2+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 570,
          "mate": null,
          "san": [
            "Nxd6",
            "Bxf2+",
            "Qxf2",
            "cxd6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 525,
          "mate": null,
          "san": [
            "Ne7",
            "Rxe7",
            "Bxe6",
            "Bxf2+"
          ]
        }
      ],
      "coachText": "Brilliant sacrifice! Giving up the bishop shatters Black's king shelter and rips open the h-file.",
      "isKeyMoment": true
    },
    {
      "ply": 32,
      "san": "Nxh6",
      "uci": "g8h6",
      "color": "b",
      "fenBefore": "r3r1n1/bppq1p1k/p1npb1pB/4pN2/4P3/1BPP1QNP/PP3PP1/R3R1K1 b - - 0 16",
      "fenAfter": "r3r3/bppq1p1k/p1npb1pn/4pN2/4P3/1BPP1QNP/PP3PP1/R3R1K1 w - - 0 17",
      "classification": "good",
      "evalAfter": {
        "cp": 620,
        "mate": null
      },
      "bestMoveSan": "gxf5",
      "bestMoveUci": "g6f5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 620,
          "mate": null,
          "san": [
            "gxf5",
            "exf5",
            "Nxh6",
            "fxe6"
          ]
        },
        {
          "rank": 2,
          "evalCp": 665,
          "mate": null,
          "san": [
            "Rab8",
            "Nxd6",
            "Nxh6",
            "Nxb7"
          ]
        },
        {
          "rank": 3,
          "evalCp": 710,
          "mate": null,
          "san": [
            "Rac8",
            "Nxd6",
            "Nxh6",
            "Nxb7"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 33,
      "san": "Nxh6",
      "uci": "f5h6",
      "color": "w",
      "fenBefore": "r3r3/bppq1p1k/p1npb1pn/4pN2/4P3/1BPP1QNP/PP3PP1/R3R1K1 w - - 0 17",
      "fenAfter": "r3r3/bppq1p1k/p1npb1pN/4p3/4P3/1BPP1QNP/PP3PP1/R3R1K1 b - - 0 17",
      "classification": "best",
      "evalAfter": {
        "cp": 635,
        "mate": null
      },
      "bestMoveSan": "Nxh6",
      "bestMoveUci": "f5h6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 635,
          "mate": null,
          "san": [
            "Nxh6",
            "Bxf2+",
            "Qxf2",
            "Kxh6"
          ]
        },
        {
          "rank": 2,
          "evalCp": 590,
          "mate": null,
          "san": [
            "Nxd6",
            "Bxf2+",
            "Qxf2",
            "cxd6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 545,
          "mate": null,
          "san": [
            "Ne7",
            "Rxe7",
            "Bxe6",
            "Bxf2+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 34,
      "san": "Kxh6",
      "uci": "h7h6",
      "color": "b",
      "fenBefore": "r3r3/bppq1p1k/p1npb1pN/4p3/4P3/1BPP1QNP/PP3PP1/R3R1K1 b - - 0 17",
      "fenAfter": "r3r3/bppq1p2/p1npb1pk/4p3/4P3/1BPP1QNP/PP3PP1/R3R1K1 w - - 0 18",
      "classification": "excellent",
      "evalAfter": {
        "cp": 640,
        "mate": null
      },
      "bestMoveSan": "Qe7",
      "bestMoveUci": "d7e7",
      "lines": [
        {
          "rank": 1,
          "evalCp": 640,
          "mate": null,
          "san": [
            "Qe7",
            "Nxf7",
            "Bxf2+",
            "Qxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 685,
          "mate": null,
          "san": [
            "Rab8",
            "Nxf7",
            "Bxf2+",
            "Qxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 730,
          "mate": null,
          "san": [
            "Rac8",
            "Nxf7",
            "Bxf2+",
            "Qxf2"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 35,
      "san": "Nf5+",
      "uci": "g3f5",
      "color": "w",
      "fenBefore": "r3r3/bppq1p2/p1npb1pk/4p3/4P3/1BPP1QNP/PP3PP1/R3R1K1 w - - 0 18",
      "fenAfter": "r3r3/bppq1p2/p1npb1pk/4pN2/4P3/1BPP1Q1P/PP3PP1/R3R1K1 b - - 1 18",
      "classification": "great",
      "evalAfter": {
        "cp": 660,
        "mate": null
      },
      "bestMoveSan": "Nf5+",
      "bestMoveUci": "g3f5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 660,
          "mate": null,
          "san": [
            "Nf5+",
            "Bxf5",
            "exf5",
            "Bxf2+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 615,
          "mate": null,
          "san": [
            "Ba4",
            "Bxf2+",
            "Qxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 3,
          "evalCp": 570,
          "mate": null,
          "san": [
            "Bc4",
            "Bxf2+",
            "Qxf2",
            "Bxh3"
          ]
        }
      ],
      "coachText": "Great! The only move that keeps the attack at full speed, exploiting the pin on the g6-pawn.",
      "isKeyMoment": true
    },
    {
      "ply": 36,
      "san": "Kh7",
      "uci": "h6h7",
      "color": "b",
      "fenBefore": "r3r3/bppq1p2/p1npb1pk/4pN2/4P3/1BPP1Q1P/PP3PP1/R3R1K1 b - - 1 18",
      "fenAfter": "r3r3/bppq1p1k/p1npb1p1/4pN2/4P3/1BPP1Q1P/PP3PP1/R3R1K1 w - - 2 19",
      "classification": "mistake",
      "evalAfter": {
        "cp": 890,
        "mate": null
      },
      "bestMoveSan": "Bxf5",
      "bestMoveUci": "e6f5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 890,
          "mate": null,
          "san": [
            "Bxf5",
            "exf5",
            "Bxf2+",
            "Qxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 935,
          "mate": null,
          "san": [
            "gxf5",
            "exf5",
            "Bxf2+",
            "Qxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 980,
          "mate": null,
          "san": [
            "Kh7",
            "Nxd6",
            "Bxf2+",
            "Qxf2"
          ]
        }
      ],
      "coachText": "Declining the knight lets White's queen swing into g4 with a decisive kingside storm.",
      "isKeyMoment": true
    },
    {
      "ply": 37,
      "san": "Qg4",
      "uci": "f3g4",
      "color": "w",
      "fenBefore": "r3r3/bppq1p1k/p1npb1p1/4pN2/4P3/1BPP1Q1P/PP3PP1/R3R1K1 w - - 2 19",
      "fenAfter": "r3r3/bppq1p1k/p1npb1p1/4pN2/4P1Q1/1BPP3P/PP3PP1/R3R1K1 b - - 3 19",
      "classification": "best",
      "evalAfter": {
        "cp": 910,
        "mate": null
      },
      "bestMoveSan": "Qg4",
      "bestMoveUci": "f3g4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 910,
          "mate": null,
          "san": [
            "Qg4",
            "Bxf2+",
            "Kxf2",
            "Bxf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 865,
          "mate": null,
          "san": [
            "Nxd6",
            "Bxf2+",
            "Qxf2",
            "cxd6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 820,
          "mate": null,
          "san": [
            "Ne7",
            "Rxe7",
            "Bxe6",
            "Bxf2+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 38,
      "san": "Qd8",
      "uci": "d7d8",
      "color": "b",
      "fenBefore": "r3r3/bppq1p1k/p1npb1p1/4pN2/4P1Q1/1BPP3P/PP3PP1/R3R1K1 b - - 3 19",
      "fenAfter": "r2qr3/bpp2p1k/p1npb1p1/4pN2/4P1Q1/1BPP3P/PP3PP1/R3R1K1 w - - 4 20",
      "classification": "good",
      "evalAfter": {
        "cp": 940,
        "mate": null
      },
      "bestMoveSan": "Bxf5",
      "bestMoveUci": "e6f5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 940,
          "mate": null,
          "san": [
            "Bxf5",
            "exf5",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 985,
          "mate": null,
          "san": [
            "Rab8",
            "Nxd6",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1030,
          "mate": null,
          "san": [
            "Rac8",
            "Nxd6",
            "Bxf2+",
            "Kxf2"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 39,
      "san": "Qh4+",
      "uci": "g4h4",
      "color": "w",
      "fenBefore": "r2qr3/bpp2p1k/p1npb1p1/4pN2/4P1Q1/1BPP3P/PP3PP1/R3R1K1 w - - 4 20",
      "fenAfter": "r2qr3/bpp2p1k/p1npb1p1/4pN2/4P2Q/1BPP3P/PP3PP1/R3R1K1 b - - 5 20",
      "classification": "inaccuracy",
      "evalAfter": {
        "cp": 520,
        "mate": null
      },
      "bestMoveSan": "Rad1",
      "bestMoveUci": "a1d1",
      "lines": [
        {
          "rank": 1,
          "evalCp": 520,
          "mate": null,
          "san": [
            "Rad1",
            "Bxf2+",
            "Kxf2",
            "Qh4+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 475,
          "mate": null,
          "san": [
            "Nxd6",
            "Qxd6",
            "Qxe6",
            "Rxe6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 430,
          "mate": null,
          "san": [
            "Ne7",
            "Qxe7",
            "Qxe6",
            "Bxf2+"
          ]
        }
      ],
      "coachText": "Offering a queen trade on h4 lets Black relieve the mating pressure on the kingside, though White stays winning.",
      "isKeyMoment": true
    },
    {
      "ply": 40,
      "san": "Qxh4",
      "uci": "d8h4",
      "color": "b",
      "fenBefore": "r2qr3/bpp2p1k/p1npb1p1/4pN2/4P2Q/1BPP3P/PP3PP1/R3R1K1 b - - 5 20",
      "fenAfter": "r3r3/bpp2p1k/p1npb1p1/4pN2/4P2q/1BPP3P/PP3PP1/R3R1K1 w - - 0 21",
      "classification": "best",
      "evalAfter": {
        "cp": 510,
        "mate": null
      },
      "bestMoveSan": "Qxh4",
      "bestMoveUci": "d8h4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 510,
          "mate": null,
          "san": [
            "Qxh4",
            "Nxd6",
            "Bxf2+",
            "Kf1"
          ]
        },
        {
          "rank": 2,
          "evalCp": 555,
          "mate": null,
          "san": [
            "Kg8",
            "Nxd6",
            "Qxh4",
            "Nxb7"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 41,
      "san": "Nxh4",
      "uci": "f5h4",
      "color": "w",
      "fenBefore": "r3r3/bpp2p1k/p1npb1p1/4pN2/4P2q/1BPP3P/PP3PP1/R3R1K1 w - - 0 21",
      "fenAfter": "r3r3/bpp2p1k/p1npb1p1/4p3/4P2N/1BPP3P/PP3PP1/R3R1K1 b - - 0 21",
      "classification": "best",
      "evalAfter": {
        "cp": 515,
        "mate": null
      },
      "bestMoveSan": "Nxh4",
      "bestMoveUci": "f5h4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 515,
          "mate": null,
          "san": [
            "Nxh4",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 470,
          "mate": null,
          "san": [
            "Nxd6",
            "Bxf2+",
            "Kh1",
            "cxd6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 425,
          "mate": null,
          "san": [
            "Ne7",
            "Rxe7",
            "Bxe6",
            "Bxf2+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 42,
      "san": "Kg7",
      "uci": "h7g7",
      "color": "b",
      "fenBefore": "r3r3/bpp2p1k/p1npb1p1/4p3/4P2N/1BPP3P/PP3PP1/R3R1K1 b - - 0 21",
      "fenAfter": "r3r3/bpp2pk1/p1npb1p1/4p3/4P2N/1BPP3P/PP3PP1/R3R1K1 w - - 1 22",
      "classification": "best",
      "evalAfter": {
        "cp": 520,
        "mate": null
      },
      "bestMoveSan": "Kg7",
      "bestMoveUci": "h7g7",
      "lines": [
        {
          "rank": 1,
          "evalCp": 520,
          "mate": null,
          "san": [
            "Kg7",
            "Nf5+",
            "Bxf5",
            "exf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 565,
          "mate": null,
          "san": [
            "Rab8",
            "Nxg6",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 610,
          "mate": null,
          "san": [
            "Rac8",
            "Nxg6",
            "Bxf2+",
            "Kxf2"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 43,
      "san": "Bxe6",
      "uci": "b3e6",
      "color": "w",
      "fenBefore": "r3r3/bpp2pk1/p1npb1p1/4p3/4P2N/1BPP3P/PP3PP1/R3R1K1 w - - 1 22",
      "fenAfter": "r3r3/bpp2pk1/p1npB1p1/4p3/4P2N/2PP3P/PP3PP1/R3R1K1 b - - 0 22",
      "classification": "excellent",
      "evalAfter": {
        "cp": 530,
        "mate": null
      },
      "bestMoveSan": "Rad1",
      "bestMoveUci": "a1d1",
      "lines": [
        {
          "rank": 1,
          "evalCp": 530,
          "mate": null,
          "san": [
            "Rad1",
            "Bxf2+",
            "Kxf2",
            "Bxh3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 485,
          "mate": null,
          "san": [
            "Nf5+",
            "Bxf5",
            "exf5",
            "Bxf2+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 440,
          "mate": null,
          "san": [
            "Nxg6",
            "Bxf2+",
            "Kxf2",
            "fxg6"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 44,
      "san": "Rxe6",
      "uci": "e8e6",
      "color": "b",
      "fenBefore": "r3r3/bpp2pk1/p1npB1p1/4p3/4P2N/2PP3P/PP3PP1/R3R1K1 b - - 0 22",
      "fenAfter": "r7/bpp2pk1/p1npr1p1/4p3/4P2N/2PP3P/PP3PP1/R3R1K1 w - - 0 23",
      "classification": "good",
      "evalAfter": {
        "cp": 545,
        "mate": null
      },
      "bestMoveSan": "fxe6",
      "bestMoveUci": "f7e6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 545,
          "mate": null,
          "san": [
            "fxe6",
            "Nf5+",
            "exf5",
            "exf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 590,
          "mate": null,
          "san": [
            "Rab8",
            "Bxf7",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 635,
          "mate": null,
          "san": [
            "Rac8",
            "Bxc8",
            "Rxc8",
            "Nf5+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 45,
      "san": "d4",
      "uci": "d3d4",
      "color": "w",
      "fenBefore": "r7/bpp2pk1/p1npr1p1/4p3/4P2N/2PP3P/PP3PP1/R3R1K1 w - - 0 23",
      "fenAfter": "r7/bpp2pk1/p1npr1p1/4p3/3PP2N/2P4P/PP3PP1/R3R1K1 b - - 0 23",
      "classification": "best",
      "evalAfter": {
        "cp": 560,
        "mate": null
      },
      "bestMoveSan": "d4",
      "bestMoveUci": "d3d4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 560,
          "mate": null,
          "san": [
            "d4",
            "Bxd4",
            "Nf5+",
            "gxf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 515,
          "mate": null,
          "san": [
            "Nf5+",
            "gxf5",
            "exf5",
            "Bxf2+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 470,
          "mate": null,
          "san": [
            "Nxg6",
            "Bxf2+",
            "Kxf2",
            "fxg6"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 46,
      "san": "exd4",
      "uci": "e5d4",
      "color": "b",
      "fenBefore": "r7/bpp2pk1/p1npr1p1/4p3/3PP2N/2P4P/PP3PP1/R3R1K1 b - - 0 23",
      "fenAfter": "r7/bpp2pk1/p1npr1p1/8/3pP2N/2P4P/PP3PP1/R3R1K1 w - - 0 24",
      "classification": "good",
      "evalAfter": {
        "cp": 575,
        "mate": null
      },
      "bestMoveSan": "Bb6",
      "bestMoveUci": "a7b6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 575,
          "mate": null,
          "san": [
            "Bb6",
            "dxe5",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 2,
          "evalCp": 620,
          "mate": null,
          "san": [
            "Rb8",
            "dxe5",
            "Bxf2+",
            "Kxf2"
          ]
        },
        {
          "rank": 3,
          "evalCp": 665,
          "mate": null,
          "san": [
            "Rc8",
            "dxe5",
            "Bxf2+",
            "Kxf2"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 47,
      "san": "cxd4",
      "uci": "c3d4",
      "color": "w",
      "fenBefore": "r7/bpp2pk1/p1npr1p1/8/3pP2N/2P4P/PP3PP1/R3R1K1 w - - 0 24",
      "fenAfter": "r7/bpp2pk1/p1npr1p1/8/3PP2N/7P/PP3PP1/R3R1K1 b - - 0 24",
      "classification": "best",
      "evalAfter": {
        "cp": 580,
        "mate": null
      },
      "bestMoveSan": "cxd4",
      "bestMoveUci": "c3d4",
      "lines": [
        {
          "rank": 1,
          "evalCp": 580,
          "mate": null,
          "san": [
            "cxd4",
            "Bxd4",
            "Nf5+",
            "gxf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 535,
          "mate": null,
          "san": [
            "e5",
            "Nxe5",
            "Nf5+",
            "gxf5"
          ]
        },
        {
          "rank": 3,
          "evalCp": 490,
          "mate": null,
          "san": [
            "Nf5+",
            "gxf5",
            "exf5",
            "Rxe1+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 48,
      "san": "Bb6",
      "uci": "a7b6",
      "color": "b",
      "fenBefore": "r7/bpp2pk1/p1npr1p1/8/3PP2N/7P/PP3PP1/R3R1K1 b - - 0 24",
      "fenAfter": "r7/1pp2pk1/pbnpr1p1/8/3PP2N/7P/PP3PP1/R3R1K1 w - - 1 25",
      "classification": "excellent",
      "evalAfter": {
        "cp": 585,
        "mate": null
      },
      "bestMoveSan": "Bb6",
      "bestMoveUci": "a7b6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 585,
          "mate": null,
          "san": [
            "Bb6",
            "Nf5+",
            "gxf5",
            "exf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 630,
          "mate": null,
          "san": [
            "Rb8",
            "Nf5+",
            "gxf5",
            "exf5"
          ]
        },
        {
          "rank": 3,
          "evalCp": 675,
          "mate": null,
          "san": [
            "Rc8",
            "Nf5+",
            "gxf5",
            "exf5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 49,
      "san": "Rad1",
      "uci": "a1d1",
      "color": "w",
      "fenBefore": "r7/1pp2pk1/pbnpr1p1/8/3PP2N/7P/PP3PP1/R3R1K1 w - - 1 25",
      "fenAfter": "r7/1pp2pk1/pbnpr1p1/8/3PP2N/7P/PP3PP1/3RR1K1 b - - 2 25",
      "classification": "best",
      "evalAfter": {
        "cp": 595,
        "mate": null
      },
      "bestMoveSan": "Rad1",
      "bestMoveUci": "a1d1",
      "lines": [
        {
          "rank": 1,
          "evalCp": 595,
          "mate": null,
          "san": [
            "Rad1",
            "Bxd4",
            "Nf5+",
            "gxf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 550,
          "mate": null,
          "san": [
            "d5",
            "Bxf2+",
            "Kxf2",
            "Rf6+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 505,
          "mate": null,
          "san": [
            "e5",
            "Bxd4",
            "exd6",
            "cxd6"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 50,
      "san": "Rae8",
      "uci": "a8e8",
      "color": "b",
      "fenBefore": "r7/1pp2pk1/pbnpr1p1/8/3PP2N/7P/PP3PP1/3RR1K1 b - - 2 25",
      "fenAfter": "4r3/1pp2pk1/pbnpr1p1/8/3PP2N/7P/PP3PP1/3RR1K1 w - - 3 26",
      "classification": "good",
      "evalAfter": {
        "cp": 610,
        "mate": null
      },
      "bestMoveSan": "Kf6",
      "bestMoveUci": "g7f6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 610,
          "mate": null,
          "san": [
            "Kf6",
            "e5+",
            "Nxe5",
            "dxe5+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 655,
          "mate": null,
          "san": [
            "Rb8",
            "Nf5+",
            "gxf5",
            "exf5"
          ]
        },
        {
          "rank": 3,
          "evalCp": 700,
          "mate": null,
          "san": [
            "Rc8",
            "Nf5+",
            "gxf5",
            "exf5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 51,
      "san": "d5",
      "uci": "d4d5",
      "color": "w",
      "fenBefore": "4r3/1pp2pk1/pbnpr1p1/8/3PP2N/7P/PP3PP1/3RR1K1 w - - 3 26",
      "fenAfter": "4r3/1pp2pk1/pbnpr1p1/3P4/4P2N/7P/PP3PP1/3RR1K1 b - - 0 26",
      "classification": "great",
      "evalAfter": {
        "cp": 680,
        "mate": null
      },
      "bestMoveSan": "d5",
      "bestMoveUci": "d4d5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 680,
          "mate": null,
          "san": [
            "d5",
            "Bxf2+",
            "Kxf2",
            "Rf6+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 635,
          "mate": null,
          "san": [
            "e5",
            "Bxd4",
            "exd6",
            "cxd6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 590,
          "mate": null,
          "san": [
            "Nf5+",
            "gxf5",
            "exf5",
            "Bxd4"
          ]
        }
      ],
      "isKeyMoment": true
    },
    {
      "ply": 52,
      "san": "Rf6",
      "uci": "e6f6",
      "color": "b",
      "fenBefore": "4r3/1pp2pk1/pbnpr1p1/3P4/4P2N/7P/PP3PP1/3RR1K1 b - - 0 26",
      "fenAfter": "4r3/1pp2pk1/pbnp1rp1/3P4/4P2N/7P/PP3PP1/3RR1K1 w - - 1 27",
      "classification": "blunder",
      "evalAfter": {
        "cp": 1020,
        "mate": null
      },
      "bestMoveSan": "R6e7",
      "bestMoveUci": "e6e7",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1020,
          "mate": null,
          "san": [
            "R6e7",
            "dxc6",
            "bxc6",
            "Nf5+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1065,
          "mate": null,
          "san": [
            "Rf8",
            "dxc6",
            "bxc6",
            "Nf5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1110,
          "mate": null,
          "san": [
            "Rg8",
            "dxc6",
            "bxc6",
            "Nf5+"
          ]
        }
      ],
      "coachText": "Rf6 walks into a tactical collapse, leaving the c6-knight and f-file vulnerable to White's central breakthrough.",
      "isKeyMoment": true
    },
    {
      "ply": 53,
      "san": "dxc6",
      "uci": "d5c6",
      "color": "w",
      "fenBefore": "4r3/1pp2pk1/pbnp1rp1/3P4/4P2N/7P/PP3PP1/3RR1K1 w - - 1 27",
      "fenAfter": "4r3/1pp2pk1/pbPp1rp1/8/4P2N/7P/PP3PP1/3RR1K1 b - - 0 27",
      "classification": "best",
      "evalAfter": {
        "cp": 1050,
        "mate": null
      },
      "bestMoveSan": "dxc6",
      "bestMoveUci": "d5c6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1050,
          "mate": null,
          "san": [
            "dxc6",
            "Rxe4",
            "cxb7",
            "Bxf2+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1005,
          "mate": null,
          "san": [
            "e5",
            "Rxe5",
            "dxc6",
            "bxc6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 960,
          "mate": null,
          "san": [
            "Nf5+",
            "Rxf5",
            "dxc6",
            "Rxe4"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 54,
      "san": "bxc6",
      "uci": "b7c6",
      "color": "b",
      "fenBefore": "4r3/1pp2pk1/pbPp1rp1/8/4P2N/7P/PP3PP1/3RR1K1 b - - 0 27",
      "fenAfter": "4r3/2p2pk1/pbpp1rp1/8/4P2N/7P/PP3PP1/3RR1K1 w - - 0 28",
      "classification": "good",
      "evalAfter": {
        "cp": 1080,
        "mate": null
      },
      "bestMoveSan": "Bxf2+",
      "bestMoveUci": "b6f2",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1080,
          "mate": null,
          "san": [
            "Bxf2+",
            "Kh2",
            "Rxe4",
            "cxb7"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1125,
          "mate": null,
          "san": [
            "Rf8",
            "cxb7",
            "Bxf2+",
            "Kf1"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1170,
          "mate": null,
          "san": [
            "Rg8",
            "cxb7",
            "Bxf2+",
            "Kf1"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 55,
      "san": "e5",
      "uci": "e4e5",
      "color": "w",
      "fenBefore": "4r3/2p2pk1/pbpp1rp1/8/4P2N/7P/PP3PP1/3RR1K1 w - - 0 28",
      "fenAfter": "4r3/2p2pk1/pbpp1rp1/4P3/7N/7P/PP3PP1/3RR1K1 b - - 0 28",
      "classification": "best",
      "evalAfter": {
        "cp": 1120,
        "mate": null
      },
      "bestMoveSan": "e5",
      "bestMoveUci": "e4e5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1120,
          "mate": null,
          "san": [
            "e5",
            "Rxe5",
            "Nf5+",
            "Rfxf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1075,
          "mate": null,
          "san": [
            "Nf5+",
            "Rxf5",
            "exf5",
            "Rxe1+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1030,
          "mate": null,
          "san": [
            "Nxg6",
            "Rxe4",
            "Rxd6",
            "cxd6"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 56,
      "san": "Rfe6",
      "uci": "f6e6",
      "color": "b",
      "fenBefore": "4r3/2p2pk1/pbpp1rp1/4P3/7N/7P/PP3PP1/3RR1K1 b - - 0 28",
      "fenAfter": "4r3/2p2pk1/pbppr1p1/4P3/7N/7P/PP3PP1/3RR1K1 w - - 1 29",
      "classification": "mistake",
      "evalAfter": {
        "cp": 1240,
        "mate": null
      },
      "bestMoveSan": "dxe5",
      "bestMoveUci": "d6e5",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1240,
          "mate": null,
          "san": [
            "dxe5",
            "Nf5+",
            "Rxf5",
            "Rxe5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1285,
          "mate": null,
          "san": [
            "Rf8",
            "exd6",
            "cxd6",
            "Nf5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1330,
          "mate": null,
          "san": [
            "Rg8",
            "exd6",
            "cxd6",
            "Nf5+"
          ]
        }
      ],
      "coachText": "Retreating the rook concedes the d6-square and hands White a decisive passed pawn push.",
      "isKeyMoment": true
    },
    {
      "ply": 57,
      "san": "exd6",
      "uci": "e5d6",
      "color": "w",
      "fenBefore": "4r3/2p2pk1/pbppr1p1/4P3/7N/7P/PP3PP1/3RR1K1 w - - 1 29",
      "fenAfter": "4r3/2p2pk1/pbpPr1p1/8/7N/7P/PP3PP1/3RR1K1 b - - 0 29",
      "classification": "best",
      "evalAfter": {
        "cp": 1290,
        "mate": null
      },
      "bestMoveSan": "exd6",
      "bestMoveUci": "e5d6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1290,
          "mate": null,
          "san": [
            "exd6",
            "cxd6",
            "Nf5+",
            "gxf5"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1245,
          "mate": null,
          "san": [
            "Nf5+",
            "gxf5",
            "exd6",
            "cxd6"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1200,
          "mate": null,
          "san": [
            "Nxg6",
            "fxg6",
            "exd6",
            "cxd6"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 58,
      "san": "Rxe1+",
      "uci": "e6e1",
      "color": "b",
      "fenBefore": "4r3/2p2pk1/pbpPr1p1/8/7N/7P/PP3PP1/3RR1K1 b - - 0 29",
      "fenAfter": "4r3/2p2pk1/pbpP2p1/8/7N/7P/PP3PP1/3Rr1K1 w - - 0 30",
      "classification": "good",
      "evalAfter": {
        "cp": 1310,
        "mate": null
      },
      "bestMoveSan": "Kf6",
      "bestMoveUci": "g7f6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1310,
          "mate": null,
          "san": [
            "Kf6",
            "dxc7",
            "Bxc7",
            "Nxg6"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1355,
          "mate": null,
          "san": [
            "Rf8",
            "dxc7",
            "Bxc7",
            "Nf5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1400,
          "mate": null,
          "san": [
            "Rg8",
            "dxc7",
            "Bxc7",
            "Nf5+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 59,
      "san": "Rxe1",
      "uci": "d1e1",
      "color": "w",
      "fenBefore": "4r3/2p2pk1/pbpP2p1/8/7N/7P/PP3PP1/3Rr1K1 w - - 0 30",
      "fenAfter": "4r3/2p2pk1/pbpP2p1/8/7N/7P/PP3PP1/4R1K1 b - - 0 30",
      "classification": "best",
      "evalAfter": {
        "cp": 1320,
        "mate": null
      },
      "bestMoveSan": "Rxe1",
      "bestMoveUci": "d1e1",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1320,
          "mate": null,
          "san": [
            "Rxe1",
            "Rxe1+",
            "Kh2",
            "cxd6"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1275,
          "mate": null,
          "san": [
            "Kh2",
            "cxd6",
            "Nf5+",
            "gxf5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 60,
      "san": "Rxe1+",
      "uci": "e8e1",
      "color": "b",
      "fenBefore": "4r3/2p2pk1/pbpP2p1/8/7N/7P/PP3PP1/4R1K1 b - - 0 30",
      "fenAfter": "8/2p2pk1/pbpP2p1/8/7N/7P/PP3PP1/4r1K1 w - - 0 31",
      "classification": "good",
      "evalAfter": {
        "cp": 1330,
        "mate": null
      },
      "bestMoveSan": "cxd6",
      "bestMoveUci": "c7d6",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1330,
          "mate": null,
          "san": [
            "cxd6",
            "Nf5+",
            "gxf5",
            "Rxe8"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1375,
          "mate": null,
          "san": [
            "Rf8",
            "dxc7",
            "Bxc7",
            "Nf5+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1420,
          "mate": null,
          "san": [
            "Rg8",
            "dxc7",
            "Bxc7",
            "Nf5+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 61,
      "san": "Kh2",
      "uci": "g1h2",
      "color": "w",
      "fenBefore": "8/2p2pk1/pbpP2p1/8/7N/7P/PP3PP1/4r1K1 w - - 0 31",
      "fenAfter": "8/2p2pk1/pbpP2p1/8/7N/7P/PP3PPK/4r3 b - - 1 31",
      "classification": "best",
      "evalAfter": {
        "cp": 1340,
        "mate": null
      },
      "bestMoveSan": "Kh2",
      "bestMoveUci": "g1h2",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1340,
          "mate": null,
          "san": [
            "Kh2",
            "cxd6",
            "Nf5+",
            "gxf5"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 62,
      "san": "Bxf2",
      "uci": "b6f2",
      "color": "b",
      "fenBefore": "8/2p2pk1/pbpP2p1/8/7N/7P/PP3PPK/4r3 b - - 1 31",
      "fenAfter": "8/2p2pk1/p1pP2p1/8/7N/7P/PP3bPK/4r3 w - - 0 32",
      "classification": "miss",
      "evalAfter": {
        "cp": 1180,
        "mate": null
      },
      "bestMoveSan": "Rd1",
      "bestMoveUci": "e1d1",
      "lines": [
        {
          "rank": 1,
          "evalCp": 1180,
          "mate": null,
          "san": [
            "Rd1",
            "dxc7",
            "Bxc7+",
            "g3"
          ]
        },
        {
          "rank": 2,
          "evalCp": 1225,
          "mate": null,
          "san": [
            "cxd6",
            "Nf5+",
            "gxf5",
            "a4"
          ]
        },
        {
          "rank": 3,
          "evalCp": 1270,
          "mate": null,
          "san": [
            "f6",
            "dxc7",
            "Bxc7+",
            "g3"
          ]
        }
      ],
      "coachText": "Taking on f2 ignores the unstoppable d-pawn promotion threat.",
      "isKeyMoment": true
    },
    {
      "ply": 63,
      "san": "d7",
      "uci": "d6d7",
      "color": "w",
      "fenBefore": "8/2p2pk1/p1pP2p1/8/7N/7P/PP3bPK/4r3 w - - 0 32",
      "fenAfter": "8/2pP1pk1/p1p3p1/8/7N/7P/PP3bPK/4r3 b - - 0 32",
      "classification": "best",
      "evalAfter": {
        "cp": null,
        "mate": 3
      },
      "bestMoveSan": "d7",
      "bestMoveUci": "d6d7",
      "lines": [
        {
          "rank": 1,
          "evalCp": null,
          "mate": 3,
          "san": [
            "d7",
            "Bg3+",
            "Kxg3",
            "Re3+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 950,
          "mate": null,
          "san": [
            "dxc7",
            "Bg3+",
            "Kxg3",
            "Re3+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 950,
          "mate": null,
          "san": [
            "Nf5+",
            "gxf5",
            "dxc7",
            "Bg3+"
          ]
        }
      ],
      "isKeyMoment": true
    },
    {
      "ply": 64,
      "san": "Bg1+",
      "uci": "f2g1",
      "color": "b",
      "fenBefore": "8/2pP1pk1/p1p3p1/8/7N/7P/PP3bPK/4r3 b - - 0 32",
      "fenAfter": "8/2pP1pk1/p1p3p1/8/7N/7P/PP4PK/4r1b1 w - - 1 33",
      "classification": "good",
      "evalAfter": {
        "cp": null,
        "mate": 2
      },
      "bestMoveSan": "Rd1",
      "bestMoveUci": "e1d1",
      "lines": [
        {
          "rank": 1,
          "evalCp": null,
          "mate": 2,
          "san": [
            "Rd1",
            "Nf5+",
            "gxf5",
            "d8=R"
          ]
        },
        {
          "rank": 2,
          "evalCp": 950,
          "mate": null,
          "san": [
            "f6",
            "Nf5+",
            "gxf5",
            "d8=R"
          ]
        },
        {
          "rank": 3,
          "evalCp": 950,
          "mate": null,
          "san": [
            "f5",
            "Nxf5+",
            "gxf5",
            "d8=R"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 65,
      "san": "Kg3",
      "uci": "h2g3",
      "color": "w",
      "fenBefore": "8/2pP1pk1/p1p3p1/8/7N/7P/PP4PK/4r1b1 w - - 1 33",
      "fenAfter": "8/2pP1pk1/p1p3p1/8/7N/6KP/PP4P1/4r1b1 b - - 2 33",
      "classification": "best",
      "evalAfter": {
        "cp": null,
        "mate": 1
      },
      "bestMoveSan": "Kg3",
      "bestMoveUci": "h2g3",
      "lines": [
        {
          "rank": 1,
          "evalCp": null,
          "mate": 1,
          "san": [
            "Kg3",
            "Re3+",
            "Kf4",
            "g5+"
          ]
        },
        {
          "rank": 2,
          "evalCp": 950,
          "mate": null,
          "san": [
            "Kh1",
            "Bf2+",
            "Kh2",
            "Bg3+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 66,
      "san": "Re3+",
      "uci": "e1e3",
      "color": "b",
      "fenBefore": "8/2pP1pk1/p1p3p1/8/7N/6KP/PP4P1/4r1b1 b - - 2 33",
      "fenAfter": "8/2pP1pk1/p1p3p1/8/7N/4r1KP/PP4P1/6b1 w - - 3 34",
      "classification": "inaccuracy",
      "evalAfter": {
        "cp": null,
        "mate": 1
      },
      "bestMoveSan": "Rd1",
      "bestMoveUci": "e1d1",
      "lines": [
        {
          "rank": 1,
          "evalCp": null,
          "mate": 1,
          "san": [
            "Rd1",
            "Nf5+",
            "gxf5",
            "d8=R"
          ]
        },
        {
          "rank": 2,
          "evalCp": 950,
          "mate": null,
          "san": [
            "f6",
            "Nf5+",
            "gxf5",
            "d8=R"
          ]
        },
        {
          "rank": 3,
          "evalCp": 950,
          "mate": null,
          "san": [
            "f5",
            "Nxf5+",
            "gxf5",
            "d8=R"
          ]
        }
      ],
      "coachText": "A spite check that cannot stop promotion or mate on the back rank.",
      "isKeyMoment": false
    },
    {
      "ply": 67,
      "san": "Nf3",
      "uci": "h4f3",
      "color": "w",
      "fenBefore": "8/2pP1pk1/p1p3p1/8/7N/4r1KP/PP4P1/6b1 w - - 3 34",
      "fenAfter": "8/2pP1pk1/p1p3p1/8/8/4rNKP/PP4P1/6b1 b - - 4 34",
      "classification": "best",
      "evalAfter": {
        "cp": null,
        "mate": 2
      },
      "bestMoveSan": "Nf3",
      "bestMoveUci": "h4f3",
      "lines": [
        {
          "rank": 1,
          "evalCp": null,
          "mate": 2,
          "san": [
            "Nf3",
            "Rxf3+",
            "Kxf3",
            "Kf8"
          ]
        },
        {
          "rank": 2,
          "evalCp": 950,
          "mate": null,
          "san": [
            "Kf4",
            "g5+",
            "Kxg5",
            "f6+"
          ]
        },
        {
          "rank": 3,
          "evalCp": 950,
          "mate": null,
          "san": [
            "Kg4",
            "f5+",
            "Nxf5+",
            "gxf5+"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 68,
      "san": "Rxf3+",
      "uci": "e3f3",
      "color": "b",
      "fenBefore": "8/2pP1pk1/p1p3p1/8/8/4rNKP/PP4P1/6b1 b - - 4 34",
      "fenAfter": "8/2pP1pk1/p1p3p1/8/8/5rKP/PP4P1/6b1 w - - 0 35",
      "classification": "good",
      "evalAfter": {
        "cp": null,
        "mate": 2
      },
      "bestMoveSan": "Rd3",
      "bestMoveUci": "e3d3",
      "lines": [
        {
          "rank": 1,
          "evalCp": null,
          "mate": 2,
          "san": [
            "Rd3",
            "d8=N",
            "Rxd8",
            "Nxg1"
          ]
        },
        {
          "rank": 2,
          "evalCp": 950,
          "mate": null,
          "san": [
            "f6",
            "d8=N",
            "Rxf3+",
            "Kxf3"
          ]
        },
        {
          "rank": 3,
          "evalCp": 950,
          "mate": null,
          "san": [
            "f5",
            "d8=N",
            "f4+",
            "Kxf4"
          ]
        }
      ],
      "isKeyMoment": false
    },
    {
      "ply": 69,
      "san": "gxf3",
      "uci": "g2f3",
      "color": "w",
      "fenBefore": "8/2pP1pk1/p1p3p1/8/8/5rKP/PP4P1/6b1 w - - 0 35",
      "fenAfter": "8/2pP1pk1/p1p3p1/8/8/5PKP/PP6/6b1 b - - 0 35",
      "classification": "best",
      "evalAfter": {
        "cp": null,
        "mate": 1
      },
      "bestMoveSan": "gxf3",
      "bestMoveUci": "g2f3",
      "lines": [
        {
          "rank": 1,
          "evalCp": null,
          "mate": 1,
          "san": [
            "gxf3",
            "Bf2+",
            "Kxf2",
            "Kf8"
          ]
        },
        {
          "rank": 2,
          "evalCp": 950,
          "mate": null,
          "san": [
            "Kg4",
            "f5+",
            "Kxf3",
            "Kh8"
          ]
        },
        {
          "rank": 3,
          "evalCp": 950,
          "mate": null,
          "san": [
            "Kh4",
            "g5+",
            "Kxg5",
            "f6+"
          ]
        }
      ],
      "isKeyMoment": false
    }
  ]
};
