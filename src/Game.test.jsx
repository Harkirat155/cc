/**
 * @jest-environment-options {"url": "https://harkirat155.github.io/cc/"}
 */
import React from "react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { act, render, screen, fireEvent, within } from "@testing-library/react";
import Game from "./Game";
import { AppTooltipProvider } from "./components/ui/Tooltip";

jest.mock("@shared/ai/bot.js", () => {
  const actual = jest.requireActual("@shared/ai/bot.js");
  return {
    ...actual,
    chooseMove: (rules, state, slot) => rules.getLegalMoves(state, slot)[0] || null,
  };
});

// HistoryPanel relies on the bundler's automatic JSX runtime; Jest uses the classic one.
window.React = React;

const home = () =>
  render(
    <AppTooltipProvider><MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<Game />} />
        <Route path="/daily" element={<p>daily page</p>} />
        <Route path="/rush" element={<p>rush page</p>} />
      </Routes>
    </MemoryRouter></AppTooltipProvider>
  );
const beacons = () =>
  window.navigator.sendBeacon.mock.calls.map(([u]) => new window.URL(u).searchParams.get("e"));

beforeEach(() => {
  window.matchMedia = jest.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  window.scrollTo = jest.fn();
  window.localStorage.clear();
  window.navigator.sendBeacon = jest.fn(() => true);
});

describe("home doors", () => {
  it("offers today's puzzle, Rush, the computer and a friend, and counts each tap", () => {
    home();
    const doors = screen.getByRole("navigation", { name: "Ways to play" });
    expect(doors.textContent).toMatch(/Today.s puzzle/);
    expect(doors.textContent).toMatch(/Puzzle Rush/);
    expect(doors.textContent).toMatch(/Play the computer/);
    expect(doors.textContent).toMatch(/Play a friend/);

    fireEvent.click(screen.getByRole("button", { name: /Play the computer/ }));
    expect(beacons()).toContain("door_computer");
    expect(screen.getByRole("button", { name: "Computer" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("link", { name: /Puzzle Rush/ }));
    expect(beacons()).toContain("door_rush");
    expect(screen.getByText("rush page")).toBeTruthy();
  });

  it("opens the daily from its door", () => {
    home();
    fireEvent.click(screen.getByRole("link", { name: /Today.s puzzle/ }));
    expect(beacons()).toContain("door_daily");
    expect(screen.getByText("daily page")).toBeTruthy();
  });
});

describe("end of a local game", () => {
  it("shows today's puzzle and a friend door once someone wins", () => {
    home();
    const squares = () => screen.getAllByRole("button", { name: /^Square/ });
    expect(screen.queryByRole("link", { name: /Try today.s puzzle/ })).toBeNull();
    for (const i of [0, 3, 1, 4, 2]) fireEvent.click(squares()[i]);
    expect(screen.getByRole("status").textContent).toMatch(/wins/);
    expect(screen.getByRole("link", { name: /Try today.s puzzle/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Play a friend/ }));
    expect(beacons()).toContain("end_friend");
  });

  it("the level door saves the level and starts a new game", () => {
    window.localStorage.setItem(
      "cc.opponent",
      JSON.stringify({ mode: "computer", level: "easy", humanSlot: 0 })
    );
    jest.useFakeTimers();
    try {
      home();
      const squares = () => screen.getAllByRole("button", { name: /^Square/ });
      fireEvent.click(squares()[6]);
      act(() => { jest.advanceTimersByTime(500); });
      fireEvent.click(squares()[7]);
      act(() => { jest.advanceTimersByTime(500); });
      fireEvent.click(squares()[8]);

      expect(screen.getByRole("status").textContent).toMatch(/wins/);
      fireEvent.click(screen.getByRole("button", { name: "Try Medium" }));

      expect(JSON.parse(window.localStorage.getItem("cc.opponent")).level).toBe("medium");
      const levelGroup = screen.getByRole("group", { name: "Computer level" });
      expect(within(levelGroup).getByRole("button", { name: "Medium" }).getAttribute("aria-pressed")).toBe("true");
      expect(screen.getAllByRole("button", { name: /^Square .*Click or tap$/ })).toHaveLength(9);
      expect(beacons()).toEqual(["view", "vs_computer", "finished_ttt", "end_harder"]);
    } finally {
      jest.useRealTimers();
    }
  });
});
