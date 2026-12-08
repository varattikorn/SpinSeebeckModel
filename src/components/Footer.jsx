// src/components/Footer.jsx
import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="relative w-full min-h-[220px] sm:min-h-[280px] lg:min-h-[360px] 2xl:min-h-[460px] flex flex-col justify-end bg-black text-white overflow-hidden">
      {/* รูปพื้นหลังไล่สี (1933x511 px) อยู่เลเยอร์หลังสุด */}
      <img
        src="/images/footer-bg.png" // เปลี่ยนชื่อไฟล์/นามสกุล (.jpg / .webp) ให้ตรงกับไฟล์ของคุณ
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-0 w-full h-full object-cover object-bottom"
      />

      {/* เนื้อหาโลโก้และข้อความ อยู่เลเยอร์ด้านบนรูปพื้นหลัง */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 pt-20 pb-12 sm:pt-28 sm:pb-16">
        <div className="flex flex-col gap-4">
          {/* โลโก้ + ชื่อโครงงาน */}
          <Link to="/" className="flex items-center gap-3.5 w-fit group">
            <svg
              viewBox="0 0 28 24"
              className="w-8 h-7 sm:w-9 sm:h-8 fill-white shrink-0 group-hover:fill-blue-200 transition-colors"
            >
              <path d="M12.2 1.8a2 2 0 0 1 3.6 0l10.3 18.8A2 2 0 0 1 24.3 23.5H3.7a2 2 0 0 1-1.8-2.9L12.2 1.8Z" />
            </svg>
            <div className="text-[11px] sm:text-xs font-semibold leading-tight text-white/95 tracking-wide">
              <p>The Prediction Model</p>
              <p>of Spin Seebeck Coefficient</p>
              <p>on Periodic Table</p>
            </div>
          </Link>

          {/* ข้อความลิขสิทธิ์ */}
          <p className="text-[10px] sm:text-xs text-white/75 tracking-wide">
            © Spin Seebeck Thammasat. All Rights Reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}