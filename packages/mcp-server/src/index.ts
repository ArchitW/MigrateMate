#!/usr/bin/env node
import { startServer } from "./server.js";

export async function start(): Promise<void> {
  await startServer();
}

await start();
