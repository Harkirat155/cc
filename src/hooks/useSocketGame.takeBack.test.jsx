import React from "react";
import { act, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import "@shared/games/index.js";

const mockSocketHandlers = new Map();
const mockSocket = {
  id: "sock1",
  connected: true,
  on: jest.fn((event, handler) => mockSocketHandlers.set(event, handler)),
  off: jest.fn((event) => mockSocketHandlers.delete(event)),
  emit: jest.fn(),
};

jest.mock("../utils/socketManager", () => ({
  getSocket: jest.fn(() => mockSocket),
  waitForConnection: jest.fn(() => Promise.resolve(mockSocket)),
  isConnected: jest.fn(() => false),
  getSocketId: jest.fn(() => mockSocket.id),
  addListener: jest.fn(() => () => {}),
}));

import useSocketGame, { BOT_DELAY_MS } from "./useSocketGame";

function setSearch(qs) {
  window.history.replaceState({}, "", qs ? `/${qs.startsWith("?") ? qs : `?${qs}`}` : "/");
}

async function mount(opts = {}, qs = "") {
  setSearch(qs);
  let snapshot;
  function Probe() {
    const game = useSocketGame(opts);
    snapshot = game;
    return null;
  }
  await act(async () => {
    render(
      <MemoryRouter>
        <Probe />
      </MemoryRouter>
    );
  });
  return () => snapshot;
}

async function humanMove(snap, index) {
  await act(async () => {
    snap().handleSquareClick(index);
  });
}

async function advanceBot() {
  await act(async () => {
    jest.advanceTimersByTime(BOT_DELAY_MS);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  mockSocketHandlers.clear();
  mockSocket.id = "sock1";
  mockSocket.connected = true;
  mockSocket.on.mockClear();
  mockSocket.off.mockClear();
  mockSocket.emit.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("useSocketGame.takeBack", () => {
  test("switching game before the first move: undo stays in the new game", async () => {
    const snap = await mount({ botSlot: 1, botLevel: "easy" });
    await act(async () => { snap().switchGame("connect4"); });
    const fresh = snap().gameState.board.slice();
    expect(fresh.length).toBeGreaterThan(9);
    await humanMove(snap, fresh.length - 1);
    await advanceBot();
    expect(snap().canTakeBack).toBe(true);
    await act(async () => { snap().takeBack(); });
    expect(snap().gameState.board).toEqual(fresh);
    expect(snap().history).toHaveLength(1);
  });

  test("going second instead, before the first move: the computer's opening move cannot be undone", async () => {
    const opts = { botSlot: 1, botLevel: "easy" };
    const snap = await mount(opts);
    await act(async () => { opts.botSlot = 0; snap().resetGame(); });
    await advanceBot();
    expect(snap().history).toHaveLength(2);
    expect(snap().canTakeBack).toBe(false);
  });

  test("undo restores round", async () => {
    const snap = await mount({ botSlot: 1, botLevel: "medium" });
    expect(snap().canTakeBack).toBe(false);
    await humanMove(snap, 0);
    expect(snap().gameState.board[0]).toBe("X");
    await advanceBot();
    expect(snap().history).toHaveLength(3);
    expect(snap().canTakeBack).toBe(true);
    const scoresBefore = [...snap().gameState.scores];

    await act(async () => {
      snap().takeBack();
    });

    expect(snap().history).toHaveLength(1);
    expect(snap().history[0].squares).toEqual(Array(9).fill(""));
    expect(snap().gameState.board).toEqual(Array(9).fill(""));
    expect(snap().gameState.turnSlot).toBe(0);
    expect(snap().gameState.scores).toEqual(scoresBefore);
    expect(mockSocket.emit).not.toHaveBeenCalled();
  });

  test("no undo on a fresh board, multiplayer (roomId set), a finished game, or the bot's turn", async () => {
    const snap = await mount({ botSlot: 1, botLevel: "easy" });
    expect(snap().canTakeBack).toBe(false);
    await act(async () => {
      snap().takeBack();
    });
    expect(snap().history).toHaveLength(1);

    await humanMove(snap, 4);
    expect(snap().canTakeBack).toBe(false);
    await act(async () => {
      snap().takeBack();
    });
    expect(snap().history).toHaveLength(2);
    await advanceBot();
    expect(snap().canTakeBack).toBe(true);

    mockSocket.emit.mockImplementation((event, payload, ack) => {
      if (event === "createRoom") ack?.({ roomId: "ROOM1", player: "X" });
    });
    await act(async () => {
      await snap().createRoom("ttt");
    });
    expect(snap().roomId).toBe("ROOM1");
    expect(snap().canTakeBack).toBe(false);
    await act(async () => {
      snap().takeBack();
    });
    expect(snap().history).toHaveLength(3);
  });

  test("computer opens: undo needs a human move and a reply", async () => {
    const snap = await mount({ botSlot: 0, botLevel: "medium" });
    expect(snap().canTakeBack).toBe(false);
    await advanceBot();
    expect(snap().history).toHaveLength(2);
    expect(snap().gameState.turnSlot).toBe(1);
    expect(snap().canTakeBack).toBe(false);

    const afterOpenBoard = [...snap().gameState.board];
    const emptyIndex = afterOpenBoard.findIndex((c) => c === "");
    await humanMove(snap, emptyIndex);
    expect(snap().canTakeBack).toBe(false);
    await advanceBot();
    expect(snap().history).toHaveLength(4);
    expect(snap().canTakeBack).toBe(true);

    await act(async () => {
      snap().takeBack();
    });
    expect(snap().history).toHaveLength(2);
    expect(snap().gameState.board).toEqual(afterOpenBoard);
    expect(snap().gameState.turnSlot).toBe(1);
  });

  test("after New game, no undo", async () => {
    const snap = await mount({ botSlot: 1, botLevel: "medium" });
    await humanMove(snap, 0);
    await advanceBot();
    expect(snap().canTakeBack).toBe(true);

    await act(async () => {
      snap().resetGame();
    });
    expect(snap().history).toHaveLength(1);
    expect(snap().canTakeBack).toBe(false);

    const boardAfterReset = [...snap().gameState.board];
    await act(async () => {
      snap().takeBack();
    });
    expect(snap().history).toHaveLength(1);
    expect(snap().gameState.board).toEqual(boardAfterReset);
  });

  test("no stale bot timer after an undo", async () => {
    const snap = await mount({ botSlot: 1, botLevel: "medium" });
    await humanMove(snap, 0);
    expect(snap().canTakeBack).toBe(false);
    await act(async () => {
      snap().takeBack();
    });
    expect(snap().history).toHaveLength(2);
    await advanceBot();
    expect(snap().history).toHaveLength(3);
    expect(snap().gameState.board.filter(Boolean)).toHaveLength(2);

    await advanceBot();
    expect(snap().history).toHaveLength(3);
    expect(snap().gameState.board.filter(Boolean)).toHaveLength(2);
  });

  test("history view shows the restored latest", async () => {
    const snap = await mount({ botSlot: 1, botLevel: "medium" });
    await humanMove(snap, 0);
    await advanceBot();
    await act(async () => {
      snap().jumpTo(1);
    });
    expect(snap().viewIndex).toBe(1);

    await act(async () => {
      snap().takeBack();
    });
    expect(snap().history).toHaveLength(1);
    expect(snap().viewIndex).toBe(snap().history.length - 1);
    expect(snap().displayedBoard).toEqual(snap().history[0].squares);
  });

  test("select-target selection cleared", async () => {
    const snap = await mount({ botSlot: 1, botLevel: "medium" });
    await humanMove(snap, 0);
    await advanceBot();
    await act(async () => {
      snap().takeBack();
    });
    expect(snap().selection).toBeNull();
  });
});
