import React, { useId } from "react";
import { Link } from "react-router-dom";
import RotateCcw from "lucide-react/dist/esm/icons/rotate-ccw.js";
import useOnline from "../hooks/useOnline";
import useReducedMotion from "../hooks/useReducedMotion";
import { getGamePalette } from "./games/palette";
import { tally } from "../lib/tally";
import { LEVELS } from "@shared/ai/bot.js";

const DOOR =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium text-foreground/70 transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-foreground/70";

function resolveWinnerSlot(winner, winnerSlot, playerInfo) {
  if (Number.isInteger(winnerSlot)) return winnerSlot;
  const index = playerInfo?.findIndex((player) => player?.label === winner);
  return index === 1 ? 1 : 0;
}

const WinnerCard = ({
  winner,
  winnerSlot,
  gameId,
  playerInfo,
  onReset,
  onRequestNewGame,
  onFriend,
  opponent,
  onLevel,
  isMultiplayer = false,
  disabled = false,
}) => {
  const online = useOnline();
  const friendHintId = useId();
  const prefersReducedMotion = useReducedMotion();
  const isVisible = Boolean(winner);
  const isDraw = winner === "draw" || winnerSlot === "draw";
  const palette = getGamePalette(gameId);
  const slot = resolveWinnerSlot(winner, winnerSlot, playerInfo);
  const accent = slot === 1 ? palette.p2 : palette.p1;
  const playerLabel = playerInfo?.[slot]?.label || winner || accent.label;
  const action = isMultiplayer ? onRequestNewGame || onReset : onReset;
  const actionLabel = isMultiplayer ? "Request rematch" : "Start new game";
  const humanWon = slot === opponent?.humanSlot;
  const levelIndex =
    !isMultiplayer && !isDraw && opponent?.mode === "computer" && onLevel
      ? LEVELS.indexOf(opponent.level)
      : -1;
  const nextLevel =
    levelIndex >= 0 ? LEVELS[levelIndex + (humanWon ? 1 : -1)] : null;
  const drawIndex =
    isDraw && !isMultiplayer && opponent?.mode === "computer" && onLevel
      ? LEVELS.indexOf(opponent.level)
      : -1;
  const nextDrawLevel =
    drawIndex >= 0 && drawIndex < LEVELS.length - 1 ? LEVELS[drawIndex + 1] : null;

  if (!isVisible) return null;

  return (
    <>
    <output
      aria-live="polite"
      className={`absolute bottom-14 left-1/2 z-20 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-foreground/10 bg-background/80 p-1.5 pr-5 shadow-[0_20px_40px_rgba(0,0,0,0.2)] backdrop-blur-xl dark:shadow-[0_20px_40px_rgba(0,0,0,0.5)] sm:bottom-14 sm:gap-4 sm:p-2 sm:pr-6 ${
        prefersReducedMotion ? "" : "animate-winner-card-in"
      }`}
    >
      <button
        type="button"
        onClick={action}
        disabled={disabled}
        aria-label={actionLabel}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background shadow-lg shadow-foreground/10 transition hover:scale-105 hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/25 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 sm:h-12 sm:w-12"
      >
        <RotateCcw className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
      </button>
      <span className="min-w-0 whitespace-nowrap text-xs font-medium tracking-tight text-foreground sm:text-sm">
        {isDraw ? (
          "Match ended in a draw"
        ) : (
          <>
            <span className={accent.color}>{playerLabel}</span> wins!
          </>
        )}
      </span>
    </output>
    {/* In flow under the board; the card above is anchored to this row so it still overlaps the board edge. */}
    <div className="mt-8 flex min-h-11 flex-wrap items-center justify-center gap-x-2 sm:mt-10">
      <Link to="/daily" className={`${DOOR} underline underline-offset-4`} onClick={() => tally("cc", "end_daily")}>
        Try today&apos;s puzzle
      </Link>
      {onFriend && !isMultiplayer && (
        <button
          type="button"
          disabled={!online}
          aria-label="Play a friend"
          aria-describedby={!online ? friendHintId : undefined}
          className={`${DOOR}${online ? "" : " flex-col leading-tight"}`}
          onClick={() => {
            if (!online) return;
            tally("cc", "end_friend");
            onFriend();
          }}
        >
          <span
            className={`underline underline-offset-4${
              online ? "" : " opacity-50"
            }`}
          >
            Play a friend
          </span>
          {!online && (
            <span id={friendHintId} className="text-xs font-normal text-foreground">
              Needs a signal
            </span>
          )}
        </button>
      )}
      {nextLevel && (
        <button
          type="button"
          className={`${DOOR} underline underline-offset-4`}
          onClick={() => {
            tally("cc", humanWon ? "end_harder" : "end_easier");
            onLevel(nextLevel);
          }}
        >
          Try {nextLevel[0].toUpperCase() + nextLevel.slice(1)}
        </button>
      )}
      {nextDrawLevel && (
        <button
          type="button"
          className={`${DOOR} underline underline-offset-4`}
          onClick={() => {
            tally("cc", "end_draw");
            onLevel(nextDrawLevel);
          }}
        >
          Try {nextDrawLevel[0].toUpperCase() + nextDrawLevel.slice(1)}
        </button>
      )}
    </div>
    </>
  );
};

export default WinnerCard;
