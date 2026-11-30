import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import useOnline from "../hooks/useOnline";
import useShare from "../hooks/useShare";
import useWindowSize from "../hooks/useWindowSize";
import { buildAgentInvite, markAgentInvite } from "../lib/agentInvite";
import { tally } from "../lib/tally";
import {
  COMPACT_ACTION_BAR_WIDTH,
  getMatchActions,
  getMatchActionState,
  splitMatchActionsForLayout,
} from "../utils/matchActions";

const cx = (...classes) => classes.filter(Boolean).join(" ");

const buttonStyles = {
  primary:
    "bg-foreground text-background hover:opacity-90 shadow-[0_0_20px_rgba(0,0,0,0.1)] dark:shadow-[0_0_20px_rgba(255,255,255,0.2)]",
  ghost:
    "border border-foreground/10 bg-foreground/[0.03] text-foreground hover:bg-foreground/[0.08]",
  danger:
    "border border-rose-500/20 bg-rose-500/10 text-rose-600 hover:bg-rose-500/15 dark:text-rose-300",
};

const disabledHintButtonStyles = {
  primary:
    "bg-foreground/70 text-background shadow-[0_0_20px_rgba(0,0,0,0.05)] dark:shadow-[0_0_20px_rgba(255,255,255,0.1)]",
  ghost:
    "border border-foreground/[0.05] bg-foreground/[0.015] text-foreground",
  danger:
    "border border-rose-500/10 bg-rose-500/[0.05] text-rose-600 dark:text-rose-300",
};

const hintTextStyles = {
  primary: "text-background",
  ghost: "text-foreground",
  danger: "text-foreground",
};

const ActionButton = React.forwardRef(function ActionButton(
  { variant = "ghost", hasHint = false, className = "", ...props },
  ref
) {
  const isDisabledWithHint = Boolean(props.disabled && hasHint);
  return (
    <button
      ref={ref}
      type="button"
      className={cx(
        "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-6 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 disabled:cursor-not-allowed sm:min-h-12 sm:px-8",
        isDisabledWithHint
          ? disabledHintButtonStyles[variant]
          : cx("disabled:opacity-50", buttonStyles[variant]),
        className
      )}
      {...props}
    />
  );
});

const MatchActionBar = ({
  hasMoves,
  canResetScore,
  isMultiplayer,
  roomId,
  gameId,
  player,
  roster,
  onNewGame,
  onResetScores,
  onCreateMatch,
  onFindMatch,
  onLeaveRoom,
  onComputer,
  canTakeBack,
  onTakeBack,
}) => {
  const online = useOnline();
  const baseId = useId();
  const { copied, share } = useShare({ roomId, gameId });
  const { width } = useWindowSize();
  const isCompact = width > 0 && width < COMPACT_ACTION_BAR_WIDTH;
  const moreButtonRef = useRef(null);
  const overflowRef = useRef(null);
  const agentCopyTimerRef = useRef(null);
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);
  const [agentCopied, setAgentCopied] = useState(false);
  const [agentCopyFailed, setAgentCopyFailed] = useState(false);

  const holdsX = player === "X";
  const oEmpty = !roster?.O;
  const actionState = useMemo(
    () =>
      getMatchActionState({
        hasMoves,
        canResetScore,
        isMultiplayer,
        roomId,
        holdsX,
        oEmpty,
      }),
    [canResetScore, hasMoves, holdsX, isMultiplayer, oEmpty, roomId]
  );
  const agentInviteText = useMemo(
    () =>
      actionState.canAgentInvite ? buildAgentInvite({ gameId, roomId }) : "",
    [actionState.canAgentInvite, gameId, roomId]
  );

  const handleAgentInvite = useCallback(async () => {
    tally("cc", "agent_invite");
    markAgentInvite(roomId);
    const text = buildAgentInvite({ gameId, roomId });
    window.clearTimeout(agentCopyTimerRef.current);
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      setAgentCopied(false);
      setAgentCopyFailed(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setAgentCopyFailed(false);
      setAgentCopied(true);
      agentCopyTimerRef.current = window.setTimeout(() => {
        setAgentCopied(false);
      }, 2000);
    } catch {
      setAgentCopied(false);
      setAgentCopyFailed(true);
    }
  }, [gameId, roomId]);

  const handleUndo = useCallback(() => {
    tally("cc", "undo_computer");
    onTakeBack?.();
  }, [onTakeBack]);

  const handleComputer = useCallback(() => {
    tally("cc", "room_computer");
    onComputer?.();
  }, [onComputer]);

  const actions = useMemo(
    () =>
      getMatchActions(
        actionState,
        {
          onAgentInvite: handleAgentInvite,
          onComputer: handleComputer,
          onCreateMatch,
          onFindMatch,
          onLeaveRoom,
          onNewGame,
          onResetScores,
          onShare: share,
        },
        { copied, agentCopied, online }
      ),
    [
      actionState,
      agentCopied,
      copied,
      handleAgentInvite,
      handleComputer,
      onCreateMatch,
      onFindMatch,
      onLeaveRoom,
      onNewGame,
      onResetScores,
      online,
      share,
    ]
  );
  const { visibleActions, overflowActions } = useMemo(
    () => splitMatchActionsForLayout(actions, actionState, { compact: isCompact }),
    [actionState, actions, isCompact]
  );

  useEffect(() => () => window.clearTimeout(agentCopyTimerRef.current), []);

  useEffect(() => {
    setAgentCopied(false);
    setAgentCopyFailed(false);
  }, [actionState.canAgentInvite, roomId]);

  useEffect(() => {
    setIsOverflowOpen(false);
  }, [actionState.key, isCompact]);

  useEffect(() => {
    if (!isOverflowOpen) return undefined;

    const handlePointerDown = (event) => {
      const target = event.target;
      if (
        overflowRef.current?.contains(target) ||
        moreButtonRef.current?.contains(target)
      ) {
        return;
      }
      setIsOverflowOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsOverflowOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOverflowOpen]);

  const runAction = (action) => {
    if (action.disabled) return;
    setIsOverflowOpen(false);
    action.onClick?.();
  };

  const hintIdFor = (key) => `${baseId}-${key}-hint`;
  const overflowOfflineHint = overflowActions.find(
    (action) => action.disabled && action.hint
  )?.hint;
  const moreHintId = `${baseId}-more-hint`;

  const renderActionContent = (action) => (
    <>
      <span className={action.disabled && action.hint ? "opacity-50" : undefined}>
        {action.label}
      </span>
      {action.hint && (
        <span
          id={hintIdFor(action.key)}
          className={cx(
            "text-[11px] font-normal leading-tight",
            hintTextStyles[action.variant]
          )}
        >
          {action.hint}
        </span>
      )}
    </>
  );

  if (actions.length === 0 && !canTakeBack) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-4 bottom-5 z-30 flex flex-col items-center gap-2 sm:bottom-6"
      data-tour="menu"
      data-state={actionState.key}
      aria-label="Match actions"
    >
      {agentCopyFailed && actionState.canAgentInvite && (
        <div className="pointer-events-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-foreground/10 bg-background/95 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.22)] backdrop-blur-xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
          <p className="mb-1.5 text-xs font-medium text-foreground">
            Copy failed: select the text
          </p>
          <textarea
            readOnly
            aria-label="Invite text for an AI agent"
            value={agentInviteText}
            rows={4}
            onFocus={(e) => e.target.select()}
            className="block w-full resize-none rounded-lg border border-foreground/20 bg-transparent p-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
          />
        </div>
      )}
      <div className="pointer-events-auto relative flex max-w-full flex-wrap items-center justify-center gap-3 px-1 py-1 sm:gap-4">
        {canTakeBack && (
          <ActionButton variant="ghost" onClick={handleUndo} aria-label="Undo">
            Undo
          </ActionButton>
        )}
        {visibleActions.map((action) => (
          <ActionButton
            key={action.key}
            variant={action.variant}
            hasHint={Boolean(action.hint)}
            disabled={action.disabled}
            className={action.hint ? "flex-col py-1.5 leading-tight" : ""}
            onClick={() => runAction(action)}
            aria-label={action.label}
            aria-describedby={action.hint ? hintIdFor(action.key) : undefined}
          >
            {renderActionContent(action)}
          </ActionButton>
        ))}
        {overflowActions.length > 0 && (
          <>
            <ActionButton
              ref={moreButtonRef}
              variant="ghost"
              aria-expanded={isOverflowOpen}
              aria-haspopup="menu"
              aria-label="More match actions"
              aria-describedby={overflowOfflineHint ? moreHintId : undefined}
              onClick={() => setIsOverflowOpen((open) => !open)}
            >
              More
            </ActionButton>
            {overflowOfflineHint && (
              <span id={moreHintId} className="sr-only">
                {overflowOfflineHint}
              </span>
            )}
          </>
        )}
        {overflowActions.length > 0 && isOverflowOpen && (
          <div
            ref={overflowRef}
            className="absolute bottom-[calc(100%+0.75rem)] left-1/2 w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 rounded-[1.5rem] border border-foreground/10 bg-background/90 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.22)] backdrop-blur-xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
            role="menu"
            aria-label="More match actions"
          >
            <div className="flex flex-col gap-1">
              {overflowActions.map((action) => (
                <ActionButton
                  key={action.key}
                  role="menuitem"
                  variant={action.variant}
                  hasHint={Boolean(action.hint)}
                  disabled={action.disabled}
                  className={cx(
                    "min-h-11 w-full justify-center px-4 text-xs sm:min-h-11",
                    action.hint && "flex-col py-1.5 leading-tight"
                  )}
                  onClick={() => runAction(action)}
                  aria-label={action.label}
                  aria-describedby={
                    action.hint ? hintIdFor(action.key) : undefined
                  }
                >
                  {renderActionContent(action)}
                </ActionButton>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchActionBar;
