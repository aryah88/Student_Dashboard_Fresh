// src/components/SimpleBar.jsx
import React, { useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

export default function SimpleBar({ rows = [] }) {
  const numericKeys = useMemo(() => {
    if (!rows.length) return [];
    const sample = rows[0];
    return Object.keys(sample).filter(k => typeof sample[k] === "number" && k !== "pred_assessment_score");
  }, [rows]);

  const data = numericKeys.map(k => {
    const avg = rows.reduce((s, r) => s + (Number(r[k]) || 0), 0) / rows.length;
    return { name: k, avg: +avg.toFixed(1) };
  });

  if (!data.length) return <div className="text-slate-400">No numeric fields found for chart</div>;

  return (
    <div style={{ width: "100%", height: 200 }}>
      <ResponsiveContainer>
        <BarChart data={data}>
          <XAxis dataKey="name" stroke="#93C5FD" />
          <YAxis />
          <Tooltip />
          <Bar dataKey="avg" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
