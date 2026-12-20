"use client";
import dynamic from "next/dynamic";

// The existing hash router and preferences depend on browser storage.
const Kitchen = dynamic(() => import("../Kitchen"), {
  ssr: false,
  loading: () => <main>Loading kitchen…</main>,
});
export default function Home() {
  return <Kitchen />;
}
