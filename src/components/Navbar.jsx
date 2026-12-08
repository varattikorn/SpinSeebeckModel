// src/components/Navbar.jsx
import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

// =====================================================================
// รายการเมนูหลักและส่วนขยาย (แก้ไขข้อความ ลิงก์ หรือเพิ่มหัวข้อในอนาคตได้ที่นี่)
// * หัวข้อใดที่มีรายการใน subItems จะแสดงจุด (•) และเปิดแถบส่วนขยายได้อัตโนมัติ
// =====================================================================
const navLinks = [
  {
    id: 'about',
    label: 'About',
    path: '#',
    subItems: [
      { label: 'Thammasat University', path: 'https://tu.ac.th/'},
      { label: 'Faculty of Science and Technology', path: 'https://sci.tu.ac.th/en/' },
      { label: 'Physics Department', path: 'https://phys.sci.tu.ac.th/' },
     
      // เพิ่มข้อความต่อท้ายที่นี่ พื้นหลังส่วนขยายจะขยายตามอัตโนมัติ
    ],
  },
  {
    id: 'research',
    label: 'Research',
    path: '#',
    // หากอนาคตต้องการให้ Research มีส่วนขยายด้วย ให้เพิ่มรายการใน [] ด้านล่างนี้ได้เลย
    subItems: [
      { label: 'Spin Seebeck', path: '#' },
    ],
  },
];

export default function Navbar() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);
  const [mobileExpandedId, setMobileExpandedId] = useState(null);

  const navRef = useRef(null);
  const closeTimerRef = useRef(null);

  // ปิดส่วนขยายเมื่อเปลี่ยนหน้าเว็บ
  useEffect(() => {
    setHoveredId(null);
    setPinnedId(null);
    setMenuOpen(false);
  }, [location.pathname]);

  // ปิดส่วนขยายเมื่อคลิกพื้นที่ด้านนอกหรือกด Esc
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setPinnedId(null);
        setHoveredId(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPinnedId(null);
        setHoveredId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleMouseEnter = (id, hasSub) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (hasSub) {
      setHoveredId(id);
    } else {
      setHoveredId(null);
    }
  };

  const handleMouseLeave = () => {
    closeTimerRef.current = setTimeout(() => {
      setHoveredId(null);
    }, 150);
  };

  const handleTopLinkClick = (e, item) => {
    const hasSub = item.subItems && item.subItems.length > 0;
    if (hasSub) {
      e.preventDefault();
      if (pinnedId === item.id) {
        setPinnedId(null);
        setHoveredId(null);
      } else {
        setPinnedId(item.id);
      }
      return;
    }

    if (item.path === '#') {
      e.preventDefault(); // เว้นการเชื่อมต่อไว้ชั่วคราวจนกว่าจะมีเพจรองรับ
    }
    setPinnedId(null);
    setHoveredId(null);
    setMenuOpen(false);
  };

  const handleSubLinkClick = (e, path) => {
    if (path === '#') {
      e.preventDefault();
    }
    setPinnedId(null);
    setHoveredId(null);
    setMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-black backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 h-12 sm:h-14 flex items-center justify-between">
        {/* ฝั่งซ้าย: โลโก้ + เมนูหลัก */}
        <div className="flex items-center gap-6 sm:gap-8 h-full">
          {/* โลโก้สามเหลี่ยม กดแล้วกลับหน้าแรก */}
          <Link
            to="/"
            className="flex items-center group focus:outline-none shrink-0"
            aria-label="Home"
          >
            <svg
              viewBox="0 0 28 24"
              className="w-6 h-5 sm:w-7 sm:h-6 fill-white group-hover:fill-blue-300 transition-colors"
            >
              <path d="M12.2 1.8a2 2 0 0 1 3.6 0l10.3 18.8A2 2 0 0 1 24.3 23.5H3.7a2 2 0 0 1-1.8-2.9L12.2 1.8Z" />
            </svg>
          </Link>

          {/* เมนูบนหน้าจอ Tablet / Desktop / TV (ขนาดข้อความเท่าเดิม) */}
          <nav
            ref={navRef}
            onMouseLeave={handleMouseLeave}
            className="hidden sm:flex items-center gap-2 h-full text-xs sm:text-sm font-medium text-neutral-300"
          >
            {navLinks.map((item) => {
              const hasSub = item.subItems && item.subItems.length > 0;
              const isOpen =
                hasSub && (pinnedId === item.id || (!pinnedId && hoveredId === item.id));

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => handleMouseEnter(item.id, hasSub)}
                  className="relative h-full flex items-center"
                >
                  {/* หัวข้อหลักบนแถบแนบบา */}
                  <Link
                    to={item.path}
                    onClick={(e) => handleTopLinkClick(e, item)}
                    aria-expanded={hasSub ? isOpen : undefined}
                    className={`relative z-20 h-full px-3.5 sm:px-4 flex items-center gap-1.5 transition-colors duration-200 select-none ${
                      isOpen
                        ? 'bg-[#dcdcdc] text-black after:content-[""] after:absolute after:left-0 after:right-0 after:-bottom-[1px] after:h-[2px] after:bg-[#dcdcdc]'
                        : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {hasSub && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full inline-block transition-colors duration-200 ${
                          isOpen ? 'bg-black' : 'bg-white/80'
                        }`}
                      />
                    )}
                  </Link>

                  {/* กล่องส่วนขยาย: ใช้ overflow-hidden เพื่อเลื่อนลงมาจากใต้แถบแนบบาหลักสีดำ */}
                  {hasSub && (
                    <div
                      className={`absolute left-0 top-full z-10 overflow-hidden ${
                        isOpen ? 'pointer-events-auto' : 'pointer-events-none'
                      }`}
                    >
                      <div
                        className={`bg-[#dcdcdc] text-black w-max max-w-[calc(100vw-3rem)] px-5 sm:px-7 py-3.5 sm:py-4 shadow-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isOpen
                            ? 'translate-y-0 opacity-100'
                            : '-translate-y-full opacity-0'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-x-7 sm:gap-x-10 gap-y-2.5">
                          {item.subItems.map((sub, idx) => {
                            const isCurrent =
                              sub.path !== '#' && location.pathname === sub.path;

                            return (
                              <Link
                                key={`${item.id}-${idx}`}
                                to={sub.path}
                                onClick={(e) => handleSubLinkClick(e, sub.path)}
                                className="group/sub relative inline-flex flex-col items-start text-xs sm:text-sm font-medium text-black whitespace-nowrap py-0.5"
                              >
                                <span>{sub.label}</span>
                                {/* แถบสีดำใต้ข้อความเมื่อนำเมาส์ไปชี้ (Hover) หรือกด */}
                                <span
                                  className={`mt-0.5 h-[2px] w-full bg-black origin-left transition-transform duration-200 ease-out ${
                                    isCurrent
                                      ? 'scale-x-100'
                                      : 'scale-x-0 group-hover/sub:scale-x-100 group-active/sub:scale-x-100'
                                  }`}
                                />
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* ปุ่มเมนูสำหรับจอมือถือขนาดเล็ก */}
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className="sm:hidden p-2 text-neutral-300 hover:text-white focus:outline-none"
          aria-label="Toggle navigation menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {menuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {/* แถบเมนูดรอปดาวน์สำหรับมือถือ */}
      {menuOpen && (
        <div className="sm:hidden bg-[#222225] border-t border-white/10 px-6 py-4 flex flex-col gap-3 text-sm text-neutral-200">
          {navLinks.map((item) => {
            const hasSub = item.subItems && item.subItems.length > 0;
            const isMobileOpen = mobileExpandedId === item.id;

            return (
              <div key={item.id} className="flex flex-col">
                <Link
                  to={item.path}
                  onClick={(e) => {
                    if (hasSub) {
                      e.preventDefault();
                      setMobileExpandedId(isMobileOpen ? null : item.id);
                    } else {
                      if (item.path === '#') e.preventDefault();
                      setMenuOpen(false);
                    }
                  }}
                  className="py-1 flex items-center gap-2 hover:text-white"
                >
                  <span>{item.label}</span>
                  {hasSub && <span className="w-1.5 h-1.5 rounded-full bg-white/80" />}
                </Link>

                {/* ส่วนขยายในหน้าจอมือถือ */}
                {hasSub && isMobileOpen && (
                  <div className="mt-1.5 bg-[#dcdcdc] px-4 py-3 flex flex-wrap gap-x-6 gap-y-2">
                    {item.subItems.map((sub, idx) => (
                      <Link
                        key={`m-${item.id}-${idx}`}
                        to={sub.path}
                        onClick={(e) => handleSubLinkClick(e, sub.path)}
                        className="group/sub inline-flex flex-col items-start text-xs font-medium text-black"
                      >
                        <span>{sub.label}</span>
                        <span className="mt-0.5 h-[2px] w-full bg-black scale-x-0 group-hover/sub:scale-x-100 group-active/sub:scale-x-100 origin-left transition-transform duration-200" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <Link
            to="/simulator"
            onClick={() => setMenuOpen(false)}
            className="mt-1 inline-block w-fit px-4 py-1.5 rounded-md bg-[#4c5a8a] text-white text-xs font-semibold"
          >
            Open Simulator
          </Link>
        </div>
      )}
    </header>
  );
}