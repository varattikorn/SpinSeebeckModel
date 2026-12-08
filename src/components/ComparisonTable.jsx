// src/components/ComparisonTable.jsx
import React, { useState, useEffect } from 'react';

export default function ComparisonTable() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    fetch('http://localhost:8000/api/comparisons')
      .then(res => res.json())
      .then(data => setRows(data));
  }, []);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left border-collapse">
        <thead className="bg-slate-100 text-slate-700">
          <tr>
            <th className="p-2">ตัวอย่าง</th>
            <th className="p-2">V_ISHE ทำนาย (Python) / ทดลอง (μV)</th>
            <th className="p-2">V_ANE ทำนาย (Python) / ทดลอง (μV)</th>
            <th className="p-2">ที่มา</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(ref => (
            <tr key={ref.label} className="border-t border-slate-200">
              <td className="p-2 font-semibold">{ref.label} · ΔT = {ref.deltaT} K</td>
              <td className="p-2">{ref.predicted.ishe.toFixed(2)} / {ref.measured.vIshe}</td>
              <td className="p-2">{ref.predicted.ane.toFixed(2)} / {ref.measured.vAne}</td>
              <td className="p-2 text-xs text-slate-500">{ref.source}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}