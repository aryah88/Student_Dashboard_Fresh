"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";

const personaMap = {
  0: { label: "Low-engagement", color: "#fb7185", text: "Low" },
  1: { label: "High-performer", color: "#34d399", text: "High" },
  2: { label: "Consistent", color: "#60a5fa", text: "Consistent" },
};

export default function ChartsPanel() {
  const [data, setData] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [warning, setWarning] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setErr(null);
      setWarning(null);

      const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const endpoints = [
        `${base}/predict-sample`,   // prefer API sample
        "/predict_result.json",     // static fallback in public/
      ];

      let resData = null;
      for (const url of endpoints) {
        try {
          const res = await axios.get(url, { timeout: 6000 });
          // backend may return object with preview + analysis
          if (Array.isArray(res.data)) {
            resData = { preview: res.data };
          } else if (Array.isArray(res.data.preview)) {
            resData = res.data;
          } else {
            // find first array-like property
            const arrProp = Object.values(res.data).find((v) => Array.isArray(v));
            if (arrProp) resData = { preview: arrProp, ...res.data };
            else {
              // not useful
              continue;
            }
          }
          break;
        } catch (e) {
          // try next
          continue;
        }
      }

      if (!resData) {
        setErr("No prediction data found (tried API and /predict_result.json).");
        setData(null);
        setAnalysis(null);
        setWarning(null);
      } else {
        // store
        setData(resData.preview || []);
        // backend may include analysis and warning
        setAnalysis(resData.analysis || null);
        if (resData.warning) setWarning(resData.warning);
        else setWarning(null);

        // If backend didn't provide predicted_score, compute a simple proxy (e.g., average of numeric features)
        const hasPred = resData.preview && resData.preview.length && resData.preview[0].predicted_score !== undefined;
        if (!hasPred && resData.preview && resData.preview.length) {
          // compute client-side 'predicted_score' as (comprehension*0.25 + attention*0.2 + focus*0.2 + retention*0.2 + engagement_time*0.15) normalized
          const computed = resData.preview.map((r) => {
            const c = Number(r.comprehension) || 0;
            const a = Number(r.attention) || 0;
            const f = Number(r.focus) || 0;
            const re = Number(r.retention) || 0;
            const et = Number(r.engagement_time) || 0;
            // simple weighted score
            const score = (0.25*c + 0.2*a + 0.2*f + 0.2*re + 0.15*et) / (0.25+0.2+0.2+0.2+0.15);
            return { ...r, predicted_score: +score.toFixed(2) };
          });
          setData(computed);
          // create a fallback analysis if backend didn't provide one
          if (!resData.analysis) {
            const preds = computed.map(d => Number(d.predicted_score) || 0);
            setAnalysis({
              predicted_summary: {
                pred_mean: +(preds.reduce((s,x)=>s+x,0)/preds.length).toFixed(2),
                pred_median: +preds.slice().sort((a,b)=>a-b)[Math.floor(preds.length/2)].toFixed(2),
                pred_std: +(() => {
                  const mean = preds.reduce((s,x)=>s+x,0)/preds.length;
                  const v = Math.sqrt(preds.reduce((s,x)=>s+Math.pow(x-mean,2),0)/preds.length);
                  return v.toFixed(2);
                })(),
              }
            });
          }
        }
      }

      setLoading(false);
    }

    loadData();
  }, []);

  if (loading) return <div className="p-6 card">Loading charts…</div>;
  if (err) return <div className="p-6 card" style={{ color: "#fb7185" }}>Error: {String(err)}</div>;
  if (!data || !data.length) return <div className="p-6 card muted">No predictions found. Run a prediction on the Home page or add /public/predict_result.json.</div>;

  // scatter data
  const scatterData = data.map((r) => ({
    attention: Number(r.attention) || 0,
    predicted: Number(r.predicted_score) || 0,
    comprehension: Number(r.comprehension) || 0,
    persona: r.persona ?? r._fallback_persona ?? 0,
    name: r.name ?? r.student_id,
  }));

  // persona buckets (avg predicted)
  const personaBuckets = {};
  data.forEach((r) => {
    const p = (r.persona ?? r._fallback_persona ?? 0);
    if (!personaBuckets[p]) personaBuckets[p] = { persona: p, sum: 0, n: 0 };
    personaBuckets[p].sum += Number(r.predicted_score) || 0;
    personaBuckets[p].n += 1;
  });
  const barData = Object.values(personaBuckets).map((b) => ({
    persona: personaMap[b.persona]?.text || `P${b.persona}`,
    avg_predicted: b.n ? +(b.sum / b.n).toFixed(2) : 0,
    n: b.n
  }));

  // radar
  const radarBase = ["comprehension", "attention", "focus", "retention", "engagement_time"];
  // pick persona=1 if present
  const choosePersona = ("1" in personaBuckets) ? 1 : Number(Object.keys(personaBuckets)[0]) || 0;
  const profAgg = { persona: choosePersona, counts: 0 };
  radarBase.forEach((k) => (profAgg[k] = 0));
  data.forEach((r) => {
    const p = (r.persona ?? r._fallback_persona ?? 0);
    if (p === choosePersona) {
      radarBase.forEach((k) => profAgg[k] += Number(r[k]) || 0);
      profAgg.counts += 1;
    }
  });
  const radarData = radarBase.map((k) => ({ subject: k, A: profAgg.counts ? +(profAgg[k] / profAgg.counts).toFixed(2) : 0 }));

  // Top students
  const top = [...data].sort((a,b)=> (Number(b.predicted_score)||0)-(Number(a.predicted_score)||0)).slice(0,6);

  return (
    <div className="space-y-6">
      {warning && (
        <div className="p-3 card" style={{ background: "#fff7ed", borderLeft: "4px solid #f59e0b" }}>
          <strong>Backend warning:</strong> {warning}
        </div>
      )}

      {analysis && analysis.predicted_summary && (
        <div className="p-4 card">
          <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 700 }}>Predicted (summary)</div>
              <div className="muted">Mean: {Number(analysis.predicted_summary.pred_mean).toFixed(2)} — Median: {Number(analysis.predicted_summary.pred_median).toFixed(2)} — Std: {Number(analysis.predicted_summary.pred_std).toFixed(2)}</div>
            </div>
            <div>
              <div style={{ fontWeight: 700 }}>Rows</div>
              <div className="muted">{data.length}</div>
            </div>
            {analysis.persona_buckets && (
              <div>
                <div style={{ fontWeight: 700 }}>Personas</div>
                <div className="muted">{Object.keys(analysis.persona_buckets).map(k => `${k}: ${analysis.persona_buckets[k].n}`).join(" • ")}</div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-4 card">
          <h3 className="text-lg font-semibold mb-3">Attention vs Predicted Score</h3>
          <div style={{ width: "100%", height: 320 }}>
            <ResponsiveContainer>
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" dataKey="attention" name="Attention" />
                <YAxis type="number" dataKey="predicted" name="Predicted" />
                <Tooltip cursor={{ strokeDasharray: "3 3" }} formatter={(value, name) => [value, name]} />
                <Scatter data={scatterData} fill="#60A5FA" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-4 card">
          <h3 className="text-lg font-semibold mb-3">Avg Predicted Score by Persona</h3>
          <div style={{ width: "100%", height: 320 }}>
            <ResponsiveContainer>
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="persona" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="avg_predicted" fill="#34D399" />
                <Legend />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="p-4 card lg:col-span-2">
          <h3 className="text-lg font-semibold mb-3">Predictions table (first 200)</h3>
          <div className="overflow-auto max-h-96" style={{ borderRadius: 6 }}>
            <table className="min-w-full text-sm" style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead className="text-slate-300" style={{ position: "sticky", top: 0, background: "rgba(0,0,0,0.02)" }}>
                <tr>
                  <th className="text-left pr-4">ID</th>
                  <th className="text-left pr-4">Name</th>
                  <th className="text-left pr-4">Class</th>
                  <th className="text-left pr-4">Comprehension</th>
                  <th className="text-left pr-4">Attention</th>
                  <th className="text-left pr-4">Focus</th>
                  <th className="text-left pr-4">Retention</th>
                  <th className="text-left pr-4">Engagement</th>
                  <th className="text-left pr-4">Predicted</th>
                  <th className="text-left pr-4">Persona</th>
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 200).map((r, i) => (
                  <tr key={i} style={{ background: i % 2 ? "rgba(255,255,255,0.01)" : "transparent" }}>
                    <td className="pr-4">{r.student_id}</td>
                    <td className="pr-4">{r.name}</td>
                    <td className="pr-4">{r.class}</td>
                    <td className="pr-4">{Number(r.comprehension || 0).toFixed(1)}</td>
                    <td className="pr-4">{Number(r.attention || 0).toFixed(1)}</td>
                    <td className="pr-4">{Number(r.focus || 0).toFixed(1)}</td>
                    <td className="pr-4">{Number(r.retention || 0).toFixed(1)}</td>
                    <td className="pr-4">{Number(r.engagement_time || 0).toFixed(1)}</td>
                    <td className="pr-4 font-semibold">{Number(r.predicted_score || 0).toFixed(2)}</td>
                    <td className="pr-4">
                      <span style={{
                        display: "inline-block",
                        padding: "4px 8px",
                        borderRadius: 8,
                        fontSize: 12,
                        background: personaMap[(r.persona ?? r._fallback_persona ?? 0)].color || "#9CA3AF",
                        color: "#012",
                        fontWeight: 700
                      }}>
                        {personaMap[(r.persona ?? r._fallback_persona ?? 0)].label ?? `P${r.persona}`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="p-4 card">
          <h3 className="text-lg font-semibold mb-3">Persona profile (avg)</h3>
          <div style={{ width: "100%", height: 320 }}>
            <ResponsiveContainer>
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="subject" />
                <PolarRadiusAxis />
                <Radar name={`Persona ${choosePersona}`} dataKey="A" stroke="#60A5FA" fill="#60A5FA" fillOpacity={0.6} />
                <Tooltip />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 700 }}>Top students</div>
            <ol className="muted" style={{ marginLeft: 16 }}>
              {top.map((t, idx) => (
                <li key={idx}>{t.name ?? t.student_id} — {Number(t.predicted_score).toFixed(2)}</li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}
