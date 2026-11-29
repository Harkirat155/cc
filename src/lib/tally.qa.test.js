/**
 * @jest-environment-options {"url": "https://harkirat155.github.io/cc/"}
 */
import { tally } from "./tally";

beforeEach(() => {
  window.history.pushState(null, "", "/cc/");
  window.localStorage.clear();
  window.navigator.sendBeacon = jest.fn(() => true);
  window.fetch = jest.fn(() => Promise.resolve());
});

test("?qa=1 sets the flag and suppresses every beacon", () => {
  window.history.pushState(null, "", "/cc/?qa=1");
  tally("cc", "view");
  tally("cc", "door_daily");
  expect(window.localStorage.getItem("tally:qa")).toBe("1");
  expect(window.navigator.sendBeacon).not.toHaveBeenCalled();
  expect(window.fetch).not.toHaveBeenCalled();
});

test("flag stays set after the param is gone (reload)", () => {
  window.history.pushState(null, "", "/cc/?qa=1");
  tally("cc", "view");
  expect(window.localStorage.getItem("tally:qa")).toBe("1");
  window.navigator.sendBeacon.mockClear();
  window.fetch.mockClear();
  window.history.pushState(null, "", "/cc/");
  tally("cc", "view");
  tally("cc", "door_daily");
  expect(window.navigator.sendBeacon).not.toHaveBeenCalled();
  expect(window.fetch).not.toHaveBeenCalled();
});

test("?qa=0 clears the flag and beacons resume", () => {
  window.localStorage.setItem("tally:qa", "1");
  window.history.pushState(null, "", "/cc/?qa=0");
  tally("cc", "view");
  expect(window.localStorage.getItem("tally:qa")).toBeNull();
  expect(window.navigator.sendBeacon).toHaveBeenCalledWith(
    "https://tally.harkirat-hira.workers.dev/hit?p=cc&e=view&u=1"
  );
  window.navigator.sendBeacon.mockClear();
  window.history.pushState(null, "", "/cc/");
  tally("cc", "view");
  expect(window.navigator.sendBeacon).toHaveBeenCalled();
});

test("no flag sends normally", () => {
  tally("cc", "view");
  expect(window.navigator.sendBeacon).toHaveBeenCalledWith(
    "https://tally.harkirat-hira.workers.dev/hit?p=cc&e=view&u=1"
  );
});
