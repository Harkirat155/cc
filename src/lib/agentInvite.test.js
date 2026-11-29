import {
  LLMS_URL,
  WS_ORIGIN,
  buildAgentInvite,
  claimAgentInviteGame,
  consumeAgentInvite,
  markAgentInvite,
} from "./agentInvite";

describe("agentInvite", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  test("exports the public protocol URLs", () => {
    expect(LLMS_URL).toBe("https://harkirat155.github.io/cc/llms.txt");
    expect(WS_ORIGIN).toBe("wss://cc-api.harkirat-hira.workers.dev");
  });

  test("builds the exact paragraph for ttt", () => {
    expect(buildAgentInvite({ gameId: "ttt", roomId: "ABCDE" })).toBe(
      "Please take the open seat in my CrissCross Tic-Tac-Toe game (game id `ttt`). Room code: ABCDE. You are O. The protocol is at https://harkirat155.github.io/cc/llms.txt: open wss://cc-api.harkirat-hira.workers.dev/ws/room/ABCDE, join with joinRoom (no token is needed for this room), and play legal moves until status is not active."
    );
  });

  test("builds the exact paragraph for checkers", () => {
    expect(buildAgentInvite({ gameId: "checkers", roomId: "ZXCV2" })).toBe(
      "Please take the open seat in my CrissCross Checkers game (game id `checkers`). Room code: ZXCV2. You are O. The protocol is at https://harkirat155.github.io/cc/llms.txt: open wss://cc-api.harkirat-hira.workers.dev/ws/room/ZXCV2, join with joinRoom (no token is needed for this room), and play legal moves until status is not active."
    );
  });

  test("falls back to ttt for unknown game ids", () => {
    expect(buildAgentInvite({ gameId: "chess", roomId: "ROOM1" })).toBe(
      buildAgentInvite({ gameId: "ttt", roomId: "ROOM1" })
    );
  });

  test("includes no displayName, clientId, sid, or token identifiers", () => {
    const text = buildAgentInvite({ gameId: "connect4", roomId: "K9M2P" });
    const stripped = text.replace("no token is needed for this room", "");
    expect(stripped).not.toMatch(/displayName|clientId|sid|token/i);
  });

  test("consumes the room invite flag once per press", () => {
    expect(consumeAgentInvite("ABCDE")).toBe(false);
    markAgentInvite("ABCDE");
    expect(window.sessionStorage.getItem("agentInvite:ABCDE")).toBe("1");
    expect(consumeAgentInvite("ABCDE")).toBe(true);
    expect(consumeAgentInvite("ABCDE")).toBe(false);
  });

  test("claims agent_invite_game only for multiplayer rooms with a winner after an invite", () => {
    markAgentInvite("ABCDE");
    expect(claimAgentInviteGame({ isMultiplayer: false, roomId: "ABCDE", winner: "X" })).toBe(false);
    expect(claimAgentInviteGame({ isMultiplayer: true, roomId: "ABCDE", winner: null })).toBe(false);
    expect(claimAgentInviteGame({ isMultiplayer: true, roomId: "", winner: "X" })).toBe(false);
    expect(claimAgentInviteGame({ isMultiplayer: true, roomId: "ABCDE", winner: "draw" })).toBe(true);
    expect(claimAgentInviteGame({ isMultiplayer: true, roomId: "ABCDE", winner: "X" })).toBe(false);
  });
});
