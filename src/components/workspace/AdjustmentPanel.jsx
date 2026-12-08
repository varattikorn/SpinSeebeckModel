// src/components/workspace/AdjustmentPanel.jsx
import React, { useState, useEffect, useRef } from 'react';

const SLIDER_CONFIGS = [
  {
    key: 'deltaT',
    label: 'Temperature difference',
    unit: 'K',
    min: -50,
    max: 50,
    step: 1,
    decimals: 0,
    allowNegative: true,
  },
  {
    key: 'thickness',
    label: 'Film thickness',
    unit: 'nm',
    min: 1,
    max: 40,
    step: 1,
    decimals: 0,
    allowNegative: false,
  },
  {
    key: 'lengthL',
    label: 'Workpiece length',
    unit: 'mm',
    min: 1,
    max: 10,
    step: 0.1,
    decimals: 1,
    allowNegative: false,
  },
];

function formatDraftValue(config, val) {
  return config.decimals > 0 ? Number(val).toFixed(config.decimals) : String(val);
}

export default function AdjustmentPanel({
  values,
  onChangeValue,
  onCancel,
  onReset,
  onCalculate,
  canCalculate = true,
  canCancel = false,
  isCalculating = false,
}) {
  // เก็บข้อความที่ผู้ใช้กำลังพิมพ์แยกจากค่าจริง เพื่อตรวจความถูกต้องก่อนอัปเดต
  const [drafts, setDrafts] = useState(() => ({
    deltaT: formatDraftValue(SLIDER_CONFIGS[0], values.deltaT),
    thickness: formatDraftValue(SLIDER_CONFIGS[1], values.thickness),
    lengthL: formatDraftValue(SLIDER_CONFIGS[2], values.lengthL),
  }));

  const [errorVisible, setErrorVisible] = useState(false);
  const errorTimerRef = useRef(null);

  // ซิงก์ค่าข้อความเมื่อมีการลากสไลเดอร์ กด Reset หรือเปลี่ยนธาตุใหม่ (ไม่ทับขณะที่กำลังพิมพ์ในช่องนั้น)
  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      SLIDER_CONFIGS.forEach((config) => {
        const isFocused =
          typeof document !== 'undefined' &&
          document.activeElement?.id === `input-${config.key}`;
        if (!isFocused) {
          next[config.key] = formatDraftValue(config, values[config.key]);
        }
      });
      return next;
    });
  }, [values.deltaT, values.thickness, values.lengthL]);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const showErrorPopup = () => {
    setErrorVisible(true);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      setErrorVisible(false);
    }, 2800);
  };

  const handleSliderChange = (config, rawVal) => {
    const parsed =
      config.decimals > 0
        ? Number(parseFloat(rawVal).toFixed(config.decimals))
        : parseInt(rawVal, 10);

    setErrorVisible(false);
    setDrafts((prev) => ({
      ...prev,
      [config.key]: formatDraftValue(config, parsed),
    }));
    onChangeValue(config.key, parsed);
  };

  // ตรวจสอบค่าที่พิมพ์เอง (จำนวนเต็มสำหรับ ΔT, t และทศนิยมไม่เกิน 1 ตำแหน่งสำหรับ L)
  const handleInputChange = (config, e) => {
    const raw = e.target.value.trim();
    const { key, min, max, decimals, allowNegative } = config;

    // อนุญาตให้ลบจนว่างชั่วคราวระหว่างกำลังพิมพ์ค่าใหม่
    if (raw === '') {
      setDrafts((prev) => ({ ...prev, [key]: '' }));
      return;
    }

    // กรณีพิมพ์เครื่องหมายลบ "-"
    if (raw === '-') {
      if (allowNegative) {
        setDrafts((prev) => ({ ...prev, [key]: '-' }));
      } else {
        showErrorPopup();
      }
      return;
    }

    // ตรวจรูปแบบตัวเลขตามจำนวนทศนิยมที่อนุญาต (ระหว่างพิมพ์ยอมให้ลงท้ายด้วยจุด เช่น "4." ได้ชั่วคราว)
    const typingRegex =
      decimals > 0
        ? allowNegative
          ? /^-?\d+(\.\d?)?$/
          : /^\d+(\.\d?)?$/
        : allowNegative
        ? /^-?\d+$/
        : /^\d+$/;

    if (!typingRegex.test(raw)) {
      showErrorPopup();
      return;
    }

    setDrafts((prev) => ({ ...prev, [key]: raw }));

    // หากเพิ่งพิมพ์จุดค้างไว้ (เช่น "4.") ให้รอพิมพ์เลขหลังจุดก่อนอัปเดตค่า
    if (raw.endsWith('.')) {
      const baseNum = parseFloat(raw);
      if (baseNum < min || baseNum > max) {
        showErrorPopup();
      }
      return;
    }

    const num =
      decimals > 0 ? Number(parseFloat(raw).toFixed(decimals)) : parseInt(raw, 10);

    if (num < min || num > max) {
      showErrorPopup();
      return;
    }

    // ค่าถูกต้อง: ปิดแจ้งเตือนและอัปเดตสไลเดอร์ + Value Set ทันที
    setErrorVisible(false);
    onChangeValue(key, num);
  };

  // เมื่อกด Enter หรือคลิกออกจากช่องพิมพ์ หากค่าไม่ถูกต้องให้แจ้งเตือนและคืนค่าล่าสุดที่ถูกต้อง
  const handleInputCommit = (config) => {
    const { key, min, max, decimals, allowNegative } = config;
    const raw = drafts[key].trim();

    const commitRegex =
      decimals > 0
        ? allowNegative
          ? /^-?\d+(\.\d)?$/
          : /^\d+(\.\d)?$/
        : allowNegative
        ? /^-?\d+$/
        : /^\d+$/;

    if (!commitRegex.test(raw)) {
      showErrorPopup();
      setDrafts((prev) => ({
        ...prev,
        [key]: formatDraftValue(config, values[key]),
      }));
      return;
    }

    const num =
      decimals > 0 ? Number(parseFloat(raw).toFixed(decimals)) : parseInt(raw, 10);

    if (num < min || num > max) {
      showErrorPopup();
      setDrafts((prev) => ({
        ...prev,
        [key]: formatDraftValue(config, values[key]),
      }));
      return;
    }

    setErrorVisible(false);
    setDrafts((prev) => ({
      ...prev,
      [key]: formatDraftValue(config, num),
    }));
    onChangeValue(key, num);
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

  const handleCancelClick = () => {
      setErrorVisible(false);
      if (onCancel) onCancel();
    };

  const handleResetClick = () => {
    setErrorVisible(false);
    setDrafts({
      deltaT: '1',
      thickness: '1',
      lengthL: '1.0',
    });
    onReset();
  };

  return (
    <div className="relative p-4 sm:p-5 flex flex-col justify-between">
      {/* ป๊อปอัพแจ้งเตือนด้านบนของกรอบ Adjustment เมื่อพิมพ์ค่าไม่ถูกต้อง */}
      <div
        role="alert"
        aria-live="assertive"
        className={`pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-30 transition-all duration-200 ${
          errorVisible
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-2'
        }`}
      >
        <div className="rounded-lg px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-white shadow-lg whitespace-nowrap">
          The value is not correct
        </div>
      </div>

      <h3 className="text-sm sm:text-[15px] font-semibold text-white mb-3.5">
        Adjustment
      </h3>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4 sm:gap-5">
        {/* ฝั่งซ้าย: แถบเลื่อนปรับค่า 3 ตัวแปร */}
        <div className="flex-1 min-w-0 space-y-3.5">
          {SLIDER_CONFIGS.map((config) => (
            <div key={config.key} className="w-full">
              {/* แถวบน: ชื่อตัวแปรด้านซ้าย + ช่องพิมพ์ตัวเลขและหน่วยด้านขวา */}
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor={`input-${config.key}`}
                  className="text-[11px] sm:text-xs text-neutral-300 truncate"
                >
                  {config.label}
                </label>

                <div className="flex items-center gap-1 text-[11px] sm:text-xs text-white shrink-0">
                  <input
                    id={`input-${config.key}`}
                    type="text"
                    autoComplete="off"
                    inputMode={
                      config.decimals > 0
                        ? 'decimal'
                        : config.allowNegative
                        ? 'text'
                        : 'numeric'
                    }
                    value={drafts[config.key]}
                    onChange={(e) => handleInputChange(config, e)}
                    onBlur={() => handleInputCommit(config)}
                    onKeyDown={handleInputKeyDown}
                    aria-label={`${config.label} value`}
                    className="w-12 bg-transparent hover:bg-white/10 focus:bg-white/15 rounded px-1 py-0.5 text-right text-[11px] sm:text-xs font-medium text-white focus:outline-none transition-colors select-text"
                  />
                  <span className="text-neutral-300 min-w-[20px]">
                    {config.unit}
                  </span>
                </div>
              </div>

              {/* แถบเลื่อน Slider */}
              <input
                type="range"
                min={config.min}
                max={config.max}
                step={config.step}
                value={values[config.key]}
                onChange={(e) => handleSliderChange(config, e.target.value)}
                aria-label={config.label}
                className="w-full h-[2px] bg-white/80 appearance-none cursor-pointer focus:outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-2 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:cursor-pointer"
              />
            </div>
          ))}
        </div>

{/* ฝั่งขวา: ปุ่ม Cancel (แสดงเมื่อมีการปรับค่าใหม่), Reset และ Calculate */}
        <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0 sm:w-[92px]">
          {canCancel && (
            <button
              type="button"
              onClick={handleCancelClick}
              className="flex-1 sm:flex-none w-full rounded-lg py-1.5 px-3 bg-[#363636] hover:bg-[#454545] text-xs sm:text-[13px] font-medium text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleResetClick}
            className="flex-1 sm:flex-none w-full rounded-lg py-1.5 px-3 bg-[#363636] hover:bg-[#454545] text-xs sm:text-[13px] font-medium text-white transition-colors cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={isCalculating || !canCalculate}
            onClick={onCalculate}
            className={`flex-1 sm:flex-none w-full rounded-lg py-1.5 px-3 text-xs sm:text-[13px] font-medium transition-colors ${
              isCalculating
                ? 'bg-[#9b592c] text-white cursor-wait'
                : canCalculate
                ? 'bg-[#c87236] hover:bg-[#da8042] text-white cursor-pointer'
                : 'bg-[#c87236]/35 text-white/45 cursor-not-allowed'
            }`}
          >
            {isCalculating ? '...' : 'Calculate'}
          </button>
        </div>
      </div>
    </div>
  );
}