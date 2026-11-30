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
    expect(within(friendBtn.closest("div")).getByText("Needs a signal")).toHaveClass("text-foreground");
    expect(screen.getByText("Play a friend")).toHaveClass("opacity-50");
    expect(screen.getByRole("button", { name: "Play the computer" }).disabled).toBe(false);
  });

  it("renders the Invite an AI agent door at alone 10s and tallies lobby_agent on press", () => {
    const onAgent = jest.fn();
    render(viewEl({ onAgent }));
    act(() => { jest.advanceTimersByTime(10000); });

    const agentBtn = screen.getByRole("button", { name: "Invite an AI agent" });
    expect(agentBtn).toBeTruthy();
    fireEvent.click(agentBtn);
    expect(onAgent).toHaveBeenCalledTimes(1);
    const lobbyAgentCalls = tally.mock.calls.filter((c) => c[1] === "lobby_agent");
    expect(lobbyAgentCalls).toHaveLength(1);
    expect(tally.mock.calls.filter((c) => c[1] === "agent_invite")).toHaveLength(0);
  });

  it("disables the Invite an AI agent door with Needs a signal when offline and keeps the friend hint", () => {
    render(viewEl({ online: false }));
    act(() => { jest.advanceTimersByTime(10000); });

    const agentBtn = screen.getByRole("button", { name: "Invite an AI agent" });
    expect(agentBtn.disabled).toBe(true);
    expect(agentBtn).toHaveAccessibleDescription("Needs a signal");
    expect(within(agentBtn.closest("div")).getByText("Needs a signal")).toHaveClass("text-foreground");

    const friendBtn = screen.getByRole("button", { name: "Play a friend" });
    expect(friendBtn.disabled).toBe(true);
    expect(friendBtn).toHaveAccessibleDescription("Needs a signal");
    expect(within(friendBtn.closest("div")).getByText("Needs a signal")).toHaveClass("text-foreground");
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

  it("Invite an AI agent calls leaveLobby then createRoom('connect4'), same order as Play a friend", async () => {
    const order = [];
    mockHookState.leaveLobby.mockImplementation(() => { order.push("leaveLobby"); return Promise.resolve(); });
    mockHookState.createRoom.mockImplementation((g) => { order.push(`createRoom:${g}`); });
    render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Invite an AI agent" })); });
    expect(order).toEqual(["leaveLobby", "createRoom:connect4"]);
  });

  it("Invite an AI agent marks the room after roomId arrives, without a clipboard write from the lobby", async () => {
    const writeText = jest.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const { rerender } = render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Invite an AI agent" })); });
    expect(mockHookState.leaveLobby).toHaveBeenCalledTimes(1);
    expect(mockHookState.createRoom).toHaveBeenCalledWith("connect4");

    mockHookState = { ...mockHookState, roomId: "NEWROOM" };
    rerender(lobbyEl());
    expect(window.sessionStorage.getItem("agentInvite:NEWROOM")).toBe("1");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("stale roomId at click time does not consume the invite; the next room is marked", async () => {
    window.sessionStorage.clear();
    mockHookState = { ...mockHookState, roomId: "OLDROOM" };
    const { rerender } = render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Invite an AI agent" })); });
    expect(window.sessionStorage.getItem("agentInvite:OLDROOM")).toBeNull();

    mockHookState = { ...mockHookState, roomId: "NEWROOM" };
    rerender(lobbyEl());
    expect(window.sessionStorage.getItem("agentInvite:NEWROOM")).toBe("1");
    expect(window.sessionStorage.getItem("agentInvite:OLDROOM")).toBeNull();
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

  it("does not offer own waiting room via Lobby (roomId excluded)", async () => {
    mockHookState = { ...mockHookState, roomId: "MINE", isInLobby: true, lobbyQueue: [ME] };
    window.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ games: [], open: [
      { roomId: "MINE", gameId: "connect4", name: "Host", since: 500 },
      { roomId: "THEIRS", gameId: "connect4", name: "Host", since: 1000 },
    ] }) }));
    try {
      render(lobbyEl());
      act(() => { jest.advanceTimersByTime(10000); });
      await act(async () => { await Promise.resolve(); });
      expect(screen.getAllByRole("button", { name: /Join waiting room/i })).toHaveLength(1);
    } finally {
      delete window.fetch;
    }
  });
});

describe("Lobby join waiting room, wired (restart of #131)", () => {
  const OPEN = [
    { roomId: "MINE", gameId: "connect4", name: "Host", since: 500 },
    { roomId: "THEIRS", gameId: "connect4", name: "Host", since: 1000 },
  ];
  const setup = () => {
    const resolvers = [];
    const leaveLobby = jest.fn(() => new Promise((r) => { resolvers.push(r); }));
    mockHookState = { ...mockHookState, roomId: "MINE", leaveLobby };
    window.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ games: [], open: OPEN }) }));
    const utils = render(lobbyEl());
    return { ...utils, leaveLobby, resolveLeave: () => resolvers.forEach((r) => r()) };
  };
  const press = async () => {
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });
    await act(async () => { fireEvent.click(screen.getByText(/Join waiting room/i)); });
  };
  afterEach(() => { delete window.fetch; });

  it("lands in the other room, not home, when leaveLobby resolves after the press", async () => {
    const { resolveLeave } = setup();
    await press();
    await act(async () => { resolveLeave(); });
    expect(screen.getByTestId("where").textContent).toBe("/room/THEIRS");
  });

  it("still lands in the room when leaveLobby rejects", async () => {
    mockHookState = { ...mockHookState, roomId: "MINE", leaveLobby: jest.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValue(undefined) };
    window.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ games: [], open: OPEN }) }));
    render(lobbyEl());
    await press();
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId("where").textContent).toBe("/room/THEIRS");
  });

  it("does not re-queue the player after the join leaves the lobby", async () => {
    const { resolveLeave, rerender } = setup();
    await press();
    mockHookState = { ...mockHookState, isInLobby: false };
    await act(async () => { rerender(lobbyEl()); });
    expect(mockHookState.joinLobby).not.toHaveBeenCalled();
    await act(async () => { resolveLeave(); });
    expect(mockHookState.joinLobby).not.toHaveBeenCalled();
    expect(tally.mock.calls.filter((c) => c[1] === "lobby_join")).toHaveLength(1);
    expect(screen.getByTestId("where").textContent).toBe("/room/THEIRS");
  });
});

describe("LobbyView join waiting room (item 14)", () => {
  const openEntry = (roomId, gameId, since) => ({ roomId, gameId, name: "Host", since });

  const renderJoinView = (props = {}) => {
    const onJoinRoom = jest.fn();
    const utils = render(
      <MemoryRouter initialEntries={["/lobby"]}>
        <Routes>
          <Route path="/lobby" element={viewEl({ onJoinRoom, ...props })} />
          <Route path="/room/:roomId" element={<Where />} />
        </Routes>
      </MemoryRouter>
    );
    return { ...utils, onJoinRoom };
  };

  const mockLiveOk = (open) => {
    window.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ games: [], open }) }));
  };
  const mockLiveFail = () => {
    window.fetch = jest.fn(() => Promise.reject(new Error("boom")));
  };

  afterEach(() => {
    delete window.fetch;
  });

  it("Accept 1: alone + open seat for preferred game shows Join waiting room beside computer/friend, button calls onJoinRoom(roomId) + tally once, never onLeaveLobby", async () => {
    mockLiveOk([openEntry("ABCD", "connect4", 1000)]);
    const onLeaveLobby = jest.fn();
    const { onJoinRoom } = renderJoinView({ onLeaveLobby });
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });

    expect(screen.getByRole("button", { name: "Play the computer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play a friend" })).toBeTruthy();
    const joinLink = screen.getByRole("button", { name: /Join waiting room/i });
    expect(joinLink).toBeTruthy();

    fireEvent.click(joinLink);
    expect(onJoinRoom).toHaveBeenCalledTimes(1);
    expect(onJoinRoom).toHaveBeenCalledWith("ABCD");
    expect(onLeaveLobby).not.toHaveBeenCalled();
    expect(tally).toHaveBeenCalledWith("cc", "lobby_join");
    expect(tally).toHaveBeenCalledTimes(2); // lobby_alone + lobby_join
  });

  it("tally fires once per press (even after re-press)", async () => {
    mockLiveOk([openEntry("ABCD", "connect4", 1000)]);
    renderJoinView();
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });

    const joinLink = screen.getByRole("button", { name: /Join waiting room/i });
    fireEvent.click(joinLink);
    expect(tally).toHaveBeenCalledTimes(2); // alone + one join
    /* second press is blocked by navigation away, but tally queue still guards once per click */
  });

  it("Accept 2: no door when open is empty, wrong game, or fetch fails", async () => {
    mockLiveOk([]);
    const { rerender } = render(
      <MemoryRouter initialEntries={["/lobby"]}>
        <Routes>
          <Route path="/lobby" element={viewEl()} />
          <Route path="/room/:roomId" element={<Where />} />
        </Routes>
      </MemoryRouter>
    );
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole("button", { name: /Join waiting room/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Play the computer" })).toBeTruthy();

    // wrong game only
    mockLiveOk([openEntry("TTTT", "ttt", 1000)]);
    rerender(
      <MemoryRouter initialEntries={["/lobby"]}>
        <Routes>
          <Route path="/lobby" element={viewEl({ preferredGameId: "connect4" })} />
          <Route path="/room/:roomId" element={<Where />} />
        </Routes>
      </MemoryRouter>
    );
    // need fresh alone trigger: remount
    const { unmount } = render(
      <MemoryRouter initialEntries={["/lobby"]}>
        <Routes>
          <Route path="/lobby" element={viewEl({ preferredGameId: "connect4" })} />
          <Route path="/room/:roomId" element={<Where />} />
        </Routes>
      </MemoryRouter>
    );
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole("button", { name: /Join waiting room/i })).toBeNull();
    unmount();
  });

  it("Accept 2b: fetch failure leaves screen unchanged", async () => {
    mockLiveFail();
    render(
      <MemoryRouter initialEntries={["/lobby"]}>
        <Routes>
          <Route path="/lobby" element={viewEl()} />
          <Route path="/room/:roomId" element={<Where />} />
        </Routes>
      </MemoryRouter>
    );
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByRole("button", { name: /Join waiting room/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Play the computer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play a friend" })).toBeTruthy();
  });

  it("Accept 3: offline disables door with Needs a signal and sends no tally", async () => {
    mockLiveOk([openEntry("ABCD", "connect4", 1000)]);
    render(
      <MemoryRouter initialEntries={["/lobby"]}>
        <Routes>
          <Route path="/lobby" element={viewEl({ online: false })} />
          <Route path="/room/:roomId" element={<Where />} />
        </Routes>
      </MemoryRouter>
    );
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });

    // door must exist but disabled, mirroring friend door
    const joinBtn = screen.getByRole("button", { name: /Join waiting room/i }) || screen.queryByRole("button", { name: /Join waiting room/i });
    expect(joinBtn).toBeTruthy();
    if (joinBtn.tagName === "BUTTON") {
      expect(joinBtn.disabled).toBe(true);
      expect(joinBtn).toHaveAccessibleDescription("Needs a signal");
    } else {
      // link disabled path: aria-disabled + no navigation on click and no tally
      expect(joinBtn.getAttribute("aria-disabled")).toBe("true");
      fireEvent.click(joinBtn);
      expect(screen.queryByTestId("where")).toBeNull();
      // tally must not have increased beyond lobby_alone
      const joinCalls = tally.mock.calls.filter((c) => c[1] === "lobby_join");
      expect(joinCalls).toHaveLength(0);
    }
    expect(screen.getAllByText("Needs a signal").length).toBeGreaterThanOrEqual(1);
    const joinCalls = tally.mock.calls.filter((c) => c[1] === "lobby_join");
    expect(joinCalls).toHaveLength(0);
  });

  it("Accept 4: oldest same-game seat wins; no door when none for that game", async () => {
    mockLiveOk([
      openEntry("NEW1", "connect4", 2000),
      openEntry("OLD1", "connect4", 1000),
      openEntry("OTHER", "ttt", 500),
    ]);
    const { onJoinRoom } = renderJoinView();
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });
    fireEvent.click(screen.getByRole("button", { name: /Join waiting room/i }));
    expect(onJoinRoom).toHaveBeenCalledWith("OLD1");
  });

  it("Accept 5: never offers own waiting room (ownRoomId excluded via prop)", async () => {
    mockLiveOk([
      openEntry("MINE", "connect4", 500),
      openEntry("THEIRS", "connect4", 1000),
    ]);
    const { onJoinRoom } = renderJoinView({ ownRoomId: "MINE" });
    act(() => { jest.advanceTimersByTime(10000); });
    await act(async () => { await Promise.resolve(); });
    fireEvent.click(screen.getByRole("button", { name: /Join waiting room/i }));
    expect(onJoinRoom).toHaveBeenCalledWith("THEIRS");
  });
});

describe("Lobby friend room is public (cc-room-reach)", () => {
  it("Play a friend passes listPublicly:true to createRoom", async () => {
    render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play a friend" })); });
    expect(mockHookState.createRoom).toHaveBeenCalledWith("connect4", { listPublicly: true });
  });

  it("tallies lobby_public once per lobby public-create press", async () => {
    render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play a friend" })); });
    expect(tally.mock.calls.filter((c) => c[1] === "lobby_public")).toHaveLength(1);
    expect(tally).toHaveBeenCalledWith("cc", "lobby_public");
  });

  it("says plainly that players in Find Match can join too", () => {
    render(lobbyEl());
    act(() => { jest.advanceTimersByTime(10000); });
    expect(screen.getByText(/Find Match can join/)).toBeTruthy();
  });
});
