import { connect, type Socket } from "node:net";
import { neonConfig } from "@neondatabase/serverless";

/**
 * Lets the production Neon driver talk to a plain local Postgres: it looks like
 * a WebSocket to the driver and copies the bytes to a TCP socket.
 */
class TcpWebSocket extends EventTarget {
  static readonly OPEN = 1;
  binaryType = "arraybuffer";
  readyState = 0;
  private readonly socket: Socket;

  constructor(address: string) {
    super();
    const { hostname, port } = new URL(address);
    this.socket = connect(Number(port), hostname);
    this.socket.setNoDelay(true);
    this.socket.on("connect", () => {
      this.readyState = TcpWebSocket.OPEN;
      this.dispatchEvent(new Event("open"));
    });
    this.socket.on("data", (chunk) => {
      this.dispatchEvent(new MessageEvent("message", { data: new Uint8Array(chunk).buffer }));
    });
    this.socket.on("error", (error) => this.dispatchEvent(Object.assign(new Event("error"), { message: error.message })));
    this.socket.on("close", () => {
      this.readyState = 3;
      this.dispatchEvent(new Event("close"));
    });
  }

  send(data: Uint8Array): void {
    this.socket.write(new Uint8Array(data));
  }

  close(): void {
    this.socket.end();
  }
}

export function tunnelNeonToLocalPostgres(): void {
  neonConfig.webSocketConstructor = TcpWebSocket as unknown as typeof neonConfig.webSocketConstructor;
  neonConfig.wsProxy = (host, port) => `${host}:${port}`;
  neonConfig.useSecureWebSocket = false;
  neonConfig.pipelineConnect = false;
  neonConfig.pipelineTLS = false;
}
