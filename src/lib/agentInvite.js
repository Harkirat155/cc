export const LLMS_URL = "https://harkirat155.github.io/cc/llms.txt";
export const WS_ORIGIN = "wss://cc-api.harkirat-hira.workers.dev";

const GAME_NAMES = {
  ttt: "Tic-Tac-Toe",
  connect4: "Connect Four",
  five: "Five in a Row",
  checkers: "Checkers",
};

export const agentInviteKey = (roomId) => `agentInvite:${roomId}`;

export function buildAgentInvite({ gameId, roomId } = {}) {
  const id = Object.hasOwn(GAME_NAMES, gameId) ? gameId : "ttt";
  const code = String(roomId ?? "").trim();
  return `Please take the open seat in my CrissCross ${GAME_NAMES[id]} game (game id \`${id}\`). Room code: ${code}. You are O. The protocol is at ${LLMS_URL}: open ${WS_ORIGIN}/ws/room/${code}, join with joinRoom (no token is needed for this room), and play legal moves until status is not active.`;
}

export function markAgentInvite(roomId) {
  if (!roomId) return;
  try {
    window.sessionStorage.setItem(agentInviteKey(roomId), "1");
  } catch { /* ignore storage errors */ }
}

export function consumeAgentInvite(roomId) {
  if (!roomId) return false;
  try {
    const key = agentInviteKey(roomId);
    if (window.sessionStorage.getItem(key) !== "1") return false;
    window.sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function claimAgentInviteGame({ isMultiplayer, roomId, winner } = {}) {
  if (!isMultiplayer || !roomId || !winner) return false;
  return consumeAgentInvite(roomId);
}
