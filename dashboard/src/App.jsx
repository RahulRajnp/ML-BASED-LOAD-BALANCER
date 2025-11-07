import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import {
  Server,
  Cpu,
  MemoryStick,
  Network,
  Activity,
  Plus,
  Play,
  Pause,
} from "lucide-react";
import { fetchPrediction } from "./services/api.js";

// Constants
const SIMULATION_INTERVAL = 2000;
const DEFAULT_CONFIDENCE = 75;
const MAX_HISTORY_SIZE = 19;
const CPU_THRESHOLD = 90;
const MEMORY_THRESHOLD = 90;
const LATENCY_THRESHOLD = 200;

// Initial server state
const initialServers = [
  {
    id: 0,
    name: "Server-A",
    cpu: 45,
    memory: 60,
    latency: 120,
    requests: 0,
    status: "healthy",
  },
  {
    id: 1,
    name: "Server-B",
    cpu: 70,
    memory: 45,
    latency: 95,
    requests: 0,
    status: "healthy",
  },
  {
    id: 2,
    name: "Server-C",
    cpu: 30,
    memory: 80,
    latency: 150,
    requests: 0,
    status: "healthy",
  },
];
const App = () => {
  // State Management
  const [servers, setServers] = useState(initialServers);
  const [isRunning, setIsRunning] = useState(false);
  const [totalRequests, setTotalRequests] = useState(0);
  const [prediction, setPrediction] = useState(null);
  const [trafficHistory, setTrafficHistory] = useState([]);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const intervalRef = useRef(null);

  const getServerStatus = (cpu, memory, latency) => {
    if (cpu > 90 || memory > 90) return "overloaded";
    if (cpu > 80 || memory > 80 || latency > 200) return "warning";
    return "healthy";
  };

  // Server Metrics Update
  const updateServerMetrics = () => {
    setServers((prev) =>
      prev.map((server) => {
        const newCpu = Math.min(
          95,
          Math.max(20, server.cpu + (Math.random() - 0.5) * 10)
        );
        const newMemory = Math.min(
          90,
          Math.max(30, server.memory + (Math.random() - 0.5) * 8)
        );
        const newLatency = Math.min(
          300,
          Math.max(50, server.latency + (Math.random() - 0.5) * 20)
        );

        return {
          ...server,
          cpu: newCpu,
          memory: newMemory,
          latency: newLatency,
          status: getServerStatus(newCpu, newMemory, newLatency),
        };
      })
    );
  };

  // Simulation Effects
  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        updateServerMetrics();
        simulateRequest();
      }, SIMULATION_INTERVAL);
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning]);

  useEffect(() => {
    if (error) {
      const timeout = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timeout);
    }
  }, [error]);

  // Request Simulation
  const simulateRequest = async () => {
    setIsLoading(true);
    const currentHour = new Date().getHours();
    const serverMetrics = servers.map((s) => ({
      cpu: s.cpu,
      memory: s.memory,
      latency: s.latency,
      hour: currentHour,
      serverId: s.id,
      name: s.name,
      activeConnections: s.requests,
    }));

    try {
      const requestContext = {
        path: "/api/v1/",
        method: "GET",
        priority: "normal",
        sticky: false,
      };

      const newPrediction = await fetchPrediction(
        serverMetrics,
        requestContext
      );

      if (newPrediction) {
        updatePredictionState(newPrediction);
      }
    } catch (error) {
      setError(`Failed to get prediction: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper Functions
  const updatePredictionState = (newPrediction) => {
    setPrediction({
      serverId: newPrediction.serverId,
      confidence: newPrediction.confidence || DEFAULT_CONFIDENCE,
    });

    setServers((prev) =>
      prev.map((server) =>
        server.id === newPrediction.serverId
          ? { ...server, requests: server.requests + 1 }
          : server
      )
    );

    setTotalRequests((prev) => prev + 1);
    updateTrafficHistory(newPrediction);
  };

  const updateTrafficHistory = (prediction) => {
    setTrafficHistory((prev) => {
      const newEntry = {
        time: Date.now(),
        server: prediction.serverId,
        confidence: prediction.confidence || DEFAULT_CONFIDENCE,
      };
      return [...prev.slice(-MAX_HISTORY_SIZE), newEntry];
    });
  };

  const addNewServer = () => {
    const newId = servers.length;
    const newServer = {
      id: newId,
      name: `Server-${String.fromCharCode(65 + newId)}`,
      cpu: Math.random() * 60 + 20,
      memory: Math.random() * 50 + 30,
      latency: Math.random() * 100 + 80,
      requests: 0,
      status: "healthy",
    };
    setServers((prev) => [...prev, newServer]);
    setError(null);
  };

  const toggleSimulation = () => {
    setIsRunning(!isRunning);
  };

  const getServerColor = (server) =>
    server.status === "overloaded"
      ? "bg-red-100 border-red-300"
      : prediction && server.id === prediction.serverId
      ? "bg-green-100 border-green-300"
      : "bg-gray-50 border-gray-200";

  const chartData = useMemo(
    () =>
      trafficHistory.map((entry, i) => ({
        time: i,
        confidence: entry.confidence,
        server: `S${entry.server}`,
      })),
    [trafficHistory]
  );

  return (
    <div className="max-w-7xl mx-auto p-6 bg-gradient-to-br from-blue-50 to-indigo-100 min-h-screen">
      <h1 className="text-4xl font-bold text-gray-800 mb-2">
        🧠 ML-Based Smart Load Balancer
      </h1>
      <div className="mb-8">
        <p className="text-gray-600">
          Intelligent traffic routing using Decision Tree predictions
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <button
              onClick={toggleSimulation}
              className={
                isRunning
                  ? "flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-red-500 hover:bg-red-600 text-white"
                  : "flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-green-500 hover:bg-green-600 text-white"
              }
            >
              {isRunning ? <Pause size={20} /> : <Play size={20} />}{" "}
              {isRunning ? "Stop Traffic" : "Start Traffic"}
            </button>
            <button
              onClick={addNewServer}
              className="flex items-center gap-2 px-4 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium"
            >
              <Plus size={20} /> Add Server
            </button>
          </div>
          <div className="flex items-center gap-6 text-lg">
            <div className="flex items-center gap-2">
              <Activity className="text-blue-500" size={24} />
              <span className="font-bold text-gray-700">
                Total Requests: {totalRequests}
              </span>
            </div>
          </div>
        </div>

        {prediction && (
          <div className="bg-gradient-to-r from-green-50 to-blue-50 p-4 rounded-lg border border-green-200">
            <h3 className="font-semibold text-gray-800 mb-2">
              🎯 Latest ML Prediction
            </h3>
            <p className="text-gray-700">
              Route to{" "}
              <strong>
                {servers[prediction.serverId]
                  ? servers[prediction.serverId].name
                  : "Unknown"}
              </strong>{" "}
              with <strong>{prediction.confidence.toFixed(1)}%</strong>{" "}
              confidence
            </p>
          </div>
        )}

        {error && (
          <div className="bg-red-100 border-2 border-red-300 p-4 rounded-lg mb-6">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {isLoading && (
          <div className="animate-pulse bg-blue-50 border border-blue-200 p-4 rounded-lg mb-4">
            <p className="text-blue-700">Processing request...</p>
          </div>
        )}
      </div>

      {/* Server Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {servers.map((server) => (
          <div
            key={server.id}
            className={
              "p-6 rounded-lg border-2 transition-all " + getServerColor(server)
            }
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <Server
                  className={
                    server.status === "overloaded"
                      ? "text-red-500"
                      : "text-blue-500"
                  }
                  size={24}
                />
                <h3 className="font-bold text-gray-800">{server.name}</h3>
              </div>
              <div
                className={
                  server.status === "overloaded"
                    ? "px-2 py-1 rounded text-xs font-medium bg-red-200 text-red-800"
                    : "px-2 py-1 rounded text-xs font-medium bg-green-200 text-green-800"
                }
              >
                {server.status}
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu size={16} className="text-orange-500" />
                  <span className="text-sm font-medium">CPU</span>
                </div>
                <span className="text-sm font-bold">
                  {server.cpu.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MemoryStick size={16} className="text-purple-500" />
                  <span className="text-sm font-medium">Memory</span>
                </div>
                <span className="text-sm font-bold">
                  {server.memory.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Network size={16} className="text-blue-500" />
                  <span className="text-sm font-medium">Latency</span>
                </div>
                <span className="text-sm font-bold">
                  {server.latency.toFixed(0)}ms
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t">
                <div className="flex items-center gap-2">
                  <Activity size={16} className="text-green-500" />
                  <span className="text-sm font-medium">Requests</span>
                </div>
                <span className="text-sm font-bold text-green-600">
                  {server.requests}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-4">
            Server Load Distribution
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={servers}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="requests" fill="#3B82F6" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-4">
            ML Prediction Confidence
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" />
              <YAxis domain={[0, 100]} />
              <Tooltip labelFormatter={(value) => "Request " + (value + 1)} />
              <Line
                type="monotone"
                dataKey="confidence"
                stroke="#10B981"
                strokeWidth={3}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Decision Tree Rules */}
      <div className="mt-8 bg-white rounded-lg shadow-lg p-6">
        <h3 className="text-xl font-bold text-gray-800 mb-4">
          🤖 ML Algorithm: Decision Tree Rules
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <p className="font-semibold text-gray-700 mb-2">
              Avoid servers if:
            </p>
            <ul className="space-y-2">
              <li className="flex items-center gap-2 text-red-600">
                ⚠️ CPU usage &gt; 80% (
                <span className="font-semibold">-50</span>)
              </li>
              <li className="flex items-center gap-2 text-red-600">
                ⚠️ Memory usage &gt; 85% (
                <span className="font-semibold">-40</span>)
              </li>
              <li className="flex items-center gap-2 text-red-600">
                ⚠️ Latency &gt; 200ms (
                <span className="font-semibold">-30</span>)
              </li>
            </ul>
          </div>
          <div className="space-y-3">
            <p className="font-semibold text-gray-700 mb-2">
              Prefer servers with:
            </p>
            <ul className="space-y-2">
              <li className="flex items-center gap-2 text-green-600">
                ✅ CPU &lt; 50% &amp; Memory &lt; 60% (
                <span className="font-semibold">+30</span>)
              </li>
              <li className="flex items-center gap-2 text-green-600">
                ✅ Latency &lt; 100ms (
                <span className="font-semibold">+20</span>)
              </li>
              <li className="flex items-center gap-2 text-green-600">
                ✅ Off-peak hours bonus (
                <span className="font-semibold">+10</span>)
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
