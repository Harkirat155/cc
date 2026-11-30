/**
 * @jest-environment-options {"url": "https://harkirat155.github.io/cc/"}
 */
import React from "react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import WinnerCard from "./WinnerCard";

window.matchMedia = jest.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

const show = (props) =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<WinnerCard winner="X" gameId="ttt" onReset={() => {}} {...props} />} />
        <Route path="/daily" element={<p>daily page</p>} />
      </Routes>
    </MemoryRouter>
  );
const beacons = () =>
  window.navigator.sendBeacon.mock.calls.map(([u]) => new window.URL(u).searchParams.get("e"));

const setOnLine = (v) =>
  Object.defineProperty(window.navigator, "onLine", { value: v, configurable: true });

beforeEach(() => {
  setOnLine(true);
  window.localStorage.clear();
  window.navigator.sendBeacon = jest.fn(() => true);
});

afterEach(() => {
  setOnLine(true);
});

it("leads a finished local game to today's puzzle and a friend, beside the rematch", () => {
  const onFriend = jest.fn();
  show({ onFriend });
  expect(screen.getByRole("button", { name: "Start new game" })).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: /Play a friend/ }));
  expect(onFriend).toHaveBeenCalledTimes(1);
  expect(beacons()).toEqual(["end_friend"]);

  fireEvent.click(screen.getByRole("link", { name: /Try today.s puzzle/ }));
  expect(beacons()).toContain("end_daily");
  expect(screen.getByText("daily page")).toBeTruthy();
});

it("offers no friend door when there is no handler, and nothing before a result", () => {
  const { unmount } = show({});
  expect(screen.queryByRole("button", { name: /Play a friend/ })).toBeNull();
  expect(screen.getByRole("link", { name: /Try today.s puzzle/ })).toBeTruthy();
  unmount();
  show({ winner: null, onFriend: () => {} });
  expect(screen.queryByRole("link", { name: /Try today.s puzzle/ })).toBeNull();
});

it("disables Play a friend with Needs a signal offline and restores it online", () => {
  setOnLine(false);
  const onFriend = jest.fn();
  show({ onFriend });

  const friendBtn = screen.getByRole("button", { name: /Play a friend/ });
  expect(friendBtn.disabled).toBe(true);
  expect(friendBtn.textContent).toContain("Needs a signal");
  expect(friendBtn).toHaveAccessibleDescription("Needs a signal");
  expect(friendBtn).not.toHaveClass("underline");
  expect(screen.getByText("Play a friend")).toHaveClass("underline");
  expect(screen.getByText("Needs a signal")).not.toHaveClass("underline");
  expect(screen.getByRole("link", { name: /Try today.s puzzle/ })).toHaveClass("underline");
  expect(screen.getByRole("button", { name: "Start new game" }).disabled).toBe(false);
  expect(screen.getByRole("button", { name: "Start new game" })).toHaveAccessibleDescription("");

  fireEvent.click(friendBtn);
  expect(onFriend).not.toHaveBeenCalled();
  expect(beacons()).toEqual([]);

  setOnLine(true);
  act(() => {
    window.dispatchEvent(new window.Event("online"));
  });
  expect(friendBtn.disabled).toBe(false);
  expect(friendBtn).toHaveAccessibleDescription("");
  expect(screen.queryByText("Needs a signal")).toBeNull();

  fireEvent.click(friendBtn);
  expect(onFriend).toHaveBeenCalledTimes(1);
  expect(beacons()).toEqual(["end_friend"]);

  setOnLine(false);
  act(() => {
    window.dispatchEvent(new window.Event("offline"));
  });
  expect(friendBtn.disabled).toBe(true);
  expect(friendBtn.textContent).toContain("Needs a signal");

  fireEvent.click(friendBtn);
  expect(onFriend).toHaveBeenCalledTimes(1);
  expect(beacons()).toEqual(["end_friend"]);
});

const noLevelDoor = () => screen.queryByRole("button", { name: /^Try (Easy|Medium|Hard)$/ });

it("offers the next level after beating the computer", () => {
  const onLevel = jest.fn();
  const { unmount } = show({
    opponent: { mode: "computer", level: "easy", humanSlot: 0 },
    onLevel,
  });
  fireEvent.click(screen.getByRole("button", { name: "Try Medium" }));
  expect(onLevel).toHaveBeenCalledWith("medium");
  expect(beacons()).toEqual(["end_harder"]);
  unmount();

  window.navigator.sendBeacon.mockClear();
  const onLevel2 = jest.fn();
  show({
    winner: "O",
    winnerSlot: 1,
    opponent: { mode: "computer", level: "medium", humanSlot: 1 },
    onLevel: onLevel2,
  });
  fireEvent.click(screen.getByRole("button", { name: "Try Hard" }));
  expect(onLevel2).toHaveBeenCalledWith("hard");
  expect(beacons()).toEqual(["end_harder"]);
});

it("offers an easier level after losing to the computer", () => {
  const onLevel = jest.fn();
  const { unmount } = show({
    winner: "O",
    winnerSlot: 1,
    opponent: { mode: "computer", level: "medium", humanSlot: 0 },
    onLevel,
  });
  fireEvent.click(screen.getByRole("button", { name: "Try Easy" }));
  expect(onLevel).toHaveBeenCalledWith("easy");
  expect(beacons()).toEqual(["end_easier"]);
  unmount();

  window.navigator.sendBeacon.mockClear();
  const onLevel2 = jest.fn();
  show({
    winner: "X",
    winnerSlot: 0,
    opponent: { mode: "computer", level: "hard", humanSlot: 1 },
    onLevel: onLevel2,
  });
  fireEvent.click(screen.getByRole("button", { name: "Try Medium" }));
  expect(onLevel2).toHaveBeenCalledWith("medium");
  expect(beacons()).toEqual(["end_easier"]);
});

it("offers no level door at the end of the range, or for two humans", () => {
  const cases = [
    { winner: "O", winnerSlot: "1", playerInfo: [{ label: "X" }, { label: "O" }], opponent: { mode: "computer", level: "hard", humanSlot: 1 } },
    { winner: "O", winnerSlot: 1, opponent: { mode: "computer", level: "easy", humanSlot: 0 } },
    { winner: "X", winnerSlot: 0, opponent: { mode: "human", level: "medium", humanSlot: 0 } },
    { winner: "X", winnerSlot: 0, isMultiplayer: true, opponent: { mode: "computer", level: "easy", humanSlot: 0 } },
  ];
  for (const props of cases) {
    const { unmount } = show({ ...props, onLevel: jest.fn() });
    expect(noLevelDoor()).toBeNull();
    unmount();
  }
});

it("offers a harder level on a draw below hard", () => {
  const onLevel = jest.fn();
  const { unmount } = show({
    winner: "draw",
    winnerSlot: "draw",
    opponent: { mode: "computer", level: "easy", humanSlot: 0 },
    onLevel,
  });
  expect(beacons()).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Try Medium" }));
  expect(onLevel).toHaveBeenCalledWith("medium");
  expect(beacons()).toEqual(["end_draw"]);
  unmount();

  window.navigator.sendBeacon.mockClear();
  const onLevel2 = jest.fn();
  show({
    winner: "draw",
    winnerSlot: "draw",
    opponent: { mode: "computer", level: "easy", humanSlot: 1 },
    onLevel: onLevel2,
  });
  expect(beacons()).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Try Medium" }));
  expect(onLevel2).toHaveBeenCalledWith("medium");
  expect(beacons()).toEqual(["end_draw"]);
});

it("offers Try Hard on a draw at medium and no door on hard", () => {
  const onLevel = jest.fn();
  const { unmount } = show({
    winner: "draw",
    winnerSlot: "draw",
    opponent: { mode: "computer", level: "medium", humanSlot: 0 },
    onLevel,
  });
  fireEvent.click(screen.getByRole("button", { name: "Try Hard" }));
  expect(onLevel).toHaveBeenCalledWith("hard");
  unmount();

  window.navigator.sendBeacon.mockClear();
  show({
    winner: "draw",
    winnerSlot: "draw",
    opponent: { mode: "computer", level: "hard", humanSlot: 0 },
    onLevel: jest.fn(),
  });
  expect(noLevelDoor()).toBeNull();
});

it("level door works offline", () => {
  setOnLine(false);
  const onLevel = jest.fn();
  show({
    onFriend: jest.fn(),
    opponent: { mode: "computer", level: "easy", humanSlot: 0 },
    onLevel,
  });
  const friendBtn = screen.getByRole("button", { name: /Play a friend/ });
  expect(friendBtn.disabled).toBe(true);
  expect(friendBtn.textContent).toContain("Needs a signal");

  const levelBtn = screen.getByRole("button", { name: "Try Medium" });
  expect(levelBtn.disabled).toBe(false);
  fireEvent.click(levelBtn);
  expect(onLevel).toHaveBeenCalledTimes(1);
  expect(onLevel).toHaveBeenCalledWith("medium");
  expect(beacons()).toEqual(["end_harder"]);
});

describe("Share win", () => {
  let prevBaseUrl;
  const TEXT = "Tic-Tac-Toe — I beat the computer on Easy. Play: https://harkirat155.github.io/cc/";

  beforeEach(() => {
    prevBaseUrl = globalThis.process.env.BASE_URL;
    globalThis.process.env.BASE_URL = "/cc/";
  });

  afterEach(() => {
    if (prevBaseUrl === undefined) {
      delete globalThis.process.env.BASE_URL;
    } else {
      globalThis.process.env.BASE_URL = prevBaseUrl;
    }
    delete navigator.share;
    delete navigator.clipboard;
  });

  it("shows Share win on a human win over the computer", () => {
    show({ winner: "X", winnerSlot: 0, opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    expect(screen.getByRole("button", { name: "Share win" })).toBeTruthy();
  });

  it("hides Share win on a draw", () => {
    show({ winner: "draw", winnerSlot: "draw", opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    expect(screen.queryByRole("button", { name: "Share win" })).toBeNull();
  });

  it("hides Share win on a loss", () => {
    show({ winner: "O", winnerSlot: 1, opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    expect(screen.queryByRole("button", { name: "Share win" })).toBeNull();
  });

  it("hides Share win on a two-human game", () => {
    show({ winner: "X", winnerSlot: 0, opponent: { mode: "human", level: "easy", humanSlot: 0 } });
    expect(screen.queryByRole("button", { name: "Share win" })).toBeNull();
  });

  it("hides Share win on an online game", () => {
    show({ winner: "X", winnerSlot: 0, isMultiplayer: true, opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    expect(screen.queryByRole("button", { name: "Share win" })).toBeNull();
  });

  it("shares the exact text with the link via navigator.share", async () => {
    navigator.share = jest.fn().mockResolvedValue();
    show({ winner: "X", winnerSlot: 0, opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Share win" }));
    });
    await waitFor(() => expect(navigator.share).toHaveBeenCalledTimes(1));
    expect(navigator.share).toHaveBeenCalledWith({ text: TEXT });
    expect(Object.keys(navigator.share.mock.calls[0][0])).toEqual(["text"]);
    expect(navigator.share.mock.calls[0][0]).not.toHaveProperty("url");
  });

  it("tallies computer_share once per press", async () => {
    navigator.share = jest.fn().mockResolvedValue();
    show({ winner: "X", winnerSlot: 0, opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Share win" }));
    });
    await waitFor(() => expect(beacons()).toEqual(["computer_share"]));
  });

  it("falls back to clipboard and shows Copied", async () => {
    delete navigator.share;
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    show({ winner: "X", winnerSlot: 0, opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Share win" }));
    });
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(TEXT));
    await waitFor(() => expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy());
  });

  it("works offline via clipboard", async () => {
    setOnLine(false);
    delete navigator.share;
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    show({ winner: "X", winnerSlot: 0, opponent: { mode: "computer", level: "easy", humanSlot: 0 } });
    expect(screen.getByRole("button", { name: "Share win" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Share win" }));
    });
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(TEXT));
  });
});
