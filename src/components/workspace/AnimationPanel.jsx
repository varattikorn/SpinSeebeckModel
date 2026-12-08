// src/components/workspace/AnimationPanel.jsx
import React, { useState } from 'react';
import SpinSeebeck3DCanvas from './SpinSeebeck3DCanvas';

// คำอธิบายสั้นๆ ของแต่ละชิ้นส่วนในโครงสร้าง 3D (แสดงเฉพาะตอน Hover ไม่มีค่าตัวเลข)
function getPartInfo(partId, selectedElement) {
  const symbol = selectedElement?.symbol ? ` (${selectedElement.symbol})` : '';
  const map = {
    thinFilm: {
      title: `Thin Film Layer${symbol}`,
      desc: 'Metallic detection film converting spin current into voltage',
      dot: '#60a5fa',
    },
    yig: {
      title: 'YIG Substrate',
      desc: 'Ferromagnetic insulator generating thermally driven spin waves',
      dot: '#818cf8',
    },
    heatPlate: {
      title: 'Thermal Stage',
      desc: 'Applies vertical temperature difference across the bilayer',
      dot: '#f87171',
    },
    electrodes: {
      title: 'Voltage Electrodes',
      desc: 'Contact pads measuring transverse Spin Seebeck voltage',
      dot: '#fbbf24',
    },
    magnetization: {
      title: 'Magnetization Vector (M)',
      desc: 'In-plane magnetic alignment of the YIG layer',
      dot: '#34d399',
    },
    heatFlux: {
      title: 'Thermal Gradient (∇T)',
      desc: 'Direction of heat flow driving the Spin Seebeck effect',
      dot: '#f87171',
    },
    spinCurrent: {
      title: 'Spin Current (Js)',
      desc: 'Spin angular momentum pumped across the YIG / film interface',
      dot: '#2dd4bf',
    },
    isheCurrent: {
      title: 'ISHE Charge Current',
      desc: 'Transverse electric field from the Inverse Spin Hall Effect',
      dot: '#f59e0b',
    },
    aneCurrent: {
      title: 'Anomalous Nernst Current',
      desc: 'Ferromagnetic thermoelectric current inside the top film',
      dot: '#c084fc',
    },
  };
  return map[partId] || null;
}

export default function AnimationPanel({
  selectedElement,
  values,
  hasCalculated = false,
  physicsData,
  simulationResult,
  isCalculating,
}) {
  const [isViewModified, setIsViewModified] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [hoverInfo, setHoverInfo] = useState(null);

  // ล้างสถานะ Hover และปุ่มรีเซ็ตเมื่อยังไม่ได้กด Calculate (เช่น เปลี่ยนธาตุหรือเคลียร์แดชบอร์ด)
  React.useEffect(() => {
    if (!hasCalculated) {
      setHoverInfo(null);
      setIsViewModified(false);
    }
  }, [hasCalculated]);

  const handleResetView = () => {
    if (!isViewModified) return;
    setResetSignal((prev) => prev + 1);
  };

  // หากยังไม่ได้กด Calculate ครั้งแรก ให้เว้นพื้นที่ว่างโล่งไว้ (ไม่แสดง 3D และไม่แสดงปุ่มรีเซ็ต)
  if (!hasCalculated) {
    return <div className="relative flex-1 min-h-[190px] w-full h-full overflow-hidden" />;
  }

  const activePart = hoverInfo
    ? getPartInfo(hoverInfo.partId, selectedElement)
    : null;

  // คำนวณตำแหน่งป๊อปอัพเล็กไม่ให้หลุดออกนอกขอบกรอบอนิเมชั่น
  const tooltipStyle = hoverInfo
    ? {
        left: `${Math.min(Math.max(hoverInfo.x + 14, 10), Math.max(10, hoverInfo.boundsW - 210))}px`,
        top: `${Math.min(Math.max(hoverInfo.y - 46, 10), Math.max(10, hoverInfo.boundsH - 64))}px`,
      }
    : undefined;

  return (
    <div className="relative flex-1 min-h-[190px] w-full h-full overflow-hidden">
      {/* พื้นที่แสดงผลชิ้นงาน 3D ล้วน (แสดงเฉพาะค่าที่กด Calculate ล่าสุดแล้ว) */}
      <SpinSeebeck3DCanvas
        selectedElement={selectedElement}
        values={values}
        physicsData={physicsData}
        simulationResult={simulationResult}
        isCalculating={isCalculating}
        resetSignal={resetSignal}
        onViewModifiedChange={setIsViewModified}
        onHoverPartChange={setHoverInfo}
      />

      {/* ป๊อปอัพเล็กแสดงเฉพาะเมื่อนำเมาส์ไปชี้ (Hover) ที่ชิ้นส่วนโครงสร้าง 3D */}
      {activePart && hoverInfo && (
        <div
          style={tooltipStyle}
          className="pointer-events-none absolute z-20 max-w-[200px] rounded-lg bg-[#141720]/95 border border-white/15 px-2.5 py-1.5 shadow-xl backdrop-blur-sm"
        >
          <div className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 shrink-0"
              style={{ backgroundColor: activePart.dot }}
            />
            <p className="text-[11px] font-semibold text-white leading-tight truncate">
              {activePart.title}
            </p>
          </div>
          <p className="mt-0.5 text-[10px] text-neutral-300 leading-snug">
            {activePart.desc}
          </p>
        </div>
      )}

      {/* ปุ่มรีเซ็ตมุมมอง/ขนาด 3D มุมขวาล่าง */}
      <button
        type="button"
        onClick={handleResetView}
        disabled={!isViewModified}
        aria-label="Reset 3D view"
        title="Reset View"
        className={`absolute bottom-2.5 right-2.5 z-20 p-1 bg-transparent border-0 focus:outline-none transition-all duration-200 ${
          isViewModified
            ? 'text-white opacity-95 hover:opacity-100 hover:scale-110 cursor-pointer drop-shadow-[0_0_6px_rgba(255,255,255,0.4)]'
            : 'text-neutral-500/40 cursor-default'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-5 h-5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
      </button>
    </div>
  );
}