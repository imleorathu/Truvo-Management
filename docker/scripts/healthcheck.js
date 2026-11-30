#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const http = require("node:http");

const port = Number(process.env.PORT || 3000);
const host = "127.0.0.1";
const path = "/api/health";

const req = http.request(
  {
    host,
    port,
    path,
    method: "GET",
    timeout: 3000,
    headers: {
      Accept: "application/json",
    },
  },
  (res) => {
    let body = "";
    res.setEncoding("utf8");
    res.on("data", (chunk) => {
      body += chunk;
    });
    res.on("end", () => {
      if (res.statusCode !== 200) {
        console.error(`[healthcheck] unexpected status code: ${res.statusCode}`);
        process.exit(1);
      }
      try {
        const parsed = JSON.parse(body);
        if (parsed && parsed.status === "ok") {
          process.exit(0);
        }
        console.error("[healthcheck] unexpected health payload");
        process.exit(1);
      } catch {
        console.error("[healthcheck] invalid JSON response");
        process.exit(1);
      }
    });
  }
);

req.on("timeout", () => {
  console.error("[healthcheck] request timed out");
  req.destroy();
  process.exit(1);
});

req.on("error", (err) => {
  console.error(`[healthcheck] request failed: ${err.message}`);
  process.exit(1);
});

req.end();
