// src/app/charts/page.js
import dynamic from "next/dynamic";
import Nav from "../../components/Nav"; // keep if you have a Nav component, otherwise remove

const ChartsPanel = dynamic(() => import("../../components/ChartsPanel.jsx"), { ssr: false });

export default function ChartsPage() {
  return (
    <main className="container py-6">
      {typeof Nav !== "undefined" && <Nav />}
      <div className="hero card p-6">
        <h1 className="text-2xl font-bold">Insights</h1>
        <p className="muted">Visualizations for the latest predictions (uploaded or sample)</p>
      </div>

      <div style={{ marginTop: 18 }}>
        <ChartsPanel />
      </div>
    </main>
  );
}
