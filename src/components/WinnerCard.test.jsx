/**
 * @jest-environment-options {"url": "https://harkirat155.github.io/cc/"}
 */
import React from "react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { act, render, screen, fireEvent } from "@testing-library/react";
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
