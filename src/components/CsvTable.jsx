// src/components/CsvTable.jsx
import React from "react";

export default function CsvTable({ rows = [] }) {
  if (!rows.length) return <div className="text-slate-400">No rows</div>;
  const keys = Object.keys(rows[0]);

  return (
    <div className="overflow-auto">
      <table className="min-w-full text-sm">
        <thead className="text-left text-slate-300">
          <tr>
            {keys.map((k) => (
              <th key={k} className="px-3 py-2 sticky top-0 bg-slate-800/60">{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={i % 2 === 0 ? "bg-slate-800/40" : "bg-transparent"}>
              {keys.map((k) => (
                <td key={k} className="px-3 py-2">{String(r[k])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
