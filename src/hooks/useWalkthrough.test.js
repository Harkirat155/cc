import { act, renderHook } from "@testing-library/react";
import { tally } from "../lib/tally";
import useWalkthrough from "./useWalkthrough";

jest.mock("../lib/tally", () => ({ tally: jest.fn() }));

const SEEN_KEY = "crisscross_walkthrough_seen_v1";

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
});

describe("useWalkthrough tour steps", () => {
  test("step targets are in order, ending with opponent", () => {
    const { result } = renderHook(() => useWalkthrough());
    expect(result.current.steps.map((s) => s.target)).toEqual([
      '[data-tour="navbar"]',
      '[data-tour="status"]',
      '[data-tour="board"]',
      '[data-tour="menu"]',
      '[data-tour="panels"]',
      '[data-tour="opponent"]',
    ]);
  });

  test("last step targets opponent and names the computer path in order", () => {
    const { result } = renderHook(() => useWalkthrough());
    const last = result.current.steps[result.current.steps.length - 1];
    expect(last.target).toBe('[data-tour="opponent"]');
    expect(last.title).toBe("Play the computer");
    const names = ["Play the computer", "Easy", "Medium", "Hard"];
    const combined = `${last.title} ${last.content}`;
    let from = 0;
    for (const name of names) {
      const at = combined.indexOf(name, from);
      expect(at).toBeGreaterThanOrEqual(0);
      from = at + name.length;
    }
    const easy = last.content.indexOf("Easy");
    const medium = last.content.indexOf("Medium");
    const hard = last.content.indexOf("Hard");
    expect(easy).toBeGreaterThanOrEqual(0);
    expect(medium).toBeGreaterThan(easy);
    expect(hard).toBeGreaterThan(medium);
  });

  test("menu step says the queue may be empty and still names Find Match", () => {
    const { result } = renderHook(() => useWalkthrough());
    const menu = result.current.steps.find((s) => s.target === '[data-tour="menu"]');
    expect(menu.content).toContain("Find Match");
    expect(menu.content).toContain("queue may be empty");
  });

  test("tallies the computer step only on step:before", () => {
    const { result } = renderHook(() => useWalkthrough());
    expect(tally).not.toHaveBeenCalled();

    const board = result.current.steps.find((s) => s.target === '[data-tour="board"]');
    act(() => {
      result.current.handleCallback({ type: "step:before", status: "running", step: board });
    });
    expect(tally).not.toHaveBeenCalled();

    const opponent = result.current.steps[result.current.steps.length - 1];
    act(() => {
      result.current.handleCallback({ type: "step:before", status: "running", step: opponent });
    });
    expect(tally).toHaveBeenCalledTimes(1);
    expect(tally).toHaveBeenCalledWith("cc", "tour_computer");
  });

  test("missing anchor sets no tally and no seen flag; finish still marks seen", () => {
    const { result } = renderHook(() => useWalkthrough());
    const opponent = result.current.steps[result.current.steps.length - 1];
    act(() => {
      result.current.handleCallback({ type: "error:target_not_found", step: opponent });
    });
    expect(tally).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(SEEN_KEY)).toBeNull();

    act(() => {
      result.current.restart();
    });
    act(() => {
      result.current.handleCallback({ type: "tour:end", status: "finished" });
    });
    expect(window.localStorage.getItem(SEEN_KEY)).toBe("1");
    expect(result.current.run).toBe(false);
  });

  test("skipped marks seen and restart clears it", () => {
    const { result } = renderHook(() => useWalkthrough());
    act(() => {
      result.current.handleCallback({ type: "tour:end", status: "skipped" });
    });
    expect(window.localStorage.getItem(SEEN_KEY)).toBe("1");

    act(() => {
      result.current.restart();
    });
    expect(window.localStorage.getItem(SEEN_KEY)).toBeNull();
  });
});

describe("useWalkthrough auto-run on first visit", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.clear();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test("starts the tour 800 ms after mount when the seen flag is unset", () => {
    const { result } = renderHook(() => useWalkthrough());
    expect(result.current.run).toBe(false);
    act(() => {
      jest.advanceTimersByTime(799);
    });
    expect(result.current.run).toBe(false);
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.run).toBe(true);
  });

  test("never auto-runs when the seen flag is set", () => {
    window.localStorage.setItem(SEEN_KEY, "1");
    const { result } = renderHook(() => useWalkthrough());
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(result.current.run).toBe(false);
  });
});
