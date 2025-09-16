// src/app/charts/page.js
import Nav from "../../components/Nav";
import dynamic from "next/dynamic";

// Dynamically load ChartsPanel (client-only)
const ChartsPanel = dynamic(() => import("../../components/ChartsPanel"), {
  ssr: false,
});

export default function ChartsPage() {
  return (
    <>
      <Nav />
      <main className="min-h-screen bg-slate-900 text-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-3xl font-bold mb-6">Analytics Dashboard</h1>
          <ChartsPanel />
        </div>
      </main>
    </>
  );
}
