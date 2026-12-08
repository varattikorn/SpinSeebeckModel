// src/components/workspace/SpinResultPanel.jsx
import React from 'react';

// จัดรูปแบบตัวเลขผลลัพธ์ให้กระชับและอ่านง่าย (รองรับค่าติดลบและเลขยกกำลังสำหรับค่าที่เล็กมาก)
function formatSpinValue(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '-';
  if (val === 0 || Math.abs(val) < 1e-12) return '0';
  const abs = Math.abs(val);
  if (abs < 0.001 || abs >= 1e5) return val.toExponential(2);
  return Number(val.toFixed(4)).toString();
}

export default function SpinResultPanel({
  selectedElement,
  simulationResult,
  isCalculating,
}) {
  const status = simulationResult?.status;
  const isOk = status === 'ok' && simulationResult?.cur;
  const isUnavailable = Boolean(status && status !== 'ok');

  // ค่าที่ดึงจาก simulationResult.cur ที่คำนวณมาจาก backend/physics_engine.py
  const metrics = [
    {
      key: 'vishe',
      base: 'V',
      sub: 'ISHE',
      value: isOk ? simulationResult.cur.ishe : null,
      unit: 'µV',
    },
    {
      key: 'vane',
      base: 'V',
      sub: 'ANE',
      value: isOk ? simulationResult.cur.ane : null,
      unit: 'µV',
    },
    {
      key: 'ssse',
      base: 'S',
      sub: 'SSE',
      value: isOk ? simulationResult.cur.s : null,
      unit: 'µV/K',
    },
  ];

  const renderValueText = (metric) => {
    if (isCalculating) return '...';
    if (isUnavailable) return 'N/A';
    if (!isOk) return '-';
    return `${formatSpinValue(metric.value)} ${metric.unit}`;
  };

  return (
    <div className="w-full min-h-[76px] lg:min-h-[84px] px-4 sm:px-6 py-3 flex flex-col justify-center shrink-0">
      {/* จัดเรียง 3 คอลัมน์สมดุลภายในกรอบ แสดงเฉพาะข้อความ ไม่มีกรอบตกแต่งซ้อน */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center">
        {metrics.map((metric) => (
          <div key={metric.key} className="min-w-0 flex flex-col items-center">
            <span className="text-[11px] sm:text-xs text-neutral-400 font-medium tracking-wide">
              {metric.base}
              <sub className="text-[9px] sm:text-[10px] font-normal ml-[1px]">
                {metric.sub}
              </sub>
            </span>

            <span
              className="mt-1 w-full truncate text-sm sm:text-base lg:text-lg font-semibold text-white tabular-nums leading-tight"
              title={renderValueText(metric)}
            >
              {renderValueText(metric)}
            </span>
          </div>
        ))}
      </div>

      {/* แจ้งสถานะแบบข้อความเรียบๆ กรณีธาตุที่เลือกไม่สามารถคำนวณฟิล์มได้ (เช่น insulator, liquid, nodata) */}
      {isUnavailable && !isCalculating && (
        <p className="mt-1.5 text-center text-[10px] sm:text-[11px] text-neutral-400">
          {selectedElement?.symbol ? `${selectedElement.symbol}: ` : ''}
          No calculation data ({status})
        </p>
      )}
    </div>
  );
}