import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function RequestBarChart({ servers }) {
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={servers}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="requests" fill="#3B82F6" />
      </BarChart>
    </ResponsiveContainer>
  );
}
