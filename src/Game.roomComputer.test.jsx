/**
 * @jest-environment-options {"url": "https://harkirat155.github.io/cc/"}
 */
import React from "react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Game from "./Game";
import { AppTooltipProvider } from "./components/ui/Tooltip";

window.React = React;

jest.mock("./hooks/useSocketGame", () => {
  const React = jest.requireActual("react");
  const actual = jest.requireActual("./hooks/useSocketGame");
  return {
    __esModule: true,
    default: function useFakeGame(args) {
      const real = actual.default(args);
      const [room, setRoom] = React.useState("ROOM1");
      const [gid, setGid] = React.useState(() => globalThis.__fakeStart || "connect4");
      const switchCalls = globalThis.__fake?.switchCalls || [];
      globalThis.__fake = { room, gid, botSlot: args.botSlot, switchCalls };
      return {
        ...real,
        roomId: room,
        isMultiplayer: !!room,
        player: room ? "X" : null,
        roster: room
          ? { X: { id: "host" }, O: null, spectators: [] }
          : { X: null, O: null, spectators: [] },
        gameState: { ...real.gameState, gameId: gid },
        leaveRoom: () =>
          new Promise((resolve) => {
            setRoom(null);
            setGid("ttt");
            resolve();
          }),
        switchGame: (id) => {
          globalThis.__fake.switchCalls.push(id);
          setGid(id);
          return Promise.resolve({ success: true, gameId: id });
        },
      };
    },
  };
});

const LocationProbe = () => {
  const { pathname, search } = useLocation();
  return <div data-testid="location-probe">{`${pathname}${search}`}</div>;
};

const renderRoom = () =>
  render(
    <AppTooltipProvider>
      <MemoryRouter initialEntries={["/room/ROOM1"]}>
        <LocationProbe />
        <Routes>
          <Route path="/" element={<Game />} />
          <Route path="/room/:roomId" element={<Game />} />
        </Routes>
      </MemoryRouter>
    </AppTooltipProvider>
  );

beforeEach(() => {
  globalThis.__fake = undefined;
  globalThis.__fakeStart = "connect4";
  window.matchMedia = jest.fn(() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
  window.scrollTo = jest.fn();
  window.localStorage.clear();
  window.navigator.sendBeacon = jest.fn(() => true);
});

describe("room Play the computer", () => {
  it("a non-ttt room's computer press ends on that game, with computer mode on", async () => {
    renderRoom();
    fireEvent.click(screen.getByRole("button", { name: "Play the computer" }));

    await waitFor(() => {
      expect(globalThis.__fake.room).toBeNull();
      expect(globalThis.__fake.botSlot).not.toBeNull();
      expect(globalThis.__fake.botSlot).toBeDefined();
      expect(globalThis.__fake.switchCalls).toContain("connect4");
      expect(globalThis.__fake.gid).toBe("connect4");
      expect(screen.getByTestId("location-probe").textContent).toBe("/?game=connect4");
    });
  });

  it("ttt room's computer press is unchanged", async () => {
    globalThis.__fakeStart = "ttt";
    renderRoom();
    fireEvent.click(screen.getByRole("button", { name: "Play the computer" }));

    await waitFor(() => {
      expect(globalThis.__fake.room).toBeNull();
      expect(globalThis.__fake.botSlot).not.toBeNull();
      expect(globalThis.__fake.botSlot).toBeDefined();
      expect(screen.getByTestId("location-probe").textContent).toBe("/");
    });
    expect(globalThis.__fake.switchCalls).toEqual([]);
    expect(globalThis.__fake.gid).toBe("ttt");
    expect(screen.getAllByRole("button", { name: /^Square/ })).toHaveLength(9);
  });

  it("plain Leave still leaves to home with no game", async () => {
    renderRoom();
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));

    await waitFor(() => {
      expect(globalThis.__fake.room).toBeNull();
      expect(screen.getByTestId("location-probe").textContent).toBe("/");
    });
    expect(globalThis.__fake.switchCalls).toEqual([]);
    expect(globalThis.__fake.botSlot).toBeNull();
  });
});
