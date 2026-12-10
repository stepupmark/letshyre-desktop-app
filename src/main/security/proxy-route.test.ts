import { expect, test } from "vitest";
import { proxyFlag } from "./proxy-route";

test("a proxied route is flagged by kind, without its address", () => {
  expect(proxyFlag("DIRECT")).toBeNull();
  expect(proxyFlag("")).toBeNull();
  expect(proxyFlag("PROXY 10.0.0.2:8080; DIRECT")).toBe("apiProxy:PROXY");
  expect(proxyFlag("HTTPS a:443;SOCKS5 b:1080; PROXY c:80")).toBe("apiProxy:HTTPS,SOCKS5,PROXY");
});
