// src/pages/NewSimulatorPage.jsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  MAIN_TABLE_ELEMENTS,
  LANTHANIDE_ELEMENTS,
  ACTINIDE_ELEMENTS,
} from '../data/periodicTableData';
import SimulationWorkspace from '../components/workspace/SimulationWorkspace';

// ตัวเลือกโหมดในปุ่ม Dropdown ด้านบนซ้าย
const MODE_OPTIONS = ['Element', 'Compound'];

// ค่าเริ่มต้นของ Adjustment (Reset จะกลับมาที่ 1, 1, 1)
const DEFAULT_ADJUSTMENT_VALUES = {
  deltaT: 1,
  thickness: 1,
  lengthL: 1,
};

// ฟังก์ชันตรวจว่าค่าที่ปรับอยู่ตรงกับค่าอ้างอิงหรือไม่
function areAdjustmentValuesEqual(a, b) {
  if (!a || !b) return false;
  return (
    Number(a.deltaT) === Number(b.deltaT) &&
    Number(a.thickness) === Number(b.thickness) &&
    Number(a.lengthL) === Number(b.lengthL)
  );
}



// ที่อยู่ Backend Python (FastAPI) — หากตั้ง proxy ใน vite.config.js แล้ว สามารถเปลี่ยนเป็น '' ได้
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '');

// ฟังก์ชันช่วยดึงค่าตัวแปรจาก JSON ของ Python รองรับชื่อคีย์หลายรูปแบบทั้งชั้นนอกและชั้นใน
function formatPhysicsValue(val, unit = '') {
  if (val === null || val === undefined || val === '') return '-';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '-';
    const formatted =
      val === 0
        ? '0'
        : Math.abs(val) < 0.0001 || Math.abs(val) >= 1e5
        ? val.toExponential(3)
        : Number(val.toPrecision(5)).toString();
    return unit ? `${formatted} ${unit}` : formatted;
  }
  return unit ? `${val} ${unit}` : String(val);
}

// ดึงชื่อคีย์ให้ตรงกับ ELEMENTS_DATA ใน backend/physics_engine.py
function extractElementPhysics(rawData) {
  if (!rawData || typeof rawData !== 'object') return null;
  return {
    theta_sh: rawData.spinHallAngle ?? null,
    rho_bulk: rawData.resistivity ?? null,
    lambda_s: rawData.spinDiffusionLength ?? null,
    mu_atom: rawData.atomicMoment ?? null,
    mu_sat: rawData.magneticMoment ?? null,
    alpha_ane: rawData.aneCoefficient ?? null,
    status: rawData.status ?? null,
  };
}

// หน้าต่างป๊อปอัพยืนยันการล้างข้อมูลแดชบอร์ด
function ClearConfirmModal({ isOpen, onCancel, onConfirm }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-modal-title"
    >
      {/* ปรับความโค้งกล่องป๊อปอัพตรง rounded-2xl */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="rounded-xl w-full max-w-[380px] bg-[#171b26] p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.75)] text-white"
      >
        {/* ไอคอนแจ้งเตือน */}
        <div className="w-11 h-11 rounded-full flex items-center justify-center mb-4">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="w-5 h-5 text-red-300"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
        </div>

        <h3 id="clear-modal-title" className="text-lg font-semibold text-white">
          Clear Dashboard?
        </h3>
        <p className="mt-2 text-sm text-neutral-300 leading-relaxed">
          Are you sure you want to clear all current data and reset the dashboard
          to its initial state?
        </p>

        {/* ปุ่ม Cancel และ Confirm (ปรับความโค้งตรง rounded-lg) */}
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-neutral-200 bg-white/10 hover:bg-white/15 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg px-4 py-2 text-sm font-medium text-white bg-[#7a2e2e] hover:bg-[#943838] transition-all shadow-lg shadow-red-950/40 cursor-pointer"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function NewSimulatorPage() {
  // ===================================================================
  // State หลักของแดชบอร์ด
  // ===================================================================
  const [selectedMode, setSelectedMode] = useState('Element'); // 'Element' | 'Compound'
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);

  // State สำหรับ Step 2: การเปิด/ปิดตารางธาตุ และการเลือกธาตุ
  const [isTableOpen, setIsTableOpen] = useState(false);
  const [hoveredElement, setHoveredElement] = useState(null); // ธาตุที่กำลังเอาเมาส์ชี้
  const [pendingElement, setPendingElement] = useState(null); // ธาตุที่คลิกไว้ก่อนกด Confirm Select
  const [selectedItem, setSelectedItem] = useState(null); // ธาตุที่กด Confirm Select แล้ว
  const [dashboardCards, setDashboardCards] = useState([]);

// State สำหรับ Step 3: พื้นที่ทำงาน (Workspace), ค่า Adjustment และผลคำนวณจาก Python
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  const [adjustmentValues, setAdjustmentValues] = useState(DEFAULT_ADJUSTMENT_VALUES);
  const [calculatedValues, setCalculatedValues] = useState(null); // ค่าล่าสุดที่กด Calculate แล้ว
  const [cancelBaseline, setCancelBaseline] = useState(DEFAULT_ADJUSTMENT_VALUES); // ค่าก่อนหน้าที่ปุ่ม Cancel จะย้อนกลับไป
  const [simulationResult, setSimulationResult] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);

  // เงื่อนไขสถานะปุ่มและหน้าต่างเบลอ Pending
  const hasCalculated = calculatedValues !== null;
  const isDirtyFromCalculated =
    hasCalculated && !areAdjustmentValuesEqual(adjustmentValues, calculatedValues);
  const canCalculate = !hasCalculated || isDirtyFromCalculated; // พร้อมกดสีส้มปกติเมื่อยังไม่เคยคำนวณ หรือมีการปรับค่า/รีเซ็ตใหม่
  const canCancel = !areAdjustmentValuesEqual(adjustmentValues, cancelBaseline); // แสดงปุ่ม Cancel เฉพาะเมื่อค่าเปลี่ยนจากฐานล่าสุด (Reset จะซ่อนปุ่มนี้)
  const isPending = isDirtyFromCalculated; // เบลอพร้อมข้อความ "Pending..." เฉพาะการปรับค่าครั้งถัดจากครั้งแรก

  // State สำหรับข้อมูลที่คำนวณจาก Python และสถานะโหลดหมุน
  const [activePhysicsData, setActivePhysicsData] = useState(null);
  const [isLoadingPhysics, setIsLoadingPhysics] = useState(false);

  // State เปิด/ปิดป๊อปอัพยืนยันการล้างแดชบอร์ด
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);

  const dropdownRef = useRef(null);
  const physicsCacheRef = useRef({});
  const elementsPromiseRef = useRef(null);
  const calcAbortRef = useRef(null);

  // ลำดับการแสดงข้อมูลบนแผงด้านซ้าย: ธาตุที่กำลัง Hover > ธาตุที่คลิกไว้ > ธาตุที่ยืนยันแล้ว
  const displayElement = hoveredElement || pendingElement || selectedItem;

  // โหลดข้อมูลธาตุทั้ง 118 ธาตุจาก Python (/api/elements) และเก็บลงแคช
  const loadElementsFromPython = useCallback(async () => {
    if (Object.keys(physicsCacheRef.current).length > 0) {
      return physicsCacheRef.current;
    }

    if (!elementsPromiseRef.current) {
      elementsPromiseRef.current = fetch(`${API_BASE_URL}/api/elements`)
        .then((res) => {
          if (!res.ok) throw new Error('Failed to fetch /api/elements');
          return res.json();
        })
        .then((list) => {
          const cache = {};
          if (Array.isArray(list)) {
            list.forEach((item) => {
              if (item?.symbol) {
                cache[item.symbol] = extractElementPhysics(item);
              }
            });
          }
          physicsCacheRef.current = cache;
          return cache;
        })
        .catch((err) => {
          elementsPromiseRef.current = null; // อนุญาตให้ลองโหลดใหม่หากเพิ่งสตาร์ทเซิร์ฟเวอร์ Python
          throw err;
        });
    }

    return elementsPromiseRef.current;
  }, []);

  // โหลดล่วงหน้าทันทีที่เข้าหน้าแดชบอร์ด
  useEffect(() => {
    loadElementsFromPython().catch(() => {});
  }, [loadElementsFromPython]);

  // อัปเดตค่า Data value ตามธาตุที่กำลัง Hover / คลิก / ยืนยัน
  useEffect(() => {
    if (!displayElement) {
      setActivePhysicsData(null);
      setIsLoadingPhysics(false);
      return;
    }

    const symbol = displayElement.symbol;
    if (physicsCacheRef.current[symbol]) {
      setActivePhysicsData(physicsCacheRef.current[symbol]);
      setIsLoadingPhysics(false);
      return;
    }

    let isCancelled = false;
    setIsLoadingPhysics(true);

    loadElementsFromPython()
      .then((cache) => {
        if (isCancelled) return;
        setActivePhysicsData(cache[symbol] || null);
        setIsLoadingPhysics(false);
      })
      .catch(() => {
        if (isCancelled) return;
        setActivePhysicsData(null);
        setIsLoadingPhysics(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [displayElement, loadElementsFromPython]);

  useEffect(() => {
    return () => {
      if (calcAbortRef.current) calcAbortRef.current.abort();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setModeDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setModeDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // ===================================================================
  // ฟังก์ชันรองรับการคลิกปุ่มต่างๆ
  // ===================================================================
  const handleSelectMode = (mode) => {
    setSelectedMode(mode);
    setModeDropdownOpen(false);
  };

  const handleOpenFilePopup = () => {
    // TODO (Step ถัดไป): เปิดป๊อปอัพตั้งค่า File
  };

  const handleOpenPeriodicTablePopup = () => {
    // TODO (Step ถัดไป): เปิดป๊อปอัพตารางธาตุ (Periodic Table)
  };

  // กดปุ่ม Select Element / Change Element เพื่อเลื่อนตารางธาตุออกมา (หรือพับกลับ)
  const handleOpenSelectElementPopup = () => {
    setIsTableOpen((prev) => {
      const nextState = !prev;
      if (nextState) {
        setPendingElement(null); // รีเซ็ตสถานะปุ่ม Confirm Select เป็นสีเทาจนกว่าจะคลิกธาตุ
        setHoveredElement(null);
      } else {
        setHoveredElement(null);
        setPendingElement(null);
      }
      return nextState;
    });
  };

  const handleElementHover = (el) => {
    setHoveredElement(el);
  };

  const handleElementClick = (el) => {
    setPendingElement(el);
  };

// กดยืนยันการเลือกธาตุ -> บันทึกธาตุ, ปิดตารางธาตุ และปัดทิ้ง/รีเซ็ต Workspace เพื่อเริ่มคำนวณธาตุใหม่
  const handleConfirmSelectElement = () => {
    if (!pendingElement) return;
    if (calcAbortRef.current) calcAbortRef.current.abort();

    setSelectedItem(pendingElement);
    setPendingElement(null);
    setHoveredElement(null);
    setIsTableOpen(false);

    // ปัดทิ้ง Workspace และรีเซ็ตค่าทั้งหมดให้ผู้ใช้กด Open Workspace ใหม่สำหรับธาตุที่เปลี่ยน
    setIsWorkspaceOpen(false);
    setAdjustmentValues(DEFAULT_ADJUSTMENT_VALUES);
    setCalculatedValues(null);
    setCancelBaseline(DEFAULT_ADJUSTMENT_VALUES);
    setSimulationResult(null);
    setIsCalculating(false);
  };

  // ปุ่ม Open Workspace / Hide Workspace (กดได้เมื่อยืนยันเลือกธาตุแล้ว)
  const handleToggleWorkspace = () => {
    if (!selectedItem) return;
    setIsTableOpen(false);
    setIsWorkspaceOpen((prev) => !prev);
  };

  // อัปเดตค่าแต่ละตัวแปรใน Adjustment (พรีวิวเรียลไทม์ที่ Value Set)
  const handleChangeAdjustment = (key, value) => {
    setAdjustmentValues((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // ปุ่ม Cancel: ย้อนค่ากลับไปที่ค่าก่อนหน้า (ครั้งแรก = 1, 1, 1 / ครั้งถัดไป = ค่าที่คำนวณไว้ล่าสุด) และซ่อนปุ่ม Cancel
  const handleCancelAdjustment = () => {
    setAdjustmentValues({ ...cancelBaseline });
  };

  // ปุ่ม Reset: คืนค่าเริ่มต้น 1, 1, 1 (ให้สิทธิ์ใหญ่กว่า Cancel จึงตั้ง cancelBaseline เป็นค่าเริ่มต้นเพื่อซ่อนปุ่ม Cancel)
  const handleResetAdjustment = () => {
    setAdjustmentValues(DEFAULT_ADJUSTMENT_VALUES);
    setCancelBaseline(DEFAULT_ADJUSTMENT_VALUES);
  };

  // ปุ่ม Calculate: ส่งค่าไปคำนวณที่ Python (/api/simulate) และล็อกค่าที่คำนวณไว้
  const handleCalculateSimulation = async () => {
    if (!selectedItem || !canCalculate) return;
    if (calcAbortRef.current) calcAbortRef.current.abort();

    const controller = new AbortController();
    calcAbortRef.current = controller;
    const snapshot = { ...adjustmentValues };
    setIsCalculating(true);

    try {
      const params = new URLSearchParams({
        symbol: selectedItem.symbol,
        deltaT: String(snapshot.deltaT),
        thickness: String(snapshot.thickness),
        lengthL: String(snapshot.lengthL),
      });

      const res = await fetch(`${API_BASE_URL}/api/simulate?${params.toString()}`, {
        signal: controller.signal,
      });

      if (!res.ok) throw new Error('Failed to fetch /api/simulate');
      const data = await res.json();
      setSimulationResult(data);
      setCalculatedValues(snapshot);
      setCancelBaseline(snapshot);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setSimulationResult(null);
    } finally {
      if (!controller.signal.aborted) {
        setIsCalculating(false);
      }
    }
  };

  const handleConfirmClear = () => {
    if (calcAbortRef.current) calcAbortRef.current.abort();
    setSelectedItem(null);
    setPendingElement(null);
    setHoveredElement(null);
    setIsTableOpen(false);
    setIsWorkspaceOpen(false);
    setAdjustmentValues(DEFAULT_ADJUSTMENT_VALUES);
    setCalculatedValues(null);
    setCancelBaseline(DEFAULT_ADJUSTMENT_VALUES);
    setSimulationResult(null);
    setIsCalculating(false);
    setActivePhysicsData(null);
    setIsLoadingPhysics(false);
    setDashboardCards([]);
    setSelectedMode('Element');
    setModeDropdownOpen(false);
    setIsClearModalOpen(false);
  };

  // ฟังก์ชันสร้างช่องธาตุแต่ละช่องในตารางธาตุ (จัดวางเลขอะตอมมุมซ้ายบนและสัญลักษณ์แบบ Pt)
  const renderElementCell = (el, isFBlock = false) => {
    const isPending = pendingElement?.symbol === el.symbol;
    const isConfirmed = selectedItem?.symbol === el.symbol;
    const isHovered = hoveredElement?.symbol === el.symbol;

    const baseBg = isFBlock ? 'bg-[#5c6da8]' : 'bg-[#3c4b7d]';
    const activeRing = isPending
      ? 'ring-2 ring-[#6ee7b7] bg-[#4f64a8] z-10'
      : isConfirmed
      ? 'ring-1 ring-white/90 bg-[#4a5c99]'
      : isHovered
      ? 'brightness-125 z-10'
      : '';

    return (
      <button
        key={el.symbol}
        type="button"
        onMouseEnter={() => handleElementHover(el)}
        onClick={() => handleElementClick(el)}
        style={
          !isFBlock
            ? { gridColumnStart: el.col, gridRowStart: el.row }
            : undefined
        }
        title={`${el.z} ${el.name} (${el.symbol})`}
        className={`relative aspect-square w-full ${baseBg} ${activeRing} text-white flex flex-col items-center justify-center transition-all duration-150 cursor-pointer focus:outline-none`}
      >
        <span className="absolute top-[2px] left-[3px] text-[7px] sm:text-[8px] lg:text-[9px] leading-none font-normal text-white/90">
          {el.z}
        </span>
        <span className="text-[10px] sm:text-xs lg:text-sm xl:text-[15px] font-semibold leading-none tracking-tight mt-1">
          {el.symbol}
        </span>
      </button>
    );
  };

  // ข้อความสถานะในพื้นที่ด้านขวาตามเงื่อนไข Step 2
  const workspaceStatusText =
    !isTableOpen && selectedItem
      ? 'Select values to calculate'
      : 'Select an element...';

  return (
    <main className="relative flex-1 min-h-0 w-full bg-black text-white flex flex-col md:flex-row md:overflow-hidden select-none">
      {/* =================================================================
          แถบเครื่องมือด้านบน (แสดงผลคงที่ทั้งโหมด Element และ Compound)
         ================================================================= */}
      <div
        className={`md:absolute md:top-3.5 md:left-4 md:right-5 z-30 flex flex-col md:flex-row items-stretch md:items-center gap-2.5 md:gap-3.5 p-3 md:p-0 border-b border-white/10 md:border-b-0 ${
          selectedMode === 'Element'
            ? 'bg-[#222222] md:bg-transparent'
            : 'bg-black md:bg-transparent'
        }`}
      >
        {/* แคปซูลซ้าย: ไอคอน + ชื่อโปรเจกต์ | Dropdown เลือก Element / Compound
            (ปรับความโค้งตรง rounded-xl) */}
        <div className="rounded-2xl bg-[#13182b]  sm:px-4 h-[58px] sm:h-[64px] flex items-center justify-between md:justify-start gap-3 sm:gap-4 shrink-0">
          {/* ส่วนไอคอน + ชื่อโมเดล */}
          <div className="flex items-center gap-2.5 sm:gap-3 pr-1">
            {/* ----------------------------------------------------------
                [จุดใส่รูปไอคอนหน้าชื่อโปรเจกต์]
                วิธีใส่รูป: นำไฟล์ไอคอนไปวางที่ public/images/project-icon.png
                แล้วลบกล่อง <div> ด้านล่างออก และเปิดคอมเมนต์แท็ก <img> แทน
               ---------------------------------------------------------- */}

            <img
              src="/images/project-icon.png"
              alt="Project Icon"
              className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 object-contain rounded-md"
            />

            <div className="text-[10px] sm:text-[11px] lg:text-xs font-semibold leading-[1.25] text-white/95 tracking-tight">
              <p>The Prediction Model</p>
              <p>of Spin Seebeck Coefficient</p>
              <p>on Periodic Table</p>
            </div>
          </div>

          {/* เส้นคั่นแนวตั้ง */}
          <div className="w-[1px] h-9 bg-white/25 shrink-0" />

          {/* ชุดปุ่ม Dropdown: ล็อกความกว้างคงที่ (w-[122px] sm:w-[132px]) ไม่ให้ขยับเมื่อเปลี่ยนเป็น Compound */}
          <div ref={dropdownRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setModeDropdownOpen((prev) => !prev)}
              aria-expanded={modeDropdownOpen}
              className="w-[122px] sm:w-[132px] flex items-center justify-between gap-2 px-2 py-2 rounded-lg text-sm sm:text-[15px] font-normal text-white/95 hover:text-white transition-colors cursor-pointer"
            >
              <span className="truncate">{selectedMode}</span>
              <svg
                viewBox="0 0 20 20"
                fill="none"
                className={`w-4 h-4 shrink-0 text-white/80 transition-transform duration-200 ${
                  modeDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 7.5l5 5 5-5" />
              </svg>
            </button>

            {/* กล่องเมนูดรอปดาวน์ (ปรับความโค้งตรง rounded-xl) */}
            {modeDropdownOpen && (
              <div className="rounded-xl absolute right-0 top-[calc(100%+12px)] z-40 w-full bg-[#161c32] border border-white/15 p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
                {MODE_OPTIONS.map((option) => {
                  const isActive = selectedMode === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleSelectMode(option)}
                      className={`w-full px-3 py-2 rounded-lg text-left text-sm flex items-center justify-between transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white/15 text-white font-medium'
                          : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span>{option}</span>
                      {isActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* แคปซูลขวา: ปุ่ม File • และ Periodic Table • (ปรับความโค้งตรง rounded-xl) */}
        <div className="rounded-2xl flex-1 bg-[#13182b] px-5 sm:px-7 h-[50px] md:h-[64px] flex items-center gap-6 sm:gap-9 shadow-lg shadow-black/40">
          <button
            type="button"
            onClick={handleOpenFilePopup}
            className="flex items-center gap-2 text-sm sm:text-[15px] font-normal text-white/90 hover:text-white transition-colors cursor-pointer"
          >
            <span>File</span>
            <span className="w-2 h-2 rounded-full bg-white/90 inline-block" />
          </button>

          <button
            type="button"
            onClick={handleOpenPeriodicTablePopup}
            className="flex items-center gap-2 text-sm sm:text-[15px] font-normal text-white/90 hover:text-white transition-colors cursor-pointer"
          >
            <span>Periodic Table</span>
            <span className="w-2 h-2 rounded-full bg-white/90 inline-block" />
          </button>
        </div>
      </div>

      {/* =================================================================
          พื้นที่ด้านล่างแถบเครื่องมือ: แสดงผลตามโหมดที่เลือก
          - โหมด Element: แสดงแถบซ้าย + พื้นที่ทำงานหลักด้านขวา
          - โหมด Compound: เว้นว่างไว้เป็นสีดำ (สำหรับใส่เลย์เอาต์ใหม่ในอนาคต)
         ================================================================= */}
      {selectedMode === 'Element' ? (
        <>
          {/* แถบด้านซ้าย (Left Sidebar: z-20 เพื่อให้ตารางธาตุเลื่อนออกมาจากใต้แผ่นสีเทานี้) */}
          <aside className="relative z-20 w-full md:w-[23.5%] md:min-w-[230px] md:max-w-[320px] 2xl:max-w-[360px] bg-[#242424] border-b md:border-b-0 md:border-r border-white/15 flex flex-col justify-between px-4 sm:px-5 pt-4 md:pt-[96px] pb-4 sm:pb-5 shrink-0">
            <div className="flex-1 min-h-0 flex flex-col items-start gap-3.5 w-full">
              {/* ปุ่ม Select Element -> เปลี่ยนเป็น Change Element เมื่อยืนยันเลือกธาตุแล้ว */}
              <button
                type="button"
                onClick={handleOpenSelectElementPopup}
                className="rounded-lg px-3.5 py-1.5 bg-[#1d2338] hover:bg-[#272f4a] text-xs sm:text-[13px] font-medium text-white/95 transition-all cursor-pointer shrink-0"
              >
                {selectedItem ? 'Change Element' : 'Select Element'}
              </button>

              {/* แผงแสดงข้อมูลธาตุและค่าจาก Python (แสดงเมื่อ Hover / คลิก / ยืนยันเลือกธาตุ) */}
              {displayElement && (
                <div className="relative flex-1 min-h-0 w-full rounded-lg border border-white/25 bg-[#242424] p-3.5 sm:p-4 flex flex-col overflow-y-auto">
                  {/* แอนิเมชันหมุนโหลดตรงกลางแผงสีเทาด้านซ้าย กรณี Python คำนวณส่งค่ามาไม่ทัน */}
                  {isLoadingPhysics && (
                    <div
                      aria-label="Loading element physics data"
                      className="absolute inset-0 z-20 rounded-2xl bg-[#242424]/75 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2.5"
                    >
                      <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-blue-400 animate-spin" />
                      <span className="text-[11px] text-neutral-300 tracking-wide">
                        Calculating...
                      </span>
                    </div>
                  )}

                  {/* ส่วนบน: กล่องสัญลักษณ์ธาตุ + ข้อมูลพื้นฐาน */}
                  <div className="flex items-start gap-3">
                    <div className="relative w-[78px] h-[78px] lg:w-[88px] lg:h-[88px] shrink-0 bg-[#3c4b7d] flex items-center justify-center text-white">
                      <span className="absolute top-1.5 left-2 text-[11px] lg:text-xs leading-none text-white/90">
                        {displayElement.z}
                      </span>
                      <span className="text-3xl lg:text-4xl font-semibold leading-none mt-2">
                        {displayElement.symbol}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 text-[10px] lg:text-[11px] leading-[1.65] text-white/90 space-y-0.5">
                      <p className="truncate">
                        <span className="text-neutral-300">Name: </span>
                        <span className="font-medium text-white">{displayElement.name}</span>
                      </p>
                      <p>
                        <span className="text-neutral-300">Atomic Number: </span>
                        <span className="font-medium text-white">{displayElement.z}</span>
                      </p>
                      <p>
                        <span className="text-neutral-300">Chemical Symbol: </span>
                        <span className="font-medium text-white">{displayElement.symbol}</span>
                      </p>
                      <p className="flex items-center gap-3">
                        <span>
                          <span className="text-neutral-300">Group: </span>
                          <span className="font-medium text-white">{displayElement.group}</span>
                        </span>
                        <span>
                          <span className="text-neutral-300">Period: </span>
                          <span className="font-medium text-white">{displayElement.period}</span>
                        </span>
                      </p>
                      <p className="truncate" title={displayElement.category}>
                        <span className="text-neutral-300">Categories: </span>
                        <span className="font-medium text-white">{displayElement.category}</span>
                      </p>
                    </div>
                  </div>

                  {/* ส่วนล่าง: Data value จาก Python */}
                  <div className="mt-5 pt-1">
                    <h4 className="text-xs sm:text-sm font-medium text-white mb-2.5">
                      Data value
                    </h4>
                    <div className="space-y-1.5 text-[10px] lg:text-[11px] text-neutral-300">
                      <p className="flex justify-between gap-2">
                        <span>Theta_SH:</span>
                        <span className="font-mono text-white">
                          {formatPhysicsValue(activePhysicsData?.theta_sh)}
                        </span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span>Rho (bulk):</span>
                        <span className="font-mono text-white">
                          {formatPhysicsValue(activePhysicsData?.rho_bulk, 'µΩ·cm')}
                        </span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span>Lambda_s:</span>
                        <span className="font-mono text-white">
                          {formatPhysicsValue(activePhysicsData?.lambda_s, 'nm')}
                        </span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span>Mu_atom (hund):</span>
                        <span className="font-mono text-white">
                          {formatPhysicsValue(activePhysicsData?.mu_atom, 'µB')}
                        </span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span>Mu_sat (ferromagnet):</span>
                        <span className="font-mono text-white">
                          {formatPhysicsValue(activePhysicsData?.mu_sat, 'µB')}
                        </span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span>Alpha_ane:</span>
                        <span className="font-mono text-white">
                          {formatPhysicsValue(activePhysicsData?.alpha_ane, 'µV/K')}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ปุ่ม Clear Dashboard (ปรับความโค้งตรง rounded-lg) */}
            <div className="mt-4 md:mt-3 pt-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsClearModalOpen(true)}
                className="rounded-lg px-3.5 py-1.5 bg-[#642828] hover:bg-[#7d3232] text-xs sm:text-[13px] font-medium text-white/95 transition-all cursor-pointer"
              >
                Clear Dashboard
              </button>
            </div>
          </aside>

          {/* พื้นที่ทำงานหลักด้านขวา (Right Workspace: จัดระยะห่างบน/ซ้าย/ขวา/ล่างให้รับกับแถบซ้ายและแถบ File ด้านบน) */}
          <section className="relative z-10 flex-1 min-h-[540px] md:min-h-0 bg-black flex flex-col justify-between pt-4 md:pt-[96px] pl-4 sm:pl-5 pr-4 sm:pr-5 pb-3 sm:pb-4 overflow-hidden">
            {/* แถวปุ่ม Open Workspace / Hide Workspace (อยู่ระดับเดียวกับปุ่ม Select Element) */}
            <div className="flex items-center justify-start mb-3.5 shrink-0">
              <button
                type="button"
                disabled={!selectedItem}
                onClick={handleToggleWorkspace}
                className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-[13px] font-medium transition-colors ${
                  !selectedItem
                    ? 'bg-[#363636] text-neutral-400 cursor-not-allowed'
                    : isWorkspaceOpen
                    ? 'bg-[#1d2338] hover:bg-[#272f4a] text-white/95 cursor-pointer'
                    : 'bg-[#c87236] hover:bg-[#da8042] text-white cursor-pointer'
                }`}
              >
                {isWorkspaceOpen ? 'Hide Workspace' : 'Open Workspace'}
              </button>
            </div>

            {/* พื้นที่แสดงผลหลัก (ตรงกลาง + พื้นที่ Workspace ด้านล่าง + ตารางธาตุด้านบน) */}
            <div className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-center">
              {/* ข้อความตรงกลาง (แสดงเมื่อทั้งตารางธาตุและ Workspace ปิดอยู่) */}
              <div
                className={`transition-all duration-300 ${
                  isTableOpen || isWorkspaceOpen
                    ? 'opacity-0 pointer-events-none scale-95'
                    : 'opacity-100 scale-100'
                }`}
              >
                {dashboardCards.length === 0 ? (
                  <p className="text-sm sm:text-base font-normal text-neutral-500 tracking-wide">
                    {workspaceStatusText}
                  </p>
                ) : (
                  <div className="w-full h-full" />
                )}
              </div>

              {/* Step 3: พื้นที่ปรับค่าและแสดงผล (z-10 อยู่ใต้ตารางธาตุ — เลื่อนเข้า/ออกจากขอบด้านขวา) */}
              <div
                aria-hidden={!isWorkspaceOpen}
                className={`absolute inset-0 z-10 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isWorkspaceOpen
                    ? 'translate-x-0 pointer-events-auto'
                    : 'translate-x-[108%] pointer-events-none'
                }`}
              >
                <SimulationWorkspace
                  selectedElement={selectedItem}
                  values={adjustmentValues}
                  calculatedValues={calculatedValues}
                  physicsData={activePhysicsData}
                  onChangeValue={handleChangeAdjustment}
                  onCancel={handleCancelAdjustment}
                  onReset={handleResetAdjustment}
                  onCalculate={handleCalculateSimulation}
                  canCalculate={canCalculate}
                  canCancel={canCancel}
                  isPending={isPending}
                  simulationResult={simulationResult}
                  isCalculating={isCalculating}
                />
              </div>

              {/* Step 2: แผงตารางธาตุ (z-20 อยู่เหนือ Workspace — เลื่อนออกมาจากใต้แผ่นสีเทาด้านซ้าย) */}
              <div
                aria-hidden={!isTableOpen}
                className={`absolute inset-0 z-20 flex flex-col items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isTableOpen
                    ? 'translate-x-0 pointer-events-auto'
                    : '-translate-x-[108%] pointer-events-none'
                }`}
              >
                {/* กล่องตารางธาตุ */}
                <div
                  onMouseLeave={() => setHoveredElement(null)}
                  className="w-full max-w-[1040px] max-h-[calc(100%-36px)] rounded-lg border border-white/25 bg-[#1f1f1f] px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6 flex flex-col justify-between overflow-x-auto overflow-y-auto"
                >
                  {/* ตารางธาตุ 18 หมู่หลัก + Lanthanides & Actinides */}
                  <div className="min-w-[680px] w-full my-auto">
                    {/* แถวที่ 1 - 7 (ตารางธาตุหลัก) */}
                    <div className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-[2px] sm:gap-[3px]">
                      {MAIN_TABLE_ELEMENTS.map((el) => renderElementCell(el, false))}

                      {/* ช่องสัญลักษณ์ * สำหรับ Lanthanides (แถว 6 คอลัมน์ 3) */}
                      <div
                        style={{ gridColumnStart: 3, gridRowStart: 6 }}
                        className="aspect-square w-full bg-[#15161a] flex items-center justify-center text-white/90 text-xs sm:text-sm font-medium"
                      >
                        *
                      </div>

                      {/* ช่องสัญลักษณ์ ** สำหรับ Actinides (แถว 7 คอลัมน์ 3) */}
                      <div
                        style={{ gridColumnStart: 3, gridRowStart: 7 }}
                        className="aspect-square w-full bg-[#15161a] flex items-center justify-center text-white/90 text-xs sm:text-sm font-medium"
                      >
                        **
                      </div>
                    </div>

                    {/* แถว Lanthanides (*) และ Actinides (**) ด้านล่าง */}
                    <div className="mt-3 sm:mt-4 grid grid-cols-[repeat(18,minmax(0,1fr))] gap-[2px] sm:gap-[3px] items-center">
                      {/* ป้าย * Lanthanides (คอลัมน์ 1-2) */}
                      <div className="col-span-2 pr-1 text-[9px] sm:text-[10px] lg:text-[11px] leading-tight text-white/90">
                        <p>*</p>
                        <p>Lanthanides</p>
                      </div>
                      {LANTHANIDE_ELEMENTS.map((el) => renderElementCell(el, true))}
                      <div aria-hidden="true" />

                      {/* ป้าย ** Actinides (คอลัมน์ 1-2) */}
                      <div className="col-span-2 pr-1 text-[9px] sm:text-[10px] lg:text-[11px] leading-tight text-white/90">
                        <p>**</p>
                        <p>Actinides</p>
                      </div>
                      {ACTINIDE_ELEMENTS.map((el) => renderElementCell(el, true))}
                      <div aria-hidden="true" />
                    </div>
                  </div>

                  {/* ปุ่ม Confirm Select ด้านล่างขวาของกล่องตารางธาตุ */}
                  <div className="mt-4 flex justify-end shrink-0">
                    <button
                      type="button"
                      disabled={!pendingElement}
                      onClick={handleConfirmSelectElement}
                      className={`rounded-lg px-4 py-1.5 text-xs sm:text-sm transition-colors ${
                        pendingElement
                          ? 'bg-[#6ee7b7] hover:bg-[#86efac] text-[#0b291a] font-medium cursor-pointer'
                          : 'bg-[#363636] text-neutral-300 font-normal cursor-not-allowed'
                      }`}
                    >
                      Confirm Select
                    </button>
                  </div>
                </div>

                {/* ข้อความ Select an element... ย้ายมาแสดงด้านล่างเมื่อตารางธาตุกางออก */}
                <p className="mt-2.5 text-xs sm:text-sm font-normal text-neutral-500 tracking-wide shrink-0">
                  Select an element...
                </p>
              </div>
            </div>

            <p className="text-center text-[10px] sm:text-[11px] text-white/80 tracking-wide pt-3 shrink-0">
              © Spin Seebeck Thammasat. All Rights Reserved.
            </p>
          </section>
        </>
      ) : (
        /* พื้นที่ว่างสำหรับโหมด Compound (เว้นโล่งไว้เพื่อออกแบบส่วนนี้ในอนาคต) */
        <section className="flex-1 min-h-0 w-full bg-black" />
      )}

      {/* ป๊อปอัพยืนยันการเคลียร์หน้าแดชบอร์ด */}
      <ClearConfirmModal
        isOpen={isClearModalOpen}
        onCancel={() => setIsClearModalOpen(false)}
        onConfirm={handleConfirmClear}
      />
    </main>
  );
}