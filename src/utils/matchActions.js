export const COMPACT_ACTION_BAR_WIDTH = 640;

const SCOPE_ACTIONS = {
  local: ["create", "find"],
  room: ["share", "computer", "agentInvite", "leave"],
};

const ACTION_TEMPLATES = {
  new: {
    key: "new",
    label: "New Game",
    variant: "primary",
  },
  reset: {
    key: "reset",
    label: "Reset Scores",
    variant: "danger",
  },
  create: {
    key: "create",
    label: "Create Match",
    variant: "ghost",
    onlineOnly: true,
  },
  find: {
    key: "find",
    label: "Find Match",
    variant: "primary",
    onlineOnly: true,
  },
  share: {
    key: "share",
    label: "Share Room",
    copiedLabel: "Copied",
    variant: "primary",
  },
  computer: {
    key: "computer",
    label: "Play the computer",
    variant: "ghost",
  },
  agentInvite: {
    key: "agentInvite",
    label: "Copy for an AI agent",
    copiedLabel: "Copied",
    variant: "ghost",
    onlineOnly: true,
  },
  leave: {
    key: "leave",
    label: "Leave",
    variant: "ghost",
  },
};

const ACTION_HANDLERS = {
  new: "onNewGame",
  reset: "onResetScores",
  create: "onCreateMatch",
  find: "onFindMatch",
  share: "onShare",
  computer: "onComputer",
  agentInvite: "onAgentInvite",
  leave: "onLeaveRoom",
};

export function getMatchActionState({
  hasMoves = false,
  canResetScore = false,
  isMultiplayer = false,
  roomId = null,
  holdsX = false,
  oEmpty = false,
} = {}) {
  const scope = isMultiplayer ? "room" : "local";
  const activity = hasMoves ? "active" : "ready";
  const score = canResetScore ? "scored" : "clean";

  return {
    key: `${scope}.${activity}.${score}`,
    scope,
    activity,
    score,
    hasMoves: Boolean(hasMoves),
    canResetScore: Boolean(canResetScore),
    canShare: Boolean(isMultiplayer && roomId),
    canPlayComputer: Boolean(isMultiplayer && roomId && holdsX && oEmpty && !hasMoves),
    canAgentInvite: Boolean(isMultiplayer && roomId && holdsX && oEmpty),
  };
}

export function getMatchActions(state, handlers = {}, options = {}) {
  const { copied = false, agentCopied = false, online = true } = options;
  const actionKeys = [
    ...(state.hasMoves ? ["new"] : []),
    ...(state.canResetScore ? ["reset"] : []),
    ...SCOPE_ACTIONS[state.scope],
  ].filter(
    (key) =>
      (key !== "share" || state.canShare) &&
      (key !== "computer" || state.canPlayComputer) &&
      (key !== "agentInvite" || state.canAgentInvite)
  );

  return actionKeys.map((key) => {
    const template = ACTION_TEMPLATES[key];
    const label =
      key === "share" && copied
        ? template.copiedLabel
        : key === "agentInvite" && agentCopied
          ? template.copiedLabel
          : template.label;
    const disabled = Boolean(template.onlineOnly && !online);

    return {
      key,
      label,
      variant: template.variant,
      disabled,
      hint: disabled ? "Needs a signal" : undefined,
      onClick: disabled ? undefined : handlers[ACTION_HANDLERS[key]],
    };
  });
}

export function splitMatchActionsForLayout(actions, state, { compact = false } = {}) {
  if (!compact || actions.length <= 2) {
    return { visibleActions: actions, overflowActions: [] };
  }

  const primaryKey = state.hasMoves
    ? "new"
    : state.scope === "local"
      ? "find"
      : "share";
  const primaryAction =
    actions.find((action) => action.key === primaryKey) ??
    actions.find((action) => action.variant === "primary") ??
    actions[0];

  return {
    visibleActions: primaryAction ? [primaryAction] : [],
    overflowActions: actions.filter((action) => action.key !== primaryAction?.key),
  };
}
