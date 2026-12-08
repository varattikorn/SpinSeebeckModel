// src/components/workspace/GraphPanel.jsx
import React, { useState, useRef, useMemo } from 'react';
import StaticLineChart from './StaticLineChart';

// ชื่อปุ่มสลับกราฟทั้ง 3 รูป (ปรับชื่อสั้นๆ ได้ที่นี่)
const GRAPH_TABS = [
  { id: 'voltage', label: 'Voltage (t)' },
  { id: 'overRho', label: 'V_ISHE / ρ' },
  { id: 'spinProfile', label: 'Spin Js(z)' },
];

function formatDetailVal(val, unit = '') {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-';
  if (Math.abs(val) < 1e-12) return unit ? `0 ${unit}` : '0';
  const abs = Math.abs(val);
  const numStr =
    abs < 0.001 || abs >= 1e5
      ? val.toExponential(2)
      : Number(val.toFixed(4)).toString();
  return unit ? `${numStr} ${unit}` : numStr;
}

export default function GraphPanel({
  selectedElement,
  values,
  simulationResult,
  isCalculating,
}) {
  const [activeTabIndex, setActiveTabIndex] = useState(0);

  // สถานะเปิด-ปิดแต่ละเส้นกราฟ (แยกกดซ่อน/แสดงได้อิสระ)
  const [visibleLines, setVisibleLines] = useState({
    vsse: true,
    vishe: true,
    vane: true,
    overRho: true,
    js: true,
  });

  // เก็บตำแหน่งจุดข้อมูลที่กำลังเอาเมาส์ชี้ของแต่ละกราฟ เพื่อแสดงค่าละเอียดในแถบด้านขวา
  const [hoverIdxByGraph, setHoverIdxByGraph] = useState({
    voltage: null,
    overRho: null,
    spinProfile: null,
  });

  // รองรับการ "กด" หรือ "กดค้างแล้วลากเลื่อน" บนแถบปุ่มสลับกราฟทั้ง 3 ปุ่ม
  const tabBarRef = useRef(null);
  const isDraggingTabRef = useRef(false);

  const updateTabFromPointer = (clientX) => {
    const bar = tabBarRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 0.9999);
    const nextIdx = Math.floor(ratio * GRAPH_TABS.length);
    setActiveTabIndex(nextIdx);
  };

  const handleTabPointerDown = (e) => {
    isDraggingTabRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateTabFromPointer(e.clientX);
  };

  const handleTabPointerMove = (e) => {
    if (!isDraggingTabRef.current) return;
    updateTabFromPointer(e.clientX);
  };

  const handleTabPointerUp = (e) => {
    if (!isDraggingTabRef.current) return;
    isDraggingTabRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const toggleLine = (key) => {
    setVisibleLines((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const status = simulationResult?.status;
  const isOk = status === 'ok' && Array.isArray(simulationResult?.tRange);
  const isUnavailable = Boolean(status && status !== 'ok');

  // ดัชนีของความหนาฟิล์ม t ที่เลือกอยู่ปัจจุบัน (tRange เริ่มจาก 1..40)
  const currentThicknessIdx = useMemo(() => {
    if (!isOk || !values?.thickness) return 0;
    const idx = simulationResult.tRange.findIndex((t) => t === values.thickness);
    return idx >= 0 ? idx : 0;
  }, [isOk, simulationResult, values?.thickness]);

  // ข้อมูลเส้นของทั้ง 3 กราฟ
  const voltageSeries = useMemo(
    () => [
      {
        key: 'vsse',
        label: 'V_SSE (Total)',
        unit: 'µV',
        color: '#f8cf38',
        strokeWidth: 2.2,
        dashed: false,
        visible: visibleLines.vsse,
        data: isOk ? simulationResult.vsse : [],
      },
      {
        key: 'vishe',
        label: 'V_ISHE',
        unit: 'µV',
        color: '#f86b38',
        strokeWidth: 1.9,
        dashed: false,
        visible: visibleLines.vishe,
        data: isOk ? simulationResult.vishe : [],
      },
      {
        key: 'vane',
        label: 'V_ANE',
        unit: 'µV',
        color: '#46abea',
        strokeWidth: 1.8,
        dashed: true,
        visible: visibleLines.vane,
        data: isOk ? simulationResult.vane : [],
      },
    ],
    [isOk, simulationResult, visibleLines.vsse, visibleLines.vishe, visibleLines.vane]
  );

  const overRhoSeries = useMemo(
    () => [
      {
        key: 'overRho',
        label: 'V_ISHE / ρ(t)',
        unit: 'µV/(µΩ·cm)',
        color: '#2dd4bf',
        strokeWidth: 2.2,
        dashed: false,
        visible: visibleLines.overRho,
        data: isOk ? simulationResult.overRho : [],
      },
    ],
    [isOk, simulationResult, visibleLines.overRho]
  );

  const spinProfileSeries = useMemo(
    () => [
      {
        key: 'js',
        label: 'Js(z) / Js(0)',
        unit: '',
        color: '#2dd4bf',
        strokeWidth: 2.2,
        dashed: false,
        visible: visibleLines.js,
        data: isOk ? simulationResult.js : [],
      },
    ],
    [isOk, simulationResult, visibleLines.js]
  );

  // แถบรายละเอียดด้านขวาของแต่ละกราฟ (แสดงสมการ, กดเปิด-ปิดเส้น และค่าจุดที่ชี้/ค่าปัจจุบัน)
  const renderDetailSidebar = ({
    title,
    subtitle,
    xLabel,
    xValues,
    xUnit,
    seriesList,
    hoverIdx,
    defaultIdx,
  }) => {
    const activeIdx = hoverIdx !== null ? hoverIdx : defaultIdx;
    const activeX = xValues?.[activeIdx];

    return (
      <div className="w-full md:w-[225px] lg:w-[245px] xl:w-[265px] shrink-0 bg-[#161616] border border-white/10 rounded-lg p-3 flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-[13px] font-semibold text-white truncate">
              {title}
            </h4>
          </div>
          <p className="mt-0.5 text-[10px] text-neutral-400 leading-snug">
            {subtitle}
          </p>

          {/* รายการเส้นกราฟ: กดเปิด/ปิดการแสดงผลแต่ละเส้นได้ */}
          <div className="mt-2.5 space-y-1.5">
            {/*<p className="text-[10px] uppercase tracking-wider text-neutral-500">
              Series (Click to toggle)
            </p>*/}
            {seriesList.map((s) => {
              const valAtIdx = s.data?.[activeIdx];
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleLine(s.key)}
                  className={`w-full rounded-md px-2 py-1.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    s.visible
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 shrink-0 transition-opacity"
                      style={{
                        backgroundColor: s.color,
                        opacity: s.visible ? 1 : 0.25,
                      }}
                    />
                    <span
                      className={`text-[11px] font-medium truncate ${
                        s.visible ? '' : ''
                      }`}
                    >
                      {s.label}
                    </span>
                  </span>

                  <span className="text-[10px] font-mono shrink-0 tabular-nums">
                    {s.visible ? formatDetailVal(valAtIdx, s.unit) : 'Hidden'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ค่าจุดอ้างอิงที่แสดงผลอยู่ (อัปเดตตามจุดที่ชี้เมาส์ หรือตำแหน่งค่าที่เลือกไว้) */}
        <div className="mt-2.5 pt-2 border-t border-white/10 text-[10px] text-neutral-400 flex items-center justify-between gap-2">
          <span>
            {hoverIdx !== null ? 'Cursor' : 'Selected'} {xLabel}:
          </span>
          <span className="font-mono text-[#8c96ff] font-medium">
            {formatDetailVal(activeX, xUnit)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-[250px] lg:min-h-0 w-full p-3 sm:p-4 flex flex-col overflow-hidden">
      {/* แถวบนสุด: ปุ่มสลับ 3 กราฟอยู่บริเวณมุมซ้ายบน (มีพื้นหลังอีกเลเยอร์ + กดหรือเลื่อนสลับได้) */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 shrink-0">
        {/* พื้นหลังอีกเลเยอร์ของชุดปุ่มสลับกราฟ */}
        <div
          ref={tabBarRef}
          role="tablist"
          aria-label="Graph selector"
          onPointerDown={handleTabPointerDown}
          onPointerMove={handleTabPointerMove}
          onPointerUp={handleTabPointerUp}
          onPointerCancel={handleTabPointerUp}
          className="relative inline-grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#121212] select-none touch-none cursor-grab active:cursor-grabbing"
        >
          {GRAPH_TABS.map((tab, idx) => {
            const isActive = activeTabIndex === idx;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTabIndex(idx)}
                className={`relative z-10 min-w-[82px] sm:min-w-[94px] px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium transition-colors duration-200 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#c87236] text-white shadow-sm'
                    : 'bg-0 text-neutral-300 hover:bg-[#424242]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* พื้นที่แสดงกราฟ (สไลด์ไปทางซ้าย/ขวาต่อเนื่องทั้ง 3 กราฟ) */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        {isCalculating ? (
          <div className="w-full h-full bg-[#161616] border border-white/10 rounded-lg flex flex-col items-center justify-center gap-2">
            <div className="w-7 h-7 rounded-full border-2 border-white/20 border-t-blue-400 animate-spin" />
            <span className="text-xs text-neutral-300">Calculating graphs...</span>
          </div>
        ) : isUnavailable ? (
          <div className="w-full h-full bg-[#161616] border border-white/10 rounded-lg flex items-center justify-center px-4 text-center text-xs sm:text-sm text-neutral-400">
            Graph data is unavailable for {selectedElement?.symbol || 'this element'} ({status}).
          </div>
        ) : !isOk ? (
          <div className="w-full h-full bg-[#161616] border border-white/10 rounded-lg flex items-center justify-center px-4 text-center text-xs sm:text-sm text-neutral-500">
            Adjust parameters and click &quot;Calculate&quot; to generate graphs
          </div>
        ) : (
          /* แทร็กเลื่อนแนวนอน 3 กราฟ (เลื่อนซ้ายเมื่อไปกราฟถัดไป / เลื่อนขวาเมื่อย้อนกลับ) */
          <div
            className="flex h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(-${activeTabIndex * 100}%)` }}
          >
            {/* กราฟที่ 1: Voltage vs Thickness (V_SSE, V_ISHE, V_ANE) */}
            <div className="w-full h-full shrink-0 flex flex-col md:flex-row gap-3 min-h-0">
              <div className="flex-1 min-w-0 min-h-0">
                <StaticLineChart
                  xValues={simulationResult.tRange}
                  series={voltageSeries}
                  xUnit="t (nm)"
                  yUnit="Voltage (µV)"
                  markerX={values?.thickness ?? null}
                  hoverIndex={hoverIdxByGraph.voltage}
                  onHoverIndex={(idx) =>
                    setHoverIdxByGraph((prev) => ({ ...prev, voltage: idx }))
                  }
                />
              </div>
              {renderDetailSidebar({
                title: 'Voltage vs Thickness',
                subtitle: 'V_SSE = V_ISHE + V_ANE (µV) across t = 1–40 nm',
                xLabel: 't',
                xValues: simulationResult.tRange,
                xUnit: 'nm',
                seriesList: voltageSeries,
                hoverIdx: hoverIdxByGraph.voltage,
                defaultIdx: currentThicknessIdx,
              })}
            </div>

            {/* กราฟที่ 2: V_ISHE / rho(t) vs Thickness */}
            <div className="w-full h-full shrink-0 flex flex-col md:flex-row gap-3 min-h-0">
              <div className="flex-1 min-w-0 min-h-0">
                <StaticLineChart
                  xValues={simulationResult.tRange}
                  series={overRhoSeries}
                  xUnit="t (nm)"
                  yUnit="V_ISHE / ρ"
                  markerX={values?.thickness ?? null}
                  hoverIndex={hoverIdxByGraph.overRho}
                  onHoverIndex={(idx) =>
                    setHoverIdxByGraph((prev) => ({ ...prev, overRho: idx }))
                  }
                />
              </div>
              {renderDetailSidebar({
                title: 'Normalized ISHE Ratio',
                subtitle: 'V_ISHE / ρ(t) using Fuchs–Sondheimer resistivity',
                xLabel: 't',
                xValues: simulationResult.tRange,
                xUnit: 'nm',
                seriesList: overRhoSeries,
                hoverIdx: hoverIdxByGraph.overRho,
                defaultIdx: currentThicknessIdx,
              })}
            </div>

            {/* กราฟที่ 3: Spin Current Profile Js(z)/Js(0) */}
            <div className="w-full h-full shrink-0 flex flex-col md:flex-row gap-3 min-h-0">
              <div className="flex-1 min-w-0 min-h-0">
                <StaticLineChart
                  xValues={simulationResult.z}
                  series={spinProfileSeries}
                  xUnit="Depth z (nm)"
                  yUnit="Js(z) / Js(0)"
                  fixedYRange={[0, 1]}
                  hoverIndex={hoverIdxByGraph.spinProfile}
                  onHoverIndex={(idx) =>
                    setHoverIdxByGraph((prev) => ({ ...prev, spinProfile: idx }))
                  }
                />
              </div>
              {renderDetailSidebar({
                title: 'Spin Current Profile',
                subtitle: 'Spatial decay Js(z)/Js(0) along film depth z',
                xLabel: 'z',
                xValues: simulationResult.z,
                xUnit: 'nm',
                seriesList: spinProfileSeries,
                hoverIdx: hoverIdxByGraph.spinProfile,
                defaultIdx: 0,
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}