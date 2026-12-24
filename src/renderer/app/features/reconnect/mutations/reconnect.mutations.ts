import { mutationOptions } from "@tanstack/react-query";
import { reconnectKeys, wifiQuery } from "../queries/reconnect.queries";
import { joinWifi, turnOnWifi } from "../services/reconnect.service";

// The adapter needs about this long to finish looking around.
const SCAN_MS = 3000;

// Forgotten at once, because its input holds the password.
export const joinMutation = () =>
  mutationOptions({
    mutationKey: reconnectKeys.join(),
    mutationFn: joinWifi,
    gcTime: 0,
    onSettled: (_data, _error, _input, _result, { client }) =>
      client.invalidateQueries({ queryKey: wifiQuery().queryKey }),
  });

export const turnOnMutation = () =>
  mutationOptions({
    mutationKey: reconnectKeys.turnOn(),
    mutationFn: turnOnWifi,
    onSettled: (_data, _error, _input, _result, { client }) =>
      client.invalidateQueries({ queryKey: wifiQuery().queryKey }),
  });

export const refreshMutation = () =>
  mutationOptions({
    mutationKey: reconnectKeys.refresh(),
    mutationFn: async (_input: void, { client }) => {
      await client.refetchQueries({ queryKey: wifiQuery().queryKey });
      await new Promise((resolve) => setTimeout(resolve, SCAN_MS));
      await client.refetchQueries({ queryKey: wifiQuery().queryKey });
    },
  });
