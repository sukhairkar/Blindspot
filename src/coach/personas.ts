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

function formatEvalShort(ev: { cp: number | null; mate: number | null }): string {
  if (ev.mate !== null) {
    return ev.mate > 0 ? `+M${ev.mate}` : `-M${Math.abs(ev.mate)}`;
  }
  const cp = ev.cp ?? 0;
  const pawns = (cp / 100).toFixed(1);
  return cp >= 0 ? `+${pawns}` : pawns;
}

function moverMateIn(input: CoachExplanationInput): number | null {
  if (input.evalAfter.mate === null) return null;
  const forMover =
    (input.color === "w" && input.evalAfter.mate > 0) ||
    (input.color === "b" && input.evalAfter.mate < 0);
  return forMover ? Math.abs(input.evalAfter.mate) : null;
}

function isCatastrophicBlunder(input: CoachExplanationInput): boolean {
  if (input.classification !== "blunder") return false;
  if (input.winPercentDrop >= 35) return true;
  const afterCp = input.evalAfter.cp;
  if (afterCp === null) return false;
  const moverAfterCp = input.color === "w" ? afterCp : -afterCp;
  return moverAfterCp <= -500;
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

  if (isCatastrophicBlunder(input)) {
    const swing = `${formatEvalShort(input.evalBefore)} → ${formatEvalShort(input.evalAfter)}`;
    return `NOOO!! ${played} just threw the whole game away (${swing})!!${hasBest ? ` ${best} kept us alive!` : ""}`;
  }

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
    if (isCatastrophicBlunder(input)) {
      const swing = `${formatEvalShort(input.evalBefore)} → ${formatEvalShort(input.evalAfter)}`;
      return `NOOO!! ${played} just threw the whole game away (${swing})!!${hasBest ? ` ${best} kept us alive!` : ""}`;
    }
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

  if (isCatastrophicBlunder(input)) {
    const swing = `${formatEvalShort(input.evalBefore)} → ${formatEvalShort(input.evalAfter)}`;
    return `Oh dear. ${label} has rather catastrophically set the board on fire (${swing}).${hasBest ? ` ${best} was the sensible choice.` : ""}`;
  }

  if (top) {
    switch (top.type) {
      case "missed_mate": {
        const mateDist = Math.abs(input.evalBefore.mate ?? 1);
        return hasBest
          ? `Fascinating. You had mate in ${mateDist} with ${best}, and opted for ${label}—the scenic route, I suppose.`
          : `Well. That was mate in ${mateDist}, right there on the table.`;
      }
      case "mate_threat_allowed": {
        const mateIn = Math.abs(input.evalAfter.mate ?? 1);
        return `Oh dear. ${label} walks straight into mate in ${mateIn}${refStr ? ` after ${refStr}` : ""}.${hasBest ? ` ${best} would have been rather more sensible.` : ""}`;
      }
      case "fork": {
        if (top.description.startsWith("Missed")) {
          return hasBest
            ? `Mm. ${best}${top.targetSquare ? ` on ${top.targetSquare}` : ""} forked them cleanly. ${label} lets them off rather politely.`
            : `You've missed a tidy fork there, I'm afraid.`;
        }
        return `Right. ${label} steps straight into a fork${top.targetSquare ? ` on ${top.targetSquare}` : ""}${refStr ? ` (${refStr})` : ""}.${hasBest ? ` ${best} kept things together.` : ""}`;
      }
      case "pin_or_skewer": {
        const kindWord = top.description.includes("skewer") ? "skewer" : "pin";
        if (top.description.startsWith("Missed")) {
          return hasBest
            ? `Quietly, ${best} won on the spot with a ${kindWord}. ${label} is a bit too relaxed.`
            : `There was a rather nasty ${kindWord} available there.`;
        }
        return `Well then. ${label} invites a ${kindWord}${top.targetSquare ? ` on ${top.targetSquare}` : ""}${refStr ? ` via ${refStr}` : ""}.${hasBest ? ` ${best} avoided the fuss.` : ""}`;
      }
      case "hanging_piece": {
        const sq = top.targetSquare ? ` on ${top.targetSquare}` : "";
        return `Right. You've left your ${pieceName(top.piece)}${sq} completely out in the rain.${refStr ? ` ${refStr} collects it.` : ""}${hasBest ? ` I'd have played ${best}, myself.` : ""}`;
      }
      case "lost_material": {
        return `Rather generous of you—${label} drops material${refStr ? ` after ${refStr}` : ""}.${hasBest ? ` ${best} kept everything level.` : ""}`;
      }
      case "missed_capture": {
        return hasBest
          ? `That ${pieceName(top.piece)} was entirely free with ${best}. ${label} is terribly polite.`
          : `You've walked past a free ${pieceName(top.piece)} there.`;
      }
      case "missed_check": {
        return hasBest
          ? `Mm. ${best} was a forcing check—kept them on the back foot. ${label} lets them breathe.`
          : `There was a rather pointed check available there.`;
      }
    }
  }

  if (input.classification === "miss") {
    return hasBest
      ? `Well. ${label} lets a golden chance wander off—${best} was the business.`
      : `A rather large opportunity just slipped past on ${label}.`;
  }
  if (input.classification === "blunder") {
    if (isCatastrophicBlunder(input)) {
      const swing = `${formatEvalShort(input.evalBefore)} → ${formatEvalShort(input.evalAfter)}`;
      return `Oh dear. ${label} has rather catastrophically set the board on fire (${swing}).${hasBest ? ` ${best} was the sensible choice.` : ""}`;
    }
    return `Oh dear. ${label} is a bit of a disaster${refStr ? ` once ${refStr} lands` : ""}.${hasBest ? ` ${best} was what you wanted.` : ""}`;
  }
  if (input.classification === "mistake") {
    return `Not ideal, ${label}${refStr ? `—${refStr} spoils the mood` : ""}.${hasBest ? ` ${best} held things nicely.` : ""}`;
  }
  return `Slightly untidy with ${label}.${hasBest ? ` ${best} was cleaner, if you're asking.` : ""}`;
}

export function formatPersonaMoveComment(
  input: CoachExplanationInput,
  motifs: TacticalMotif[],
  coachId: CoachId
): string {
  const played = input.san.trim();
  const label = moveLabel(input);
  const mateIn = moverMateIn(input);
  const isCheckmate = played.includes("#");

  if (isCheckmate) {
    return coachId === "klara"
      ? `CHECKMATE!! ${played}!! Lights out, king's completely boxed in—game over!!`
      : `Checkmate with ${label}. Well, that's curtains, then.`;
  }

  if (
    mateIn !== null &&
    input.classification !== "blunder" &&
    input.classification !== "mistake" &&
    input.classification !== "miss"
  ) {
    if (mateIn === 1) {
      return coachId === "klara"
        ? `MATE IN ONE!! ${played} locks the cage—one move left and it's all over!!`
        : `Right. ${label} sets up mate in one. Not much left to discuss.`;
    }
    if (mateIn <= 5 && input.classification !== "brilliant") {
      return coachId === "klara"
        ? `FORCED MATE IN ${mateIn}!! ${played} hunts the king straight down—no escape!!`
        : `Mm. ${label} forces mate in ${mateIn}. Rather clinical, actually.`;
    }
  }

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

  // Rei: dry, understated posh-British deadpan wit
  switch (input.classification) {
    case "brilliant": {
      const mateForMover =
        input.evalAfter.mate !== null &&
        ((input.color === "w" && input.evalAfter.mate > 0) ||
          (input.color === "b" && input.evalAfter.mate < 0));
      if (mateForMover) {
        return `Oh. ${label}. A sacrifice, and mate in ${Math.abs(input.evalAfter.mate!)}. Quite tidy, actually.`;
      }
      return pick(
        [
          `Oh. ${label}. You've given up material, and somehow it's completely winning. Well played, I suppose.`,
          `Mm. ${label}. Rather bold, and entirely sound. They're in a spot of bother now.`,
        ],
        input.ply
      );
    }
    case "great":
      return `Right. ${label} was the only move holding the whole thing together. Good eye.`;
    case "book":
      return pick(
        [
          `${label}. Standard book. Nobody's surprised yet.`,
          `Textbook ${label}. Carry on.`,
        ],
        input.ply
      );
    case "best":
      return pick(
        [
          `Right. ${label} is the top move—tidy enough.`,
          `${label}. Spot on. Nothing to complain about there.`,
        ],
        input.ply
      );
    case "excellent":
      return `${label} is quite clean. Everything stays in order.`;
    case "good":
      return `${label} is fine. Not thrilling, mind you, but fine.`;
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

  // Rei: deadpan dry summary
  if (result === "1/2-1/2") {
    return `A ${totalMoves}-move draw (${white.accuracy.toFixed(1)}% vs ${black.accuracy.toFixed(1)}%). Everyone shook hands and went home.`;
  }
  if (!winner) {
    return `Unfinished after ${totalMoves} moves (${white.accuracy.toFixed(1)}% vs ${black.accuracy.toFixed(1)}%).`;
  }
  return `${winner} took the point in ${totalMoves} moves (${white.accuracy.toFixed(1)}% vs ${black.accuracy.toFixed(1)}%). ${totalBlunders === 0 ? "Rather clean, actually." : `${totalBlunders} blunder${totalBlunders === 1 ? "" : "s"} along the way.`}`;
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
      : "Right, Max Bot. Try not to hand over a rook before tea.";
  }

  if (isCheckmate) {
    if (isUserMove) {
      return coachId === "klara"
        ? `CHECKMATE WITH ${san}?! YOU ACTUALLY BEAT THE MAX BOT!!`
        : `Oh. Checkmate with ${san}. Well, that was rather decisive.`;
    }
    return coachId === "klara"
      ? `Oof, ${san}#... Max Bot is brutal! Hit Review This Game and let's see where it turned.`
      : `${san}#. That's checkmate, I'm afraid. Shall we review where it went sideways.`;
  }

  if (mateFromUser !== null) {
    if (mateFromUser > 0) {
      return coachId === "klara"
        ? `WAIT—YOU HAVE FORCED MATE IN ${mateFromUser}! Finish it right now!!`
        : `You have mate in ${mateFromUser}, by the way. Do try not to miss it.`;
    }
    return coachId === "klara"
      ? `Uh-oh, watch out—the engine sees mate in ${Math.abs(mateFromUser)} if we're not careful!`
      : `Slight problem—the bot has mate in ${Math.abs(mateFromUser)} if you're not careful.`;
  }

  if (isUserMove) {
    if (isCheck && isCapture) {
      return coachId === "klara"
        ? `Ooh, ${san}! Checking AND taking—now that's aggressive!`
        : `${san}. Taking with check—quite tidy.`;
    }
    if (isCheck) {
      return coachId === "klara"
        ? `Nice check with ${san}! Keep the king uncomfortable!`
        : `${san}. A check. Keeps them awake, at least.`;
    }
    if (isCapture) {
      return coachId === "klara"
        ? `${san}! Trading into sharpness—let's see what Max Bot plays back.`
        : `${san}. Off the board it goes.`;
    }
    if (evalCpFromUser !== null && evalCpFromUser <= -250) {
      return coachId === "klara"
        ? `Careful—we're under pressure after ${san}, look for counterplay!`
        : `${san}. Things are looking a touch grim (${(evalCpFromUser / 100).toFixed(1)}).`;
    }
    return coachId === "klara"
      ? `Solid ${san}! Let's see how the bot answers.`
      : `${san}. Fair enough. Let's see what it does.`;
  }

  return coachId === "klara"
    ? `Bot played ${san}. Don't flinch—check every forcing move first!`
    : `It played ${san}. Your move, then.`;
}
