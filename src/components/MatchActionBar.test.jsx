import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import MatchActionBar from "./MatchActionBar";

jest.mock("../hooks/useShare", () => ({
  __esModule: true,
  default: () => ({ copied: false, share: jest.fn(), shareUrl: "" }),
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
  });

  afterEach(() => {
    setOnLine(true);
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
});
