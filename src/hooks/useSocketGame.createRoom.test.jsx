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

import { waitForConnection } from "../utils/socketManager";
import useSocketGame from "./useSocketGame";

let game;
const mount = async () => {
  const Probe = () => {
    game = useSocketGame();
    return null;
  };
  await act(async () => {
    render(<MemoryRouter><Probe /></MemoryRouter>);
  });
};

beforeEach(() => {
  mockSocketHandlers.clear();
  mockSocket.connected = true;
  mockSocket.emit.mockReset();
});

test('createRoom("connect4", { listPublicly: true }) emits "createRoom" with a payload containing listPublicly: true', async () => {
  await mount();
  mockSocket.emit.mockImplementation((ev, _p, ack) => ev === "createRoom" && ack({ roomId: "ROOM1", player: "X" }));
  await act(async () => {
    await game.createRoom("connect4", { listPublicly: true });
  });
  expect(mockSocket.emit).toHaveBeenCalledWith(
    "createRoom",
    expect.objectContaining({ gameId: "connect4", listPublicly: true }),
    expect.any(Function)
  );
  const payload = mockSocket.emit.mock.calls.find((c) => c[0] === "createRoom")?.[1];
  expect(payload).toHaveProperty("listPublicly", true);
});

test('createRoom("connect4") emits a payload with NO listPublicly key', async () => {
  await mount();
  mockSocket.emit.mockImplementation((ev, _p, ack) => ev === "createRoom" && ack({ roomId: "ROOM1", player: "X" }));
  await act(async () => {
    await game.createRoom("connect4");
  });
  expect(mockSocket.emit).toHaveBeenCalledWith(
    "createRoom",
    expect.objectContaining({ gameId: "connect4" }),
    expect.any(Function)
  );
  const payload = mockSocket.emit.mock.calls.find((c) => c[0] === "createRoom")?.[1];
  expect(payload).not.toHaveProperty("listPublicly");
});

test('createRoom("connect4", { listPublicly: "yes" }) emits a payload with NO listPublicly key', async () => {
  await mount();
  mockSocket.emit.mockImplementation((ev, _p, ack) => ev === "createRoom" && ack({ roomId: "ROOM1", player: "X" }));
  await act(async () => {
    await game.createRoom("connect4", { listPublicly: "yes" });
  });
  expect(mockSocket.emit).toHaveBeenCalledWith(
    "createRoom",
    expect.objectContaining({ gameId: "connect4" }),
    expect.any(Function)
  );
  const payload = mockSocket.emit.mock.calls.find((c) => c[0] === "createRoom")?.[1];
  expect(payload).not.toHaveProperty("listPublicly");
});

test("createRoom calls opts.onCreated once with resp.roomId on success, not on error, not on connection failure", async () => {
  await mount();
  const onCreated = jest.fn();
  mockSocket.emit.mockImplementation((ev, _p, ack) => ev === "createRoom" && ack({ roomId: "ROOM1", player: "X" }));
  await act(async () => {
    await game.createRoom("connect4", { onCreated });
  });
  expect(onCreated).toHaveBeenCalledTimes(1);
  expect(onCreated).toHaveBeenCalledWith("ROOM1");

  mockSocket.emit.mockReset();
  mockSocket.emit.mockImplementation((ev, _p, ack) => ev === "createRoom" && ack({ error: "Nope" }));
  await act(async () => {
    await game.createRoom("connect4", { onCreated });
  });
  expect(onCreated).toHaveBeenCalledTimes(1);

  mockSocket.emit.mockReset();
  waitForConnection.mockRejectedValueOnce(new Error("down"));
  await act(async () => {
    await game.createRoom("connect4", { onCreated });
  });
  expect(onCreated).toHaveBeenCalledTimes(1);
});
