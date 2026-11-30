import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import MatchActionBar from "./MatchActionBar";
import { tally } from "../lib/tally";

jest.mock("../hooks/useShare", () => ({
  __esModule: true,
  default: () => ({ copied: false, share: jest.fn(), shareUrl: "" }),
}));

jest.mock("../lib/tally", () => ({
  tally: jest.fn(),
}));

const setViewportWidth = (width) => {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
};

const setOnLine = (v) =>
  Object.defineProperty(window.navigator, "onLine", { value: v, configurable: true });

const renderActionBar = (props = {}) =>
  render(
    <MatchActionBar
      hasMoves={false}
      canResetScore={false}
      isMultiplayer={false}
      roomId=""
      onNewGame={jest.fn()}
      onResetScores={jest.fn()}
      onCreateMatch={jest.fn()}
      onFindMatch={jest.fn()}
      onLeaveRoom={jest.fn()}
      {...props}
    />
  );

describe("MatchActionBar", () => {
  beforeEach(() => {
    setViewportWidth(1024);
    setOnLine(true);
    tally.mockClear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    setOnLine(true);
    delete navigator.clipboard;
    jest.useRealTimers();
  });

  test("renders all actions inline on desktop", () => {
    renderActionBar({ hasMoves: true, canResetScore: true });

    expect(screen.getByRole("button", { name: "New Game" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset Scores" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create Match" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Find Match" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /more match actions/i })
    ).not.toBeInTheDocument();
  });

  test("caps mobile scored state to a primary action and overflow menu", () => {
    const onResetScores = jest.fn();
    setViewportWidth(375);
    renderActionBar({ hasMoves: true, canResetScore: true, onResetScores });

    expect(screen.getByRole("button", { name: "New Game" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /more match actions/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reset Scores" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create Match" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Find Match" })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /more match actions/i }));

    expect(screen.getByRole("menu", { name: /more match actions/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Reset Scores" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Create Match" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Find Match" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("menuitem", { name: "Reset Scores" }));

    expect(onResetScores).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("menu", { name: /more match actions/i })
    ).not.toBeInTheDocument();
  });

  test("keeps two direct mobile actions for ready states", () => {
    setViewportWidth(375);
    renderActionBar();

    expect(screen.getByRole("button", { name: "Create Match" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Find Match" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /more match actions/i })
    ).not.toBeInTheDocument();
  });

  test("disables Create Match and Find Match offline and restores them online", () => {
    setOnLine(false);
    const onCreateMatch = jest.fn();
    const onFindMatch = jest.fn();
    renderActionBar({ hasMoves: true, canResetScore: true, onCreateMatch, onFindMatch });

    const createBtn = screen.getByRole("button", { name: "Create Match" });
    const findBtn = screen.getByRole("button", { name: "Find Match" });
    expect(createBtn).toBeDisabled();
    expect(findBtn).toBeDisabled();
    expect(createBtn).toHaveTextContent("Needs a signal");
    expect(findBtn).toHaveTextContent("Needs a signal");
    expect(createBtn).toHaveAccessibleDescription("Needs a signal");
    expect(findBtn).toHaveAccessibleDescription("Needs a signal");
    expect(screen.getByRole("button", { name: "New Game" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "New Game" })).toHaveAccessibleDescription("");
    expect(screen.getByRole("button", { name: "Reset Scores" })).toBeEnabled();

    fireEvent.click(createBtn);
    fireEvent.click(findBtn);
    expect(onCreateMatch).not.toHaveBeenCalled();
    expect(onFindMatch).not.toHaveBeenCalled();

    setOnLine(true);
    act(() => {
      window.dispatchEvent(new window.Event("online"));
    });
    expect(createBtn).toBeEnabled();
    expect(findBtn).toBeEnabled();
    expect(createBtn).toHaveAccessibleDescription("");
    expect(findBtn).toHaveAccessibleDescription("");
    expect(screen.queryByText("Needs a signal")).not.toBeInTheDocument();

    fireEvent.click(createBtn);
    fireEvent.click(findBtn);
    expect(onCreateMatch).toHaveBeenCalledTimes(1);
    expect(onFindMatch).toHaveBeenCalledTimes(1);

    setOnLine(false);
    act(() => {
      window.dispatchEvent(new window.Event("offline"));
    });
    expect(createBtn).toBeDisabled();
    expect(findBtn).toBeDisabled();
  });

  test("disables Create Match and Find Match inside the overflow menu when offline", () => {
    setViewportWidth(375);
    setOnLine(false);
    const onCreateMatch = jest.fn();
    const onFindMatch = jest.fn();
    renderActionBar({ hasMoves: true, canResetScore: true, onCreateMatch, onFindMatch });

    const moreBtn = screen.getByRole("button", { name: /more match actions/i });
    expect(moreBtn).toHaveAccessibleDescription("Needs a signal");
    fireEvent.click(moreBtn);
    const createItem = screen.getByRole("menuitem", { name: "Create Match" });
    const findItem = screen.getByRole("menuitem", { name: "Find Match" });
    expect(createItem).toBeDisabled();
    expect(findItem).toBeDisabled();
    expect(createItem).toHaveTextContent("Needs a signal");
    expect(findItem).toHaveTextContent("Needs a signal");
    expect(createItem).toHaveAccessibleDescription("Needs a signal");
    expect(findItem).toHaveAccessibleDescription("Needs a signal");
    expect(screen.getByRole("menuitem", { name: "Reset Scores" })).toBeEnabled();
    expect(screen.getByRole("menuitem", { name: "Reset Scores" })).toHaveAccessibleDescription("");

    fireEvent.click(createItem);
    fireEvent.click(findItem);
    expect(onCreateMatch).not.toHaveBeenCalled();
    expect(onFindMatch).not.toHaveBeenCalled();

    setOnLine(true);
    act(() => {
      window.dispatchEvent(new window.Event("online"));
    });
    expect(createItem).toBeEnabled();
    expect(findItem).toBeEnabled();
    expect(moreBtn).toHaveAccessibleDescription("");
    expect(createItem).toHaveAccessibleDescription("");
    expect(findItem).toHaveAccessibleDescription("");
    expect(screen.queryByText("Needs a signal")).not.toBeInTheDocument();
  });

  test("omits offline description on More when all overflow items are enabled", () => {
    setViewportWidth(375);
    setOnLine(false);
    renderActionBar({
      hasMoves: true,
      canResetScore: true,
      isMultiplayer: true,
      roomId: "ABC12",
    });

    expect(
      screen.getByRole("button", { name: /more match actions/i })
    ).toHaveAccessibleDescription("");
    expect(screen.queryByText("Needs a signal")).not.toBeInTheDocument();
  });

  test("shows Copy for an AI agent only for X in an open room, copies exact text, sets Copied for 2s, and tallies once", async () => {
    jest.useFakeTimers();
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    renderActionBar({
      isMultiplayer: true,
      roomId: "ABCDE",
      gameId: "ttt",
      player: "X",
      roster: { X: "s1", O: null, spectators: [] },
    });

    const btn = screen.getByRole("button", { name: "Copy for an AI agent" });
    await act(async () => {
      fireEvent.click(btn);
    });

    const expected =
      "Please take the open seat in my CrissCross Tic-Tac-Toe game (game id `ttt`). Room code: ABCDE. You are O. The protocol is at https://harkirat155.github.io/cc/llms.txt: open wss://cc-api.harkirat-hira.workers.dev/ws/room/ABCDE, join with joinRoom (no token is needed for this room), and play legal moves until status is not active.";
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(expected);
    expect(tally).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "agent_invite");
    expect(window.sessionStorage.getItem("agentInvite:ABCDE")).toBe("1");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Copy for an AI agent" })).toBeInTheDocument();
  });

  test("shows read-only selectable box when clipboard rejects", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockRejectedValue(new Error("denied")) },
    });

    renderActionBar({
      isMultiplayer: true,
      roomId: "ABCDE",
      gameId: "checkers",
      player: "X",
      roster: { X: "s1", O: null, spectators: [] },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy for an AI agent" }));
    });

    expect(tally).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "agent_invite");
    expect(screen.getByText("Copy failed: select the text")).toBeInTheDocument();
    const box = screen.getByRole("textbox", { name: "Invite text for an AI agent" });
    expect(box.readOnly).toBe(true);
    expect(box.value).toContain("CrissCross Checkers game (game id `checkers`). Room code: ABCDE.");
    expect(window.sessionStorage.getItem("agentInvite:ABCDE")).toBe("1");
  });

  test("shows read-only selectable box when clipboard API is missing", async () => {
    delete navigator.clipboard;

    renderActionBar({
      isMultiplayer: true,
      roomId: "ABCDE",
      gameId: "five",
      player: "X",
      roster: { X: "s1", O: null, spectators: [] },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy for an AI agent" }));
    });

    expect(screen.getByText("Copy failed: select the text")).toBeInTheDocument();
    const box = screen.getByRole("textbox", { name: "Invite text for an AI agent" });
    expect(box.readOnly).toBe(true);
    expect(box.value).toContain("CrissCross Five in a Row game (game id `five`). Room code: ABCDE.");
  });

  test("disables Copy for an AI agent offline with Needs a signal", () => {
    setOnLine(false);
    renderActionBar({
      isMultiplayer: true,
      roomId: "ABCDE",
      gameId: "ttt",
      player: "X",
      roster: { X: "s1", O: null, spectators: [] },
    });

    const btn = screen.getByRole("button", { name: "Copy for an AI agent" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAccessibleDescription("Needs a signal");
    expect(screen.getByRole("button", { name: "Share Room" })).toBeEnabled();
  });

  test("hides Copy for an AI agent for O, spectators, full rooms, local play, or missing roomId", () => {
    const { rerender } = renderActionBar({
      isMultiplayer: true,
      roomId: "ABCDE",
      player: "O",
      roster: { X: "s1", O: "s2", spectators: [] },
    });
    expect(screen.queryByRole("button", { name: "Copy for an AI agent" })).not.toBeInTheDocument();

    rerender(
      <MatchActionBar
        isMultiplayer
        roomId="ABCDE"
        player="X"
        roster={{ X: "s1", O: "s2", spectators: [] }}
      />
    );
    expect(screen.queryByRole("button", { name: "Copy for an AI agent" })).not.toBeInTheDocument();

    rerender(
      <MatchActionBar
        isMultiplayer={false}
        roomId="ABCDE"
        player="X"
        roster={{ X: "s1", O: null, spectators: [] }}
      />
    );
    expect(screen.queryByRole("button", { name: "Copy for an AI agent" })).not.toBeInTheDocument();

    rerender(
      <MatchActionBar
        isMultiplayer
        roomId=""
        player="X"
        roster={{ X: "s1", O: null, spectators: [] }}
      />
    );
    expect(screen.queryByRole("button", { name: "Copy for an AI agent" })).not.toBeInTheDocument();
  });

  const loneHost = {
    isMultiplayer: true,
    roomId: "ABCDE",
    player: "X",
    roster: { X: "s1", O: null, spectators: [] },
    hasMoves: false,
  };

  test("offers the computer to a lone host", () => {
    renderActionBar(loneHost);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Share Room",
      "Play the computer",
      "Copy for an AI agent",
      "Leave",
    ]);
  });

  test.each([
    ["O is seated", { roster: { X: "s1", O: "s2", spectators: [] } }],
    ["there are moves", { hasMoves: true }],
    ["joiner", { player: "O", roster: { X: "s1", O: "s2", spectators: [] } }],
    ["spectator", { player: null, roster: { X: "s1", O: null, spectators: ["s3"] } }],
  ])("hides Play the computer when %s", (_label, patch) => {
    renderActionBar({ ...loneHost, ...patch });
    expect(screen.queryByRole("button", { name: "Play the computer" })).not.toBeInTheDocument();
  });

  test("room_computer leaves and starts the computer", () => {
    const onComputer = jest.fn();
    renderActionBar({ ...loneHost, onComputer });

    fireEvent.click(screen.getByRole("button", { name: "Play the computer" }));
    expect(tally).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "room_computer");
    expect(onComputer).toHaveBeenCalledTimes(1);
  });

  test("computer works offline", () => {
    setOnLine(false);
    const onComputer = jest.fn();
    setViewportWidth(1280);
    const { unmount } = renderActionBar({ ...loneHost, onComputer });

    const btn = screen.getByRole("button", { name: "Play the computer" });
    expect(btn).toBeEnabled();
    expect(btn).toHaveAccessibleDescription("");
    expect(screen.getByRole("button", { name: "Share Room" })).toBeEnabled();
    fireEvent.click(btn);
    expect(tally).toHaveBeenCalledWith("cc", "room_computer");
    unmount();

    for (const width of [360, 390]) {
      setViewportWidth(width);
      const { unmount: unmountCompact } = renderActionBar({ ...loneHost, onComputer });
      fireEvent.click(screen.getByRole("button", { name: /more match actions/i }));
      const item = screen.getByRole("menuitem", { name: "Play the computer" });
      expect(item).toBeEnabled();
      expect(item).toHaveAccessibleDescription("");
      fireEvent.click(item);
      unmountCompact();
    }
    expect(onComputer).toHaveBeenCalledTimes(3);
  });

  test("shows Undo only when canTakeBack, and a press calls onTakeBack and tallies cc undo_computer once", () => {
    const onTakeBack = jest.fn();
    renderActionBar({ canTakeBack: true, onTakeBack });

    const btn = screen.getByRole("button", { name: "Undo" });
    fireEvent.click(btn);

    expect(onTakeBack).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "undo_computer");
  });

  test("hides Undo when canTakeBack is false", () => {
    renderActionBar({ canTakeBack: false, onTakeBack: jest.fn() });

    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  });
});
