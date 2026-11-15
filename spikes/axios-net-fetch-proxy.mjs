// Spike: axios on Electron's net.fetch, so requests follow the system proxy.
// Run with: pnpm exec electron spikes/axios-net-fetch-proxy.mjs
import { createServer, request as httpRequest } from "node:http";
import axios, { isAxiosError, isCancel } from "axios";
import { app, net, session } from "electron";

const listen = (server) =>
  new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));

const attempt = async (run) => {
  try {
    return await run();
  } catch (error) {
    return `failed: ${error.code ?? error.message}`;
  }
};

const run = async () => {
  const target = createServer((request, response) => {
    if (request.url === "/slow") {
      setTimeout(() => response.end("late"), 5000);
      return;
    }
    if (request.url === "/missing") {
      response.writeHead(404).end();
      return;
    }
    let size = 0;
    request.on("data", (chunk) => (size += chunk.length));
    request.on("end", () => {
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify({ auth: request.headers.authorization ?? null, size }));
    });
  });
  const targetPort = await listen(target);

  let proxied = 0;
  const proxy = createServer((request, response) => {
    proxied += 1;
    const upstream = httpRequest(
      request.url,
      { method: request.method, headers: request.headers },
      (upstreamResponse) => {
        response.writeHead(upstreamResponse.statusCode, upstreamResponse.headers);
        upstreamResponse.pipe(response);
      },
    );
    upstream.on("error", () => response.destroy());
    request.pipe(upstream);
  });
  const proxyPort = await listen(proxy);

  // Chromium bypasses proxies for loopback unless told otherwise.
  await session.defaultSession.setProxy({
    proxyRules: `http://127.0.0.1:${proxyPort}`,
    proxyBypassRules: "<-loopback>",
  });

  const client = axios.create({
    baseURL: `http://127.0.0.1:${targetPort}`,
    adapter: "fetch",
    env: { fetch: (input, init) => net.fetch(input, init), Request, Response },
    timeout: 3000,
  });
  client.interceptors.request.use((config) => {
    config.headers.set("Authorization", "Bearer spike");
    return config;
  });

  const results = {};

  results.jsonThroughProxy = await attempt(async () => {
    const { data } = await client.get("/json");
    return data.auth === "Bearer spike" && proxied === 1;
  });

  results.binaryUpload = await attempt(async () => {
    const { data } = await client.put("/upload", new Uint8Array(1024 * 1024).buffer, {
      headers: { "Content-Type": "application/octet-stream" },
    });
    return data.size === 1024 * 1024;
  });

  results.errorStatus = await attempt(async () => {
    const error = await client.get("/missing").catch((caught) => caught);
    return isAxiosError(error) && error.response?.status === 404;
  });

  results.abortSignal = await attempt(async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 200);
    const error = await client
      .get("/slow", { signal: controller.signal })
      .catch((caught) => caught);
    return isCancel(error);
  });

  results.timeout = await attempt(async () => {
    const error = await client.get("/slow", { timeout: 300 }).catch((caught) => caught);
    return error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
  });

  console.log(JSON.stringify({ proxiedRequests: proxied, ...results }, null, 2));
};

app
  .whenReady()
  .then(run)
  .catch((error) => console.error(error))
  .finally(() => app.exit(0));
