import { useEffect, useRef, useState } from "react";
import MatrixRain from "./MatrixRain";
import Graph3D from "./Graph3D";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

const fields = [
  ["air_temp", "Air temperature (K)", 295, 305, 0.1, 298],
  ["process_temp", "Process temperature (K)", 305, 314, 0.1, 309],
  ["rpm", "Rotational speed (rpm)", 1150, 2900, 10, 1500],
  ["torque", "Torque (Nm)", 3, 77, 0.5, 40],
  ["tool_wear", "Tool wear (min)", 0, 253, 1, 100],
];

const css = `
html { background: #000; }
body { margin: 0; background: transparent; }
#root { width: 100% !important; max-width: none !important; margin: 0 !important; border: 0 !important; }
.page { max-width: 960px; margin: 0 auto; padding: 24px; font-family: Consolas, monospace;
  color: #d9ffe0; text-align: left; display: grid; gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
.page h1 { grid-column: 1 / -1; margin: 0; color: #4dff77; font-size: 30px; text-shadow: 0 0 16px #27d84a; }
.card { background: #001a08e6; border: 1px solid #27d84a88; border-radius: 14px; padding: 20px;
  box-shadow: 0 0 28px #27d84a44; min-width: 0; }
.wide { grid-column: 1 / -1; }
.card h2 { margin: 0 0 12px; font-size: 16px; color: #4dff77; }
.field { display: block; margin-bottom: 12px; font-size: 14px; }
.field input, .field select { width: 100%; accent-color: #27d84a; }
.field select { background: #002b0e; color: #d9ffe0; padding: 6px; border: 1px solid #27d84a; }
.btn { width: 100%; padding: 12px; margin-top: 10px; cursor: pointer; font: bold 16px Consolas, monospace;
  background: #27d84a; color: #001a08; border: 0; border-radius: 8px; }
.gauge { width: 200px; height: 200px; margin: 12px auto; border-radius: 50%; display: grid; place-items: center;
  background: conic-gradient(var(--c) var(--p), #0b3316 0); box-shadow: 0 0 40px var(--c); }
.gauge div { width: 160px; height: 160px; border-radius: 50%; background: #001a08;
  display: grid; place-items: center; font-size: 36px; color: var(--c); }
.bar { height: 8px; background: #27d84a; border-radius: 4px; margin: 4px 0 10px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
td, th { padding: 6px; border-bottom: 1px solid #27d84a44; text-align: left; }
`;

function tilt(e) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width - 0.5;
  const y = (e.clientY - box.top) / box.height - 0.5;
  e.currentTarget.style.transform = `perspective(700px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
}

export default function App() {
  const [data, setData] = useState({
    type: "L",
    ...Object.fromEntries(fields.map((f) => [f[0], f[5]])),
  });
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [importance, setImportance] = useState([]);
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0);

  useEffect(() => {
    fetch(`${API}/importance`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((o) => setImportance(Object.entries(o).sort((a, b) => b[1] - a[1])))
      .catch(() => {});
  }, []);

  const predict = async (input) => {
    const id = ++latest.current;
    try {
      const res = await fetch(`${API}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error();
      const out = await res.json();
      if (id !== latest.current) return;
      setError("");
      setResult(out);
      setHistory((h) => [{ ...input, ...out, id, time: new Date().toLocaleTimeString() }, ...h].slice(0, 8));
    } catch {
      setError("Server not reachable. Check the backend window.");
    }
  };

  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => {
      const next = { ...data };
      fields.forEach(([key, , min, max, step]) => {
        const move = (Math.random() - 0.5) * (max - min) * 0.12;
        const value = Math.min(max, Math.max(min, data[key] + move));
        next[key] = Number((Math.round(value / step) * step).toFixed(1));
      });
      setData(next);
      predict(next);
    }, 1500);
    return () => clearTimeout(timer);
  }, [live, data]);

  const change = (key, value) => {
    latest.current++;
    setData({ ...data, [key]: value });
    setResult(null);
  };

  const risk = result && result.risk !== undefined ? Math.round(result.risk * 100) : null;
  const color = result?.failure ? "#ff4d5e" : "#27d84a";

  return (
    <>
      <style>{css}</style>
      <MatrixRain />
      <main className="page">
        <h1>Predictive maintenance</h1>

        <section className="card">
          <h2>Sensor input</h2>
          <label className="field">
            Product type
            <select value={data.type} onChange={(e) => change("type", e.target.value)}>
              <option value="L">Low</option>
              <option value="M">Medium</option>
              <option value="H">High</option>
            </select>
          </label>
          {fields.map(([key, label, min, max, step]) => (
            <label key={key} className="field">
              {label}: <b>{data[key]}</b>
              <input type="range" min={min} max={max} step={step} value={data[key]}
                onChange={(e) => change(key, Number(e.target.value))} />
            </label>
          ))}
          <button className="btn" onClick={() => predict(data)}>Run prediction</button>
          <button className="btn" onClick={() => setLive(!live)}>
            {live ? "Stop live simulation" : "Start live simulation"}
          </button>
        </section>

        <section className="card" onMouseMove={tilt} onMouseLeave={(e) => (e.currentTarget.style.transform = "")}>
          <h2>Risk score</h2>
          <div className="gauge" style={{ "--c": color, "--p": `${risk ?? 0}%` }}>
            <div>{risk === null ? "--" : `${risk}%`}</div>
          </div>
          <p role="status" style={{ textAlign: "center", color }}>
            {error || (result ? (result.failure ? "Failure risk: check the machine" : "Machine is normal") : "Waiting for input")}
          </p>
          <h2>Feature importance</h2>
          {importance.map(([name, value]) => (
            <div key={name} style={{ fontSize: 12 }}>
              {name} {Math.round(value * 100)}%
              <div className="bar" style={{ width: `${value * 100}%` }} />
            </div>
          ))}
        </section>

        <section className="card wide">
          <h2>3D data view</h2>
          <Graph3D data={data} />
        </section>

        <section className="card wide" style={{ overflowX: "auto" }}>
          <h2>Prediction history</h2>
          <table>
            <thead>
              <tr><th>Time</th><th>Rpm</th><th>Torque</th><th>Wear</th><th>Risk</th><th>Result</th></tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td>{h.time}</td><td>{h.rpm}</td><td>{h.torque}</td><td>{h.tool_wear}</td>
                  <td>{h.risk === undefined ? "--" : `${Math.round(h.risk * 100)}%`}</td>
                  <td style={{ color: h.failure ? "#ff4d5e" : "#27d84a" }}>{h.failure ? "Failure" : "Normal"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </>
  );
}