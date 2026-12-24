import { useEffect, useRef, useState } from "react";
import Plotly from "plotly.js-dist-min";

export default function Graph3D({ data }) {
  const box = useRef(null);
  const [points, setPoints] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
   fetch(`${import.meta.env.VITE_API_URL}/points`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setPoints)
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    if (!points) return;
    const trace = (list, name, color, size, symbol = "circle") => ({
      type: "scatter3d", mode: "markers", name,
      x: list.map((p) => p.rpm),
      y: list.map((p) => p.torque),
      z: list.map((p) => p.tool_wear),
      marker: { color, size, symbol },
    });
    const axis = (title) => ({ title: { text: title }, gridcolor: "#14532d", color: "#d9ffe0" });
    Plotly.react(box.current, [
      trace(points.filter((p) => !p.failure), "Normal", "#27d84a", 2.5),
      trace(points.filter((p) => p.failure), "Failure", "#ff4d5e", 3.5),
      trace([data], "Your machine", "#fff04d", 9, "diamond"),
    ], {
      height: 460,
      margin: { l: 0, r: 0, t: 0, b: 0 },
      paper_bgcolor: "rgba(0,0,0,0)",
      font: { color: "#d9ffe0" },
      legend: { orientation: "h" },
      uirevision: "keep",
      scene: { xaxis: axis("Speed (rpm)"), yaxis: axis("Torque (Nm)"), zaxis: axis("Tool wear (min)") },
    }, { responsive: true, displayModeBar: false });
  }, [points, data]);

  return (
    <div>
      {error && <p>Graph data not loaded. Check the backend.</p>}
      <div ref={box} />
    </div>
  );
}