// src/components/workspace/SimulationWorkspace.jsx
import React from 'react';
import AdjustmentPanel from './AdjustmentPanel';
import ValueSetPanel from './ValueSetPanel';
import AnimationPanel from './AnimationPanel';
import SpinResultPanel from './SpinResultPanel';
import GraphPanel from './GraphPanel';

// ชั้นครอบเบลอชั่วคราวพร้อมข้อความ "Pending..." ระหว่างที่ผู้ใช้ปรับค่าใหม่ก่อนกด Calculate
function PendingOverlay({ visible }) {
  if (!visible) return null;
  return (
    <div
      className="absolute inset-0 z-30 bg-black/45 backdrop-blur-[5px] flex items-center justify-center transition-all duration-200 select-none"
      style={{ WebkitBackdropFilter: 'blur(5px)' }}
    >
      <span className="text-xs sm:text-sm font-medium text-neutral-300/80 tracking-wide">
        Pending...
      </span>
    </div>
  );
}

export default function SimulationWorkspace({
  selectedElement,
  values,
  calculatedValues,
  physicsData,
  onChangeValue,
  onCancel,
  onReset,
  onCalculate,
  canCalculate,
  canCancel,
  isPending,
  simulationResult,
  isCalculating,
}) {
  const hasCalculated = calculatedValues !== null;

  return (
    <div className="w-full h-full rounded-lg border border-white/25 bg-[#1f1f1f] flex flex-col overflow-y-auto md:overflow-hidden">
      {/* ครึ่งบน: แบ่งซ้าย (Adjustment + Value Set) และขวา (อนิเมชั่น + ค่าสปิน) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-white/20 shrink-0 lg:flex-[56] min-h-0">
        {/* คอลัมน์ซ้าย: Adjustment ด้านบน + Value Set ด้านล่าง */}
        <div className="lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-white/20 min-h-0">
          <div className="border-b border-white/20 shrink-0">
            <AdjustmentPanel
              values={values}
              onChangeValue={onChangeValue}
              onCancel={onCancel}
              onReset={onReset}
              onCalculate={onCalculate}
              canCalculate={canCalculate}
              canCancel={canCancel}
              isCalculating={isCalculating}
            />
          </div>

          <ValueSetPanel values={values} />
        </div>

        {/* คอลัมน์ขวา: ส่วนแสดงอนิเมชั่น ด้านบน + ส่วนแสดงค่า V_ISHE, V_ANE, S_SSE ด้านล่าง */}
        <div className="lg:col-span-6 flex flex-col min-h-0">
          {/* ส่วนแสดงอนิเมชั่น 3D: ใช้ calculatedValues เพื่อคงค่าเดิมไว้จนกว่าจะกด Calculate ใหม่ */}
          <div className="relative flex-1 min-h-0 flex flex-col border-b border-white/20 overflow-hidden">
            <AnimationPanel
              selectedElement={selectedElement}
              values={calculatedValues}
              hasCalculated={hasCalculated}
              physicsData={physicsData}
              simulationResult={simulationResult}
              isCalculating={isCalculating}
            />
            <PendingOverlay visible={isPending} />
          </div>

          {/* ส่วนแสดงค่า V_ISHE, V_ANE, S_SSE */}
          <div className="relative shrink-0 overflow-hidden">
            <SpinResultPanel
              selectedElement={selectedElement}
              simulationResult={simulationResult}
              isCalculating={isCalculating}
            />
            <PendingOverlay visible={isPending} />
          </div>
        </div>
      </div>

      {/* ครึ่งล่าง: ส่วนแสดงกราฟเต็มความกว้าง */}
      <div className="relative flex-1 lg:flex-[44] min-h-0 flex flex-col overflow-hidden">
        <GraphPanel
          selectedElement={selectedElement}
          values={calculatedValues || values}
          simulationResult={simulationResult}
          isCalculating={isCalculating}
        />
        <PendingOverlay visible={isPending} />
      </div>
    </div>
  );
}