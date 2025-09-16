// src/components/Charts.js
import dynamic from "next/dynamic";

// dynamic import the client charts panel (no SSR)
const ChartsPanel = dynamic(() => import("./ChartsPanel"), { ssr: false });

export default function Charts() {
  return <ChartsPanel />;
}
