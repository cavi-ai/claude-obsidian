// Desktop-only streaming POST over Node http(s). Reached through a lazy import
// behind Platform.isDesktop; Node builtins load through Electron's window.require.

type IncomingMessage = import("node:http").IncomingMessage;

export interface StreamTransportResult {
  status: number;
  /** The response body of a non-2xx status; empty on success. */
  errorBody: string;
}

export interface StreamTransport {
  /** Calls `onResponse` when the response headers arrive and `onChunk` with each decoded piece of a 2xx body. Rejects with an AbortError once `signal` aborts. */
  stream(
    url: string,
    headers: Record<string, string>,
    body: string,
    signal: AbortSignal | undefined,
    onChunk: (chunk: string) => void,
    onResponse: () => void,
  ): Promise<StreamTransportResult>;
}

export const nodeStreamTransport: StreamTransport = {
  async stream(url, headers, body, signal, onChunk, onResponse) {
    signal?.throwIfAborted();
    const nodeRequire = (window as { require: (m: string) => unknown }).require;
    const client = nodeRequire(url.startsWith("http:") ? "node:http" : "node:https") as typeof import("node:https");
    let close: () => void = () => undefined;
    const onAbort = (): void => close();
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await new Promise<IncomingMessage>((resolve, reject) => {
        const request = client.request(url, { method: "POST", headers }, (res) => {
          close = () => { res.destroy(new Error("Aborted")); };
          resolve(res);
        });
        close = () => { request.destroy(new Error("Aborted")); };
        request.on("error", reject);
        request.end(body);
      });
      onResponse();
      response.setEncoding("utf8");
      const status = response.statusCode ?? 0;
      const ok = status >= 200 && status < 300;
      let errorBody = "";
      // Leaving the loop early, by a throw from onChunk included, destroys the connection.
      for await (const chunk of response as AsyncIterable<string>) {
        if (ok) onChunk(chunk);
        else errorBody += chunk;
      }
      return { status, errorBody };
    } catch (error) {
      if (signal?.aborted) throw new DOMException("The request was aborted.", "AbortError");
      throw error;
    } finally {
      signal?.removeEventListener("abort", onAbort);
    }
  },
};
