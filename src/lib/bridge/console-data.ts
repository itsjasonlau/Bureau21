import type { DailyContractView } from "@/lib/daily-contracts";

/** Everything the pilot console and the contracts panel show, as the game API sends it. */
export interface ConsoleData<State, Mission> {
  state: State | null;
  missions: Mission[];
  dailyContracts: DailyContractView[];
}

/** An API answer. Parts a route leaves out keep their last value. */
export type ConsolePayload<State, Mission> = { [Part in keyof ConsoleData<State, Mission>]?: ConsoleData<State, Mission>[Part] };

/** The one way an answer reaches the screen, on first load and after every action. */
export function withPayload<State, Mission>(
  current: ConsoleData<State, Mission>,
  payload: ConsolePayload<State, Mission>,
): ConsoleData<State, Mission> {
  return {
    state: payload.state ?? current.state,
    missions: payload.missions ?? current.missions,
    dailyContracts: payload.dailyContracts ?? current.dailyContracts,
  };
}
