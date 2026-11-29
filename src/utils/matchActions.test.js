import {
  getMatchActions,
  getMatchActionState,
  splitMatchActionsForLayout,
} from "./matchActions";

const keys = (actions) => actions.map((action) => action.key);

describe("match action state resolver", () => {
  test.each([
    [{}, "local.ready.clean"],
    [{ hasMoves: true }, "local.active.clean"],
    [{ canResetScore: true }, "local.ready.scored"],
    [{ hasMoves: true, canResetScore: true }, "local.active.scored"],
    [{ isMultiplayer: true }, "room.ready.clean"],
    [{ isMultiplayer: true, hasMoves: true }, "room.active.clean"],
    [{ isMultiplayer: true, canResetScore: true }, "room.ready.scored"],
    [
      { isMultiplayer: true, hasMoves: true, canResetScore: true },
      "room.active.scored",
    ],
  ])("derives %s as %s", (context, expectedKey) => {
    expect(getMatchActionState(context).key).toBe(expectedKey);
  });

  test("preserves existing local action availability", () => {
    const state = getMatchActionState({ canResetScore: true });

    expect(keys(getMatchActions(state))).toEqual(["reset", "create", "find"]);
  });

  test("only exposes share when a multiplayer room id exists", () => {
    const withoutRoom = getMatchActionState({ isMultiplayer: true });
    const withRoom = getMatchActionState({ isMultiplayer: true, roomId: "ABCDE" });

    expect(keys(getMatchActions(withoutRoom))).toEqual(["leave"]);
    expect(keys(getMatchActions(withRoom))).toEqual(["share", "leave"]);
  });

  test("keeps desktop inline while compact layout moves extras behind overflow", () => {
    const state = getMatchActionState({
      hasMoves: true,
      canResetScore: true,
    });
    const actions = getMatchActions(state);

    expect(keys(splitMatchActionsForLayout(actions, state).visibleActions)).toEqual([
      "new",
      "reset",
      "create",
      "find",
    ]);
    expect(
      keys(splitMatchActionsForLayout(actions, state, { compact: true }).visibleActions)
    ).toEqual(["new"]);
    expect(
      keys(splitMatchActionsForLayout(actions, state, { compact: true }).overflowActions)
    ).toEqual(["reset", "create", "find"]);
  });

  test("compact ready states keep two direct actions", () => {
    const state = getMatchActionState({});
    const actions = getMatchActions(state);
    const layout = splitMatchActionsForLayout(actions, state, { compact: true });

    expect(keys(layout.visibleActions)).toEqual(["create", "find"]);
    expect(layout.overflowActions).toEqual([]);
  });

  test("shows agentInvite only when multiplayer room holds X and O is empty", () => {
    const eligible = getMatchActionState({
      isMultiplayer: true,
      roomId: "ABCDE",
      holdsX: true,
      oEmpty: true,
    });
    const actions = getMatchActions(eligible);
    expect(keys(actions)).toEqual(["share", "computer", "agentInvite", "leave"]);
    expect(actions[1]).toMatchObject({
      key: "computer",
      label: "Play the computer",
      variant: "ghost",
      disabled: false,
    });
    expect(actions[2]).toMatchObject({
      key: "agentInvite",
      label: "Copy for an AI agent",
      variant: "ghost",
      disabled: false,
    });

    const moved = getMatchActionState({
      isMultiplayer: true,
      roomId: "ABCDE",
      holdsX: true,
      oEmpty: true,
      hasMoves: true,
    });
    expect(keys(getMatchActions(moved))).toEqual(["new", "share", "agentInvite", "leave"]);

    const spectator = getMatchActionState({
      isMultiplayer: true,
      roomId: "ABCDE",
      holdsX: false,
      oEmpty: true,
    });
    const full = getMatchActionState({
      isMultiplayer: true,
      roomId: "ABCDE",
      holdsX: true,
      oEmpty: false,
    });
    const local = getMatchActionState({
      isMultiplayer: false,
      roomId: "ABCDE",
      holdsX: true,
      oEmpty: true,
    });
    const noRoom = getMatchActionState({
      isMultiplayer: true,
      roomId: "",
      holdsX: true,
      oEmpty: true,
    });

    expect(keys(getMatchActions(spectator))).toEqual(["share", "leave"]);
    expect(keys(getMatchActions(full))).toEqual(["share", "leave"]);
    expect(keys(getMatchActions(local))).toEqual(["create", "find"]);
    expect(keys(getMatchActions(noRoom))).toEqual(["leave"]);
  });

  test("disables agentInvite offline with Needs a signal and moves it to overflow on compact", () => {
    const state = getMatchActionState({
      isMultiplayer: true,
      roomId: "ABCDE",
      holdsX: true,
      oEmpty: true,
    });
    const offlineActions = getMatchActions(state, {}, { online: false });
    expect(offlineActions[1]).toMatchObject({
      key: "computer",
      disabled: false,
      hint: undefined,
    });
    expect(offlineActions[2]).toMatchObject({
      key: "agentInvite",
      disabled: true,
      hint: "Needs a signal",
    });

    const layout = splitMatchActionsForLayout(offlineActions, state, { compact: true });
    expect(keys(layout.visibleActions)).toEqual(["share"]);
    expect(keys(layout.overflowActions)).toEqual(["computer", "agentInvite", "leave"]);
  });
});
