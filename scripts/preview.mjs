import { createServer, request as proxyRequest } from "node:http";
import worker from "../worker/api.mjs";
import { createLocalD1 } from "./local-d1.mjs";

const DB = createLocalD1();
const port = Number(process.env.PORT || 3000);
const upstream = Number(process.env.NEXT_PORT || 3001);
const server = createServer(async (req, res) => {
  if (!req.url?.startsWith("/api/")) {
    const proxy = proxyRequest({ hostname: "127.0.0.1", port: upstream, path: req.url, method: req.method, headers: req.headers }, response => {
      res.writeHead(response.statusCode || 500, response.headers);
      response.pipe(res);
    });
    proxy.on("error", () => { res.writeHead(502); res.end("Inicie o Next na porta " + upstream); });
    req.pipe(proxy);
    return;
  }
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const request = new Request("http://localhost:" + port + req.url, {
      method: req.method, headers: req.headers,
      ...(body.length ? { body } : {}),
    });
    const response = await worker.fetch(request, { DB, LOCAL_PREVIEW: true });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500); res.end("Falha no ambiente local.");
  }
});
server.listen(port, "127.0.0.1", () => console.log("Prévia local em http://localhost:" + port));
