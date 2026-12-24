import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { JoinOutcome, WifiNetwork } from "@shared/wifi/wifi.schema";
import { joinMutation } from "../mutations/reconnect.mutations";
import { refreshAfter, wifiQuery } from "../queries/reconnect.queries";

// Windows needs a few seconds after joining before it knows whether the network is online.
const SETTLE_MS = 8000;

export type JoinProblem = Exclude<JoinOutcome, "joined">;

// The network the candidate is on: typing its password, joining it, or reading why it failed.
type Chosen = {
  network: WifiNetwork;
  index: number;
  asksPassword: boolean;
  problem: JoinProblem | null;
};

const needsPassword = (network: WifiNetwork) => network.kind === "password" && !network.saved;

export function useWifi() {
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [settling, setSettling] = useState(false);
  const join = useMutation(joinMutation());
  const status = useQuery({
    ...wifiQuery(),
    refetchInterval: ({ state }) => (join.isPending ? false : refreshAfter(state.dataUpdateCount)),
  });

  useEffect(() => {
    if (!settling) return undefined;
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [settling]);

  const found = status.data?.networks ?? [];
  // A weak network can miss a scan; its row stays while the candidate is typing in it.
  const networks =
    chosen && !found.some(({ id }) => id === chosen.network.id)
      ? found.toSpliced(chosen.index, 0, { ...chosen.network, connected: false })
      : found;

  const connect = (network: WifiNetwork, password: string | null) => {
    const index = networks.findIndex(({ id }) => id === network.id);
    setChosen({ network, index, asksPassword: password !== null, problem: null });
    setSettling(false);
    const failed = (problem: JoinProblem) =>
      setChosen({
        network,
        index,
        asksPassword: problem === "wrongPassword" || problem === "passwordNeeded",
        problem,
      });
    join.mutate(
      { id: network.id, password },
      {
        onSuccess: (outcome) => {
          if (outcome !== "joined") {
            failed(outcome);
            return;
          }
          setChosen(null);
          setSettling(true);
        },
        onError: () => failed("failed"),
      },
    );
  };

  return {
    status,
    networks,
    chosen,
    settling,
    joiningId: join.isPending ? join.variables.id : null,
    choose: (network: WifiNetwork) => {
      if (!needsPassword(network)) {
        connect(network, null);
        return;
      }
      const index = networks.findIndex(({ id }) => id === network.id);
      setChosen({ network, index, asksPassword: true, problem: null });
    },
    connect,
    cancel: () => setChosen(null),
  };
}

export type WifiControls = ReturnType<typeof useWifi>;
