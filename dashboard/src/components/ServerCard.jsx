import React from "react";
import { Server, Cpu, MemoryStick, Network, Activity } from "lucide-react";

export default function ServerCard({ server, isPredicted }) {
  const getServerColor = () => {
    if (server.status === "overloaded") return "bg-red-100 border-red-400";
    if (isPredicted) return "bg-green-100 border-green-400";
    return "bg-gray-50 border-gray-200";
  };

  return (
    <div
      className={`p-6 rounded-lg border-2 transition-all ${getServerColor()}`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Server
            className={
              server.status === "overloaded" ? "text-red-500" : "text-blue-500"
            }
            size={24}
          />
          <h3 className="font-bold text-gray-800">{server.name}</h3>
        </div>
        <div
          className={`px-2 py-1 rounded text-xs font-medium ${
            server.status === "overloaded"
              ? "bg-red-200 text-red-800"
              : "bg-green-200 text-green-800"
          }`}
        >
          {server.status}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Cpu size={16} className="text-orange-500" />
          <span className="text-sm font-medium">CPU</span>
          <span className="text-sm font-bold">{server.cpu.toFixed(1)}%</span>
        </div>
        <div className="flex items-center justify-between">
          <MemoryStick size={16} className="text-purple-500" />
          <span className="text-sm font-medium">Memory</span>
          <span className="text-sm font-bold">{server.memory.toFixed(1)}%</span>
        </div>
        <div className="flex items-center justify-between">
          <Network size={16} className="text-blue-500" />
          <span className="text-sm font-medium">Latency</span>
          <span className="text-sm font-bold">
            {server.latency.toFixed(0)}ms
          </span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t">
          <Activity size={16} className="text-green-500" />
          <span className="text-sm font-medium">Requests</span>
          <span className="text-sm font-bold text-green-600">
            {server.requests}
          </span>
        </div>
      </div>
    </div>
  );
}
