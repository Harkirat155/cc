import React from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import LobbyView from "./LobbyView";
import Lobby from "../Lobby";
import { tally } from "../lib/tally";

jest.mock("../lib/tally", () => ({ tally: jest.fn() }));

let mockHookState;
jest.mock("../hooks/useSocketGame", () => ({
  __esModule: true,
  default: () => mockHookState,
}));

const ME = { socketId: "s1", displayName: "Me", gameId: "connect4", joinedAt: 1000 };
const OTHER = { socketId: "s2", displayName: "Bo", gameId: "connect4", joinedAt: 2000 };
const setOnLine = (v) => Object.defineProperty(window.navigator, "onLine", { value: v, configurable: true });
const Where = () => {
  const loc = useLocation();
  return <p data-testid="where">{`${loc.pathname}${loc.search}`}</p>;
};

const viewEl = (props = {}) => (
  <LobbyView
    lobbyQueue={[ME]}
    isInLobby={true}
    onLeaveLobby={jest.fn()}
    socketId="s1"
    displayName="Me"
    connectionState="connected"
    preferredGameId="connect4"
    onComputer={jest.fn()}
    onFriend={jest.fn()}
    {...props}
  />
);

const lobbyEl = (entry = "/lobby?game=connect4") => (
  <MemoryRouter initialEntries={[entry]}>
    <Routes>
      <Route path="/lobby" element={<Lobby />} />
      <Route path="/" element={<Where />} />
      <Route path="/room/:roomId" element={<Where />} />
    </Routes>
  </MemoryRouter>
);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  setOnLine(true);
  window.localStorage.clear();
  mockHookState = {
    gameState: { gameId: "connect4" },
    lobbyQueue: [ME],
    isInLobby: true,
    joinLobby: jest.fn().mockResolvedValue({ success: true }),
    leaveLobby: jest.fn().mockResolvedValue(undefined),
    createRoom: jest.fn(),
    message: "Local game ready",
    socketId: "s1",
    roomId: null,
    displayName: "Me",
    connectionState: "connected",
  };
});

afterEach(() => {
  jest.useRealTimers();
  setOnLine(true);
  window.localStorage.clear();
});

describe("LobbyView alone fallback", () => {
  it("keeps 'You're next!' at 9s and shows alone copy + buttons at 10s", () => {
    render(viewEl());
    act(() => { jest.advanceTimersByTime(9000); });
    expect(screen.getByText("You're next!")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Play the computer" })).toBeNull();

    act(() => { jest.advanceTimersByTime(1000); });
    expect(screen.getByText("No one else is looking for a Connect Four game right now.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play the computer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play a friend" })).toBeTruthy();
    expect(tally).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "lobby_alone");
  });

  it("keeps the old copy when a second player is in the queue and unlatches if one joins", () => {
    const { rerender } = render(viewEl({ lobbyQueue: [ME, OTHER] }));
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.getByText("Matching soon...")).toBeTruthy();
    expect(screen.queryByText(/No one else is looking/)).toBeNull();

    rerender(viewEl());
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.getByText("No one else is looking for a Connect Four game right now.")).toBeTruthy();

    rerender(viewEl({ lobbyQueue: [ME, OTHER] }));
    expect(screen.getByText("Matching soon...")).toBeTruthy();
    expect(screen.queryByText(/No one else is looking/)).toBeNull();

    rerender(viewEl());
    act(() => { jest.advanceTimersByTime(10000); });
    expect(tally).toHaveBeenCalledTimes(1);
  });

  it("shows no alone copy while connecting, disconnected, or before join ack", () => {
    const { rerender } = render(viewEl({ connectionState: "connecting" }));
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.queryByText(/No one else is looking/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Play the computer" })).toBeNull();

    rerender(viewEl({ connectionState: "disconnected" }));
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.queryByText(/No one else is looking/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Play the computer" })).toBeNull();

    rerender(viewEl({ lobbyQueue: [], isInLobby: false }));
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.queryByText(/No one else is looking/)).toBeNull();
  });

  it("calls onComputer/onFriend and tallies each press", () => {
    const onComputer = jest.fn();
    const onFriend = jest.fn();
    render(viewEl({ onComputer, onFriend }));
    act(() => { jest.advanceTimersByTime(10000); });

    fireEvent.click(screen.getByRole("button", { name: "Play the computer" }));
    expect(onComputer).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "lobby_computer");

    fireEvent.click(screen.getByRole("button", { name: "Play a friend" }));
    expect(onFriend).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "lobby_friend");
  });

  it("disables Play a friend with Needs a signal when offline and keeps Play the computer enabled", () => {
    render(viewEl({ online: false }));
    act(() => { jest.advanceTimersByTime(10000); });

    const friendBtn = screen.getByRole("button", { name: "Play a friend" });
    expect(friendBtn.disabled).toBe(true);
    expect(friendBtn).toHaveAccessibleDescription("Needs a signal");
    expect(screen.getByText("Needs a signal")).toHaveClass("text-foreground");
    expect(screen.getByText("Play a friend")).toHaveClass("opacity-50");
    expect(screen.getByRole("button", { name: "Play the computer" }).disabled).toBe(false);
  });

  it("shows friendError in an alert and keeps both buttons", () => {
    render(viewEl({ friendError: "Could not make a room. Try again." }));
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.getByRole("alert").textContent).toBe("Could not make a room. Try again.");
    expect(screen.getByRole("button", { name: "Play the computer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play a friend" })).toBeTruthy();
  });
});

describe("Lobby alone actions", () => {
  it("Play the computer calls leaveLobby, keeps saved level, and navigates to /?game=connect4", async () => {
    window.localStorage.setItem("cc.opponent", JSON.stringify({ mode: "human", level: "hard", humanSlot: 0 }));
    render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play the computer" })); });
    expect(mockHookState.leaveLobby).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("where").textContent).toBe("/?game=connect4");
    expect(JSON.parse(window.localStorage.getItem("cc.opponent"))).toEqual({
      mode: "computer", level: "hard", humanSlot: 0,
    });
  });

  it("Play the computer starts at once when leaveLobby never gets an ack", async () => {
    mockHookState.leaveLobby = jest.fn(() => new Promise(() => {}));
    render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play the computer" })); });
    expect(mockHookState.leaveLobby).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("where").textContent).toBe("/?game=connect4");
    expect(JSON.parse(window.localStorage.getItem("cc.opponent")).mode).toBe("computer");
  });

  it("Play a friend calls leaveLobby then createRoom('connect4') and surfaces message/timeout failures", async () => {
    const order = [];
    mockHookState.leaveLobby.mockImplementation(() => { order.push("leaveLobby"); return Promise.resolve(); });
    mockHookState.createRoom.mockImplementation((g) => { order.push(`createRoom:${g}`); });
    const { rerender } = render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play a friend" })); });
    expect(order).toEqual(["leaveLobby", "createRoom:connect4"]);

    mockHookState = { ...mockHookState, message: "Connection failed" };
    rerender(lobbyEl());
    expect(screen.getByRole("alert").textContent).toBe("Could not make a room. Try again.");

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play a friend" })); });
    expect(screen.queryByRole("alert")).toBeNull();
    act(() => { jest.advanceTimersByTime(8000); });
    expect(screen.getByRole("alert").textContent).toBe("Could not make a room. Try again.");
  });

  it("Play the computer navigates to / for ttt and Play a friend does not auto-rejoin", async () => {
    mockHookState = { ...mockHookState, gameState: { gameId: "ttt" }, isInLobby: false };
    const { rerender } = render(lobbyEl("/lobby"));
    expect(mockHookState.joinLobby).toHaveBeenCalledTimes(1);

    mockHookState = { ...mockHookState, isInLobby: true };
    rerender(lobbyEl("/lobby"));
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play a friend" })); });
    mockHookState = { ...mockHookState, isInLobby: false };
    rerender(lobbyEl("/lobby"));
    expect(mockHookState.joinLobby).toHaveBeenCalledTimes(1);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play the computer" })); });
    expect(screen.getByTestId("where").textContent).toBe("/");
  });

  it("going offline after alone latches keeps Play the computer working and disables Play a friend", async () => {
    render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    setOnLine(false);
    act(() => { window.dispatchEvent(new window.Event("offline")); });
    expect(screen.getByRole("alert").textContent).toMatch(/The lobby needs a connection\./);
    const friendBtn = screen.getByRole("button", { name: "Play a friend" });
    expect(friendBtn.disabled).toBe(true);
    expect(friendBtn).toHaveAccessibleDescription("Needs a signal");

    const computerBtns = screen.getAllByRole("button", { name: "Play the computer" });
    await act(async () => { fireEvent.click(computerBtns[1]); });
    expect(screen.getByTestId("where").textContent).toBe("/?game=connect4");
  });

  it("offline, the No signal card's Play the computer opens the lobby's game, not Tic-Tac-Toe", async () => {
    render(lobbyEl());
    setOnLine(false);
    act(() => { window.dispatchEvent(new window.Event("offline")); });
    await act(async () => { fireEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Play the computer" })); });
    expect(screen.getByTestId("where").textContent).toBe("/?game=connect4");
  });
});
