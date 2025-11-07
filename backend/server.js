import express from "express";
import http from "http";
import { WebSocketServer } from "ws";
import dotenv from "dotenv";

import app from "./src/app.js";
import MetricsCollector from "./src/services/metricsCollector.js";

dotenv.config();

const PORT = process.env.PORT || 3001;

// Create HTTP server
const server = http.createServer(app);

// WebSocket for real-time updates (like live traffic monitoring)
const wss = new WebSocketServer({ server });

// Store active connections
const clients = new Set();

wss.on("connection", (ws) => {
  console.log("📡 Client connected for real-time updates");
  clients.add(ws);

  // Send initial server state
  ws.send(
    JSON.stringify({
      type: "INITIAL_STATE",
      data: MetricsCollector.getAllServers(),
    })
  );

  ws.on("close", () => {
    console.log("📡 Client disconnected");
    clients.delete(ws);
  });
});

// Broadcast updates to all connected clients (like stock ticker updates)
const broadcast = (data) => {
  const message = JSON.stringify(data);
  clients.forEach((client) => {
    if (client.readyState === 1) {
      // WebSocket.OPEN
      client.send(message);
    }
  });
};

// Start metrics collection with broadcasting
MetricsCollector.startCollection((metrics) => {
  broadcast({
    type: "METRICS_UPDATE",
    data: metrics,
  });
});

// Handle graceful shutdown
process.on("SIGTERM", () => {
  console.log("🛑 Shutting down gracefully...");
  MetricsCollector.stopCollection();
  server.close(() => {
    console.log("✅ Server closed");
    process.exit(0);
  });
});

server.listen(PORT, () => {
  console.log(`🚀 ML Load Balancer Backend running on port ${PORT}`);
  console.log(`🌐 Environment: ${process.env.NODE_ENV}`);
  console.log(
    `📊 Metrics collection: ${process.env.METRICS_INTERVAL}ms intervals`
  );
});
