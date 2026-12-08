// src/components/SimulatorButton.jsx
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

// คอมโพเนนต์ย่อยสำหรับจัดการแสงไล่ตามเมาส์ (Inner Glow) และแสงสว่างตรงจุดคลิก
function InteractiveGlowButton({ to, className = '', ariaLabel, children }) {
  const [cursor, setCursor] = useState({ x: 0, y: 0, active: false });
  const [flashes, setFlashes] = useState([]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCursor({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setCursor((prev) => ({ ...prev, active: false }));
  };

  const handlePointerDown = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now() + Math.random();
    setFlashes((prev) => [...prev, { id, x, y }]);
  };

  const removeFlash = (id) => {
    setFlashes((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <Link
      to={to}
      aria-label={ariaLabel}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onPointerDown={handlePointerDown}
      className={`group relative overflow-hidden select-none ${className}`}
    >
        {/* ชั้นที่ 1: แสงไล่ตามเมาส์ภายในขอบเขตปุ่ม */}
      <span
        aria-hidden="true"
        className="ios-inherit pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: cursor.active ? 1 : 0,
          background: `radial-gradient(110px circle at ${cursor.x}px ${cursor.y}px, rgba(255, 255, 255, 0.42) 0%, rgba(147, 197, 253, 0.28) 38%, rgba(82, 95, 141, 0) 72%)`,
        }}
      />

      {/* ชั้นที่ 2: ขอบแสงเรืองด้านในตอนเอาเมาส์ชี้ (เปลี่ยนจาก rounded-[inherit] เป็น ios-inherit) */}
      <span
        aria-hidden="true"
        className="ios-inherit pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: cursor.active ? 1 : 0,
          boxShadow: 'inset 0 0 12px rgba(191, 219, 254, 0.45)',
        }}
      />

      {/* ชั้นที่ 3: แสงสว่างวาบตรงตำแหน่งที่คลิก */}
      {flashes.map((flash) => (
        <span
          key={flash.id}
          aria-hidden="true"
          onAnimationEnd={() => removeFlash(flash.id)}
          className="pointer-events-none absolute w-24 h-24 rounded-full animate-btn-click-flash"
          style={{
            left: `${flash.x}px`,
            top: `${flash.y}px`,
            background:
              'radial-gradient(circle, rgba(255, 255, 255, 0.95) 0%, rgba(186, 230, 253, 0.55) 42%, rgba(98, 113, 168, 0) 75%)',
          }}
        />
      ))}

      {/* ชั้นที่ 4: ข้อความหรือไอคอน */}
      <span className="relative z-10 flex items-center justify-center">
        {children}
      </span>
    </Link>
  );
}

// ไอคอนชี้ขึ้นแนวเฉียงคล้ายจรวดสำหรับตอนแปลงเป็นปุ่มวงกลม
function RocketArrowIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4.5 11.2L19.5 4.5L12.8 19.5L10.7 13.3L4.5 11.2Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function SimulatorButton({ className = 'mb-8' }) {
  const anchorRef = useRef(null);
  const [isFloating, setIsFloating] = useState(false);

  useEffect(() => {
    const target = anchorRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const scrolledPastTop = !entry.isIntersecting && entry.boundingClientRect.top < 64;
        setIsFloating(scrolledPastTop);
      },
      {
        threshold: 0,
        rootMargin: '-56px 0px 0px 0px',
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  // ปุ่มลอยทรงกลม (ถูกส่งไปวางที่ document.body เพื่อให้ z-[9999] อยู่เหนือทุกเลเยอร์)
  const floatingButton = (
    <div
      className={`fixed bottom-5 right-5 sm:bottom-8 sm:right-8 z-[9999] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isFloating
          ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
          : 'opacity-0 translate-y-10 scale-50 pointer-events-none'
      }`}
    >
      <InteractiveGlowButton
        to="/simulator"
        ariaLabel="Open Simulator"
        className={`flex items-center justify-center bg-[#525f8d] hover:bg-[#6271a8] active:scale-95 text-white shadow-[0_12px_32px_rgba(37,99,235,0.45)] border border-white/20 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isFloating
            ? 'w-16 h-16 sm:w-20 sm:h-20 rounded-full'
            : 'w-36 h-12 rounded-[14px]'
        }`}
      >
        <span
          className={`whitespace-nowrap text-xs sm:text-sm font-medium transition-all duration-300 ${
            isFloating ? 'w-0 opacity-0 scale-50 overflow-hidden' : 'opacity-100 scale-100'
          }`}
        >
          {/*Open Simulator*/}
        </span>

        <RocketArrowIcon
          className={`transition-all duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
            isFloating
              ? 'w-8 h-8 sm:w-10 sm:h-10 opacity-100 scale-100 rotate-0'
              : 'w-0 h-0 opacity-0 scale-0 -rotate-45'
          }`}
        />
      </InteractiveGlowButton>
    </div>
  );

  return (
    <>
      {/* 1. ปุ่มตำแหน่งปกติในหน้า Hero */}
      <div ref={anchorRef} className={`inline-block ${className}`}>
        <div
          className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isFloating
              ? 'opacity-0 scale-90 -translate-y-2 pointer-events-none'
              : 'opacity-100 scale-100 translate-y-0'
          }`}
        >
          <InteractiveGlowButton
            to="/simulator-new"
            ariaLabel="Open Simulator"
            className="ios-btn inline-flex items-center justify-center px-6 py-2.5 sm:px-7 sm:py-3 bg-[#525f8d] hover:bg-[#6271a8] active:scale-[0.97] text-white text-sm sm:text-base font-medium transition-all duration-300 shadow-lg shadow-blue-950/50 border border-white/15"
          >
            Open Simulator
          </InteractiveGlowButton>
        </div>
      </div>

      {/* 2. ส่งปุ่มลอยออกไปแสดงผลที่เลเยอร์บนสุดของหน้าเว็บ */}
      {typeof document !== 'undefined' && createPortal(floatingButton, document.body)}
    </>
  );
}