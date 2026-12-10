import type { CoachId } from "./coaches";
import type {
  AnalyzedMove,
  CoachExplanationInput,
  PlayerSummary,
  TacticalMotif,
} from "../types/backend";

const PIECE_LABELS: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

function pieceName(piece?: string): string {
  return piece ? (PIECE_LABELS[piece] ?? piece) : "piece";
}

function pick<T>(items: readonly T[], seed: number): T {
  return items[Math.abs(seed) % items.length];
}

function moveLabel(input: CoachExplanationInput): string {
  const num = Math.ceil(input.ply / 2);
  return input.color === "w" ? `${num}. ${input.san}` : `${num}... ${input.san}`;
}

function formatKlaraError(
  input: CoachExplanationInput,
  motifs: TacticalMotif[]
): string {
  const played = input.san.trim();
  const best = input.bestMoveSan.trim();
  const hasBest = best && best !== played;
  const refStr = input.refutationLineSan.slice(0, 3).join(" ").trim();
  const top = motifs[0];

  if (top) {
    switch (top.type) {
      case "missed_mate": {
        const mateDist = Math.abs(input.evalBefore.mate ?? 1);
        return hasBest
          ? `WAIT—${played}?! You had forced checkmate in ${mateDist} with ${best}! That king was wide open!!`
          : `Ooh, ${played} let a forced mate in ${mateDist} slip right through our fingers!`;
      }
      case "mate_threat_allowed": {
        const mateIn = Math.abs(input.evalAfter.mate ?? 1);
        return `WHOA, danger! ${played} walks straight into mate in ${mateIn}${refStr ? ` after ${refStr}` : ""}!${hasBest ? ` ${best} was the lifeline here.` : ""}`;
      }
      case "fork": {
        if (top.description.startsWith("Missed")) {
          return hasBest
            ? `Aha! Look right there—${best} was a nasty fork${top.targetSquare ? ` on ${top.targetSquare}` : ""}! ${played} let them off the hook.`
            : `${played} missed a sneaky tactical fork!`;
        }
        return `Yikes, ${played} steps right into a fork${top.targetSquare ? ` on ${top.targetSquare}` : ""}${refStr ? ` (${refStr})` : ""}!${hasBest ? ` ${best} kept everything safe.` : ""}`;
      }
      case "pin_or_skewer": {
        const kindWord = top.description.includes("skewer") ? "skewer" : "pin";
        if (top.description.startsWith("Missed")) {
          return hasBest
            ? `${played} missed a brutal ${kindWord} with ${best}! Line 'em up and strike!`
            : `${played} missed a clean ${kindWord} in the position.`;
        }
        return `Uh-oh, ${played} walks into a painful ${kindWord}${top.targetSquare ? ` on ${top.targetSquare}` : ""}${refStr ? ` after ${refStr}` : ""}.${hasBest ? ` ${best} dodged it.` : ""}`;
      }
      case "hanging_piece": {
        const sq = top.targetSquare ? ` on ${top.targetSquare}` : "";
        return `Wait—${played} left your ${pieceName(top.piece)}${sq} completely undefended!${refStr ? ` ${refStr} punishes it.` : ""}${hasBest ? ` ${best} kept it protected.` : ""}`;
      }
      case "lost_material": {
        return `Oof, ${played} drops material${refStr ? ` after ${refStr}` : ""}!${hasBest ? ` ${best} kept us right in the fight.` : ""}`;
      }
      case "missed_capture": {
        return hasBest
          ? `Hello?! ${best} wins a free ${pieceName(top.piece)}! ${played} was way too polite.`
          : `${played} missed a free capture!`;
      }
      case "missed_check": {
        return hasBest
          ? `${played} is okay, wait—no, ${best} was a forcing check! Keep their king sweating!`
          : `${played} missed a forcing check to keep the attack rolling.`;
      }
    }
  }

  if (input.classification === "miss") {
    return hasBest
      ? `So close! ${played} let a huge chance slip—${best} would've blown the board open!`
      : `${played} missed a big tactical swing here.`;
  }
  if (input.classification === "blunder") {
    return `NOOO, ${played}?! That's a major blunder${refStr ? ` allowing ${refStr}` : ""}!${hasBest ? ` ${best} was the move!` : ""}`;
  }
  if (input.classification === "mistake") {
    return `Mmm, ${played} hands them the initiative${refStr ? ` after ${refStr}` : ""}.${hasBest ? ` ${best} kept the pressure on!` : ""}`;
  }
  return `Tiny slip with ${played}—not terrible, though ${hasBest ? `${best} was sharper!` : "there was a cleaner punch."}`;
}

function formatReiError(
  input: CoachExplanationInput,
  motifs: TacticalMotif[]
): string {
  const label = moveLabel(input);
  const best = input.bestMoveSan.trim();
  const hasBest = best && best !== input.san.trim();
  const refStr = input.refutationLineSan.slice(0, 3).join(" ").trim();
  const top = motifs[0];

  if (top) {
    switch (top.type) {
      case "missed_mate": {
        const mateDist = Math.abs(input.evalBefore.mate ?? 1);
        return `${label}. Forced checkmate in ${mateDist} was available.${hasBest ? ` ${best} concluded the game.` : ""}`;
      }
      case "mate_threat_allowed": {
        const mateIn = Math.abs(input.evalAfter.mate ?? 1);
        return `${label}. You have permitted forced mate in ${mateIn}${refStr ? ` via ${refStr}` : ""}.${hasBest ? ` ${best} was required.` : ""}`;
      }
      case "fork": {
        if (top.description.startsWith("Missed")) {
          return `${label}. Tactical fork missed.${hasBest ? ` ${best}${top.targetSquare ? ` on ${top.targetSquare}` : ""} was winning.` : ""}`;
        }
        return `${label}. Allows a fork${top.targetSquare ? ` on ${top.targetSquare}` : ""}${refStr ? ` (${refStr})` : ""}.${hasBest ? ` ${best} prevented it.` : ""}`;
      }
      case "pin_or_skewer": {
        const kindWord = top.description.includes("skewer") ? "skewer" : "pin";
        if (top.description.startsWith("Missed")) {
          return `${label}. Decisive ${kindWord} overlooked.${hasBest ? ` ${best} was optimal.` : ""}`;
        }
        return `${label}. Exposes a ${kindWord}${top.targetSquare ? ` on ${top.targetSquare}` : ""}${refStr ? ` via ${refStr}` : ""}.${hasBest ? ` ${best} held the position.` : ""}`;
      }
      case "hanging_piece": {
        const sq = top.targetSquare ? ` on ${top.targetSquare}` : "";
        return `${label}. Your ${pieceName(top.piece)}${sq} is undefended.${refStr ? ` ${refStr} follows.` : ""}${hasBest ? ` ${best} was required.` : ""}`;
      }
      case "lost_material": {
        return `${label}. Material deficit incurred${refStr ? ` after ${refStr}` : ""}.${hasBest ? ` ${best} maintained equality.` : ""}`;
      }
      case "missed_capture": {
        return `${label}. Unprotected ${pieceName(top.piece)} left on the board.${hasBest ? ` ${best} won material.` : ""}`;
      }
      case "missed_check": {
        return `${label}. Forcing check omitted.${hasBest ? ` ${best} retained the initiative.` : ""}`;
      }
    }
  }

  if (input.classification === "miss") {
    return `${label}. Opportunity missed.${hasBest ? ` ${best} was decisive.` : ""}`;
  }
  if (input.classification === "blunder") {
    return `${label}. Critical blunder${refStr ? `; ${refStr} refutes it` : ""}.${hasBest ? ` ${best} was required.` : ""}`;
  }
  if (input.classification === "mistake") {
    return `${label}. Evaluation drops significantly${refStr ? ` after ${refStr}` : ""}.${hasBest ? ` ${best} was stronger.` : ""}`;
  }
  return `${label}. Minor inaccuracy.${hasBest ? ` ${best} was more precise.` : ""}`;
}

export function formatPersonaMoveComment(
  input: CoachExplanationInput,
  motifs: TacticalMotif[],
  coachId: CoachId
): string {
  const played = input.san.trim();
  const label = moveLabel(input);

  if (coachId === "klara") {
    switch (input.classification) {
      case "brilliant": {
        const mateForMover =
          input.evalAfter.mate !== null &&
          ((input.color === "w" && input.evalAfter.mate > 0) ||
            (input.color === "b" && input.evalAfter.mate < 0));
        if (mateForMover) {
          return `OH!! ${played}!! Sacrifice everything, shatter the shelter—that's forced mate in ${Math.abs(input.evalAfter.mate!)}!! Pure Tal magic!!`;
        }
        return pick(
          [
            `WAIT—ARE YOU SERIOUS?! ${played}!! Bold sacrifice, zero fear, calculation says it's completely winning!!`,
            `YESSS!! ${played}!! Throw the material at their king and watch the defense collapse!!`,
          ],
          input.ply
        );
      }
      case "great":
        return pick(
          [
            `Locked in! ${played} was the ONLY move keeping the whole board alive—clutch find!`,
            `Ooh, surgical! ${played} threads the needle when nothing else worked!`,
          ],
          input.ply
        );
      case "book":
        return pick(
          [
            `Standard opening theory! My brain's still warming up, just keep developing cleanly.`,
            `Book move! Solid setup—now let's see who blinks first.`,
          ],
          input.ply
        );
      case "best":
        return pick(
          [
            `${played} is the #1 engine move! Clean, sharp, zero wasted tempo.`,
            `Boom—${played} matches the top line! Keep that momentum rolling!`,
          ],
          input.ply
        );
      case "excellent":
        return pick(
          [
            `Nice! ${played} keeps everything super tight and active.`,
            `${played} is clean and accurate—totally on track!`,
          ],
          input.ply
        );
      case "good":
        return pick(
          [
            `${played} is solid. Not fireworks yet, but hey, patience wins games too!`,
            `Playable and steady with ${played}—wait for your tactical moment.`,
          ],
          input.ply
        );
      default:
        return formatKlaraError(input, motifs);
    }
  }

  // Rei: zero-emotion broadcast anchor
  switch (input.classification) {
    case "brilliant": {
      const mateForMover =
        input.evalAfter.mate !== null &&
        ((input.color === "w" && input.evalAfter.mate > 0) ||
          (input.color === "b" && input.evalAfter.mate < 0));
      if (mateForMover) {
        return `${label}. Material sacrifice verified optimal. Forced checkmate in ${Math.abs(input.evalAfter.mate!)} follows.`;
      }
      return `${label}. Sacrifice confirmed optimal. Opponent defensive resources are insufficient.`;
    }
    case "great":
      return `${label}. Only move preserving the evaluation. Moving on.`;
    case "book":
      return `${label}. Standard opening theory. No further comment.`;
    case "best":
      return pick(
        [
          `${label}. Top engine selection. Position remains on course.`,
          `${label}. Optimal continuation.`,
        ],
        input.ply
      );
    case "excellent":
      return `${label}. Accurate move. Evaluation unchanged.`;
    case "good":
      return `${label}. Acceptable continuation.`;
    default:
      return formatReiError(input, motifs);
  }
}

export function formatPersonaGameSummary(
  params: {
    white: PlayerSummary;
    black: PlayerSummary;
    result: string;
    moves: AnalyzedMove[];
  },
  coachId: CoachId
): string {
  const { white, black, result, moves } = params;
  if (moves.length === 0) {
    return coachId === "klara"
      ? "Wait, there aren't any moves yet! Load a game and let's find some fireworks."
      : "No moves recorded. Awaiting game input.";
  }

  const totalMoves = Math.ceil(moves.length / 2);
  const lastMove = moves[moves.length - 1];
  const winner = result === "1-0" ? "White" : result === "0-1" ? "Black" : null;
  const totalBrilliants = white.counts.brilliant + black.counts.brilliant;
  const totalBlunders = white.counts.blunder + black.counts.blunder;

  if (coachId === "klara") {
    if (totalBrilliants > 0) {
      return `WHAT A GAME! ${totalBrilliants} brilliant sacrifice${totalBrilliants > 1 ? "s" : ""} across ${totalMoves} moves—that's the kind of fearless chess Mikhail Tal lived for!`;
    }
    if (lastMove.san.includes("#") && winner) {
      return `${winner} closed it out with checkmate on move ${totalMoves}! Let's inspect the turning points and see what else was hiding.`;
    }
    if (result === "1/2-1/2") {
      return `A ${totalMoves}-move draw (${white.accuracy.toFixed(1)}% vs ${black.accuracy.toFixed(1)}%)—intense scrap! Let's check who missed the knockout blow.`;
    }
    if (totalBlunders >= 3) {
      return `Total rollercoaster over ${totalMoves} moves! Both sides threw punches—let's walk through the wildest swings.`;
    }
    return `${winner ?? "Game"} finished in ${totalMoves} moves (${white.accuracy.toFixed(1)}% vs ${black.accuracy.toFixed(1)}%). Let's hunt down the best tactics!`;
  }

  // Rei: deadpan anchor summary
  if (result === "1/2-1/2") {
    return `Game concluded in a draw after ${totalMoves} moves. White accuracy: ${white.accuracy.toFixed(1)}%. Black accuracy: ${black.accuracy.toFixed(1)}%.`;
  }
  if (!winner) {
    return `Game incomplete after ${totalMoves} moves. Accuracy stands at ${white.accuracy.toFixed(1)}% versus ${black.accuracy.toFixed(1)}%.`;
  }
  return `${winner} secured the point in ${totalMoves} moves (${white.accuracy.toFixed(1)}% vs ${black.accuracy.toFixed(1)}% accuracy; ${totalBlunders} total blunder${totalBlunders === 1 ? "" : "s"}).`;
}

export function generateBotCoachReaction(
  params: {
    ply: number;
    san: string;
    isUserMove: boolean;
    isCapture: boolean;
    isCheck: boolean;
    isCheckmate: boolean;
    evalCpFromUser: number | null;
    mateFromUser: number | null;
  },
  coachId: CoachId
): string {
  const { ply, san, isUserMove, isCapture, isCheck, isCheckmate, evalCpFromUser, mateFromUser } =
    params;

  if (ply === 0) {
    return coachId === "klara"
      ? "Ooh, Max Bot?! Don't play timid—go for complications and make it sweat!"
      : "Match initialized against Max Bot. Maintain piece coordination.";
  }

  if (isCheckmate) {
    if (isUserMove) {
      return coachId === "klara"
        ? `CHECKMATE WITH ${san}?! YOU ACTUALLY BEAT THE MAX BOT!!`
        : `Checkmate delivered with ${san}. Match concluded in your favor.`;
    }
    return coachId === "klara"
      ? `Oof, ${san}#... Max Bot is brutal! Hit Review This Game and let's see where it turned.`
      : `Checkmate by opponent (${san}). Match concluded.`;
  }

  if (mateFromUser !== null) {
    if (mateFromUser > 0) {
      return coachId === "klara"
        ? `WAIT—YOU HAVE FORCED MATE IN ${mateFromUser}! Finish it right now!!`
        : `Evaluation indicates forced mate in ${mateFromUser} in your favor.`;
    }
    return coachId === "klara"
      ? `Uh-oh, watch out—the engine sees mate in ${Math.abs(mateFromUser)} if we're not careful!`
      : `Alert: opponent holds a forced mate in ${Math.abs(mateFromUser)}.`;
  }

  if (isUserMove) {
    if (isCheck && isCapture) {
      return coachId === "klara"
        ? `Ooh, ${san}! Checking AND taking—now that's aggressive!`
        : `${san}. Capture with check recorded.`;
    }
    if (isCheck) {
      return coachId === "klara"
        ? `Nice check with ${san}! Keep the king uncomfortable!`
        : `${san}. Check delivered.`;
    }
    if (isCapture) {
      return coachId === "klara"
        ? `${san}! Trading into sharpness—let's see what Max Bot plays back.`
        : `${san}. Capture executed.`;
    }
    if (evalCpFromUser !== null && evalCpFromUser <= -250) {
      return coachId === "klara"
        ? `Careful—we're under pressure after ${san}, look for counterplay!`
        : `${san}. Position remains unfavorable (${(evalCpFromUser / 100).toFixed(1)}).`;
    }
    return coachId === "klara"
      ? `Solid ${san}! Let's see how the bot answers.`
      : `${san}. Move logged. Awaiting engine reply.`;
  }

  return coachId === "klara"
    ? `Bot played ${san}. Don't flinch—check every forcing move first!`
    : `Engine played ${san}. Your turn.`;
}
