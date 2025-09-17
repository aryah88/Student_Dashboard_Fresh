// src/components/UploadPredict.jsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function UploadPredict() {
  const router = useRouter();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const handleFile = (e) => {
    setFile(e.target.files?.[0] ?? null);
    setMsg("");
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!file) return setMsg("Select a CSV file first.");

    setLoading(true);
    setMsg("");

    try {
      const form = new FormData();
      form.append("file", file);

      // change base if you use env var; default backend host used by predict_service is http://localhost:8000
      const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const res = await fetch(`${base}/predict`, {
        method: "POST",
        body: form,
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setMsg(data.error || `Upload failed: HTTP ${res.status}`);
      } else {
        // store preview (array) and metadata in localStorage for charts page to consume
        localStorage.setItem("latest_predictions", JSON.stringify(data));
        // Optionally save timestamp
        localStorage.setItem("latest_predictions_at", new Date().toISOString());

        // navigate to charts page
        router.push("/charts");
      }
    } catch (err) {
      setMsg(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label className="block text-sm text-slate-300">Upload CSV</label>

      <div className="flex items-center gap-3">
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="input-file"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-900 font-semibold disabled:opacity-60"
        >
          {loading ? "Uploading…" : "Upload & Predict"}
        </button>
      </div>

      {msg && <div className="text-sm text-rose-400">{msg}</div>}
      <div className="text-sm text-slate-400">Tip: columns must include: comprehension, attention, focus, retention, engagement_time</div>
    </form>
  );
}
