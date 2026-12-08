// src/pages/HomePage.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import SimulatorButton from '../components/SimulatorButton';

// =====================================================================
// ข้อมูลการ์ดทั้ง 4 อันในส่วน Impact Results
// เมื่อมีรูปภาพแล้ว ให้นำรูปไปใส่ในโฟลเดอร์ public/images/
// แล้วเปลี่ยนค่า image จาก '' เป็น '/images/ชื่อไฟล์รูป.jpg'
// =====================================================================
const IMPACT_CARDS = [
  {
    id: 1,
    title: 'Save Energy',
    description:
      'การประยุกต์ใช้ความรู้ด้าน Spin Seebeck ในการรักษาและเปลี่ยนพลังงานความร้อนที่สูญเสียในวัสดุให้กลับมาเป็นพลังงานไฟฟ้า',
    image: '/images/Cf1.png', // ตัวอย่าง: '/images/impact-1.jpg'
    bgGradient: 'from-[#10264a] via-[#1c4b7a] to-[#0c1d3a]',
  },
  {
    id: 2,
    title: 'Opportunity',
    description:
      'เปิดโอกาสในการพัฒนาอุปกรณ์อิเล็กทรอนิกส์และเซนเซอร์ยุคใหม่จากปรากฏการณ์ Spin Seebeck บนวัสดุฟิล์มบาง',
    image: '/images/Cf2.png', // ตัวอย่าง: '/images/impact-2.jpg'
    bgGradient: 'from-[#1a1c54] via-[#2b308a] to-[#120f2e]',
  },
  {
    id: 3,
    title: 'Material Screening',
    description:
      'ช่วยคัดกรองและทำนายแนวโน้มธาตุที่มีศักยภาพสูงบนตารางธาตุได้อย่างรวดเร็ว ลดต้นทุนและเวลาในการทดลองจริง',
    image: '/images/Cf3.png', // ตัวอย่าง: '/images/impact-3.jpg'
    bgGradient: 'from-[#0f293d] via-[#1b4d6e] to-[#0a1826]',
  },
  {
    id: 4,
    title: 'Thermal Spintronics',
    description:
      'ต่อยอดองค์ความรู้ด้านสปินแคลอริโทรนิกส์เพื่อเชื่อมโยงความร้อน สปิน และกระแสไฟฟ้าในระดับนาโนเมตร',
    image: '/images/Cf4.png', // ตัวอย่าง: '/images/impact-4.jpg'
    bgGradient: 'from-[#1e1e2e] via-[#343a5e] to-[#0f101a]',
  },
];

export default function HomePage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef(null);

  const totalCards = IMPACT_CARDS.length;

  // เลื่อนสไลด์อัตโนมัติทุก 4.5 วินาที (หยุดชั่วคราวเมื่อเอาเมาส์ชี้)
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalCards);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused, totalCards]);

  // รองรับการปัดซ้าย-ขวาบนมือถือและแท็บเล็ต
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    setIsPaused(true);
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const deltaX = touchStartX.current - e.changedTouches[0].clientX;
    if (deltaX > 40) {
      setActiveIndex((prev) => (prev + 1) % totalCards);
    } else if (deltaX < -40) {
      setActiveIndex((prev) => (prev - 1 + totalCards) % totalCards);
    }
    touchStartX.current = null;
    setIsPaused(false);
  };

  // คำนวณตำแหน่งและการขยายขนาดของการ์ดแต่ละใบ (ตรงกลางใหญ่ขึ้น ด้านข้างเล็กลงและจางลง)
  const getCardPositionClass = (index) => {
    const diff = (index - activeIndex + totalCards) % totalCards;

    if (diff === 0) {
      // การ์ดตรงกลาง (Active) — ใหญ่ขึ้นและชัดสุด
      return 'translate-x-0 scale-100 opacity-100 z-20 shadow-[0_20px_60px_rgba(37,99,235,0.28)]';
    }
    if (diff === 1) {
      // การ์ดถัดไปทางขวา
      return 'translate-x-[104%] sm:translate-x-[106%] scale-[0.88] opacity-55 hover:opacity-80 z-10 cursor-pointer';
    }
    if (diff === totalCards - 1) {
      // การ์ดก่อนหน้าทางซ้าย
      return '-translate-x-[104%] sm:-translate-x-[106%] scale-[0.88] opacity-55 hover:opacity-80 z-10 cursor-pointer';
    }
    // การ์ดที่ซ่อนรอคิวอยู่ด้านหลัง
    return 'translate-x-0 scale-75 opacity-0 pointer-events-none z-0';
  };

  return (
    <main className="w-full bg-black text-white overflow-x-hidden">
      {/* =========================================================
          SECTION 1: HERO (Hi. + Open Simulator + รูปคนด้านขวา)
         ========================================================= */}
      <section className="relative max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 pt-12 pb-20 sm:pt-20 sm:pb-28 lg:pt-24 lg:pb-36">
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-12 lg:gap-8">
          {/* ฝั่งซ้าย: ข้อความและปุ่ม Open Simulator */}
          <div className="md:col-span-6 lg:col-span-5 z-10 flex flex-col items-start">
            <h1 className="text-5xl sm:text-6xl lg:text-9xl 2xl:text-8xl font-bold tracking-tight text-white mb-4">
              Hi.
            </h1>

            <h2 className="text-xl sm:text-2xl lg:text-3xl 2xl:text-4xl font-semibold leading-snug text-white/95 mb-7">
              The Prediction Model
              <br />
              of Spin Seebeck Coefficient
              <br />
              on Periodic Table
            </h2>

            {/* ปุ่มเชื่อมไปยังหน้า Simulator ที่เชื่อมต่อกับ Python Backend */}
            {/* ปุ่มเชื่อมไปยังหน้า Simulator พร้อมแสงตามเมาส์และแปลงเป็นปุ่มกลมเมื่อเลื่อนลง */}
            <SimulatorButton />

            <p className="text-xs sm:text-sm text-neutral-300 tracking-wide">
              Physics Thammasat
            </p>
          </div>

          {/* ฝั่งขวา: พื้นที่เว้นไว้สำหรับวาง "รูปภาพคน" */}
          <div className="md:col-span-6 lg:col-span-7 relative flex items-center justify-center">
            {/* แสงเรืองสีน้ำเงินด้านหลังรูป */}
            <div
              className="pointer-events-none absolute w-[280px] h-[280px] sm:w-[380px] sm:h-[380px] lg:w-[480px] lg:h-[480px] rounded-full blur-3xl opacity-75"
              style={{
                background:
                  'radial-gradient(circle, rgba(59, 91, 255, 0.55) 0%, rgba(20, 30, 120, 0.25) 55%, rgba(0,0,0,0) 75%)',
              }}
            />

            {/* ----------------------------------------------------------
                [จุดใส่รูปภาพที่ 1: รูปภาพคน]
                วิธีใส่รูป: นำรูปไปวางที่ public/images/hero-person.png
                แล้วลบกล่อง div ด้านล่างออก และเปิดคอมเมนต์แท็ก <img> แทน
               ---------------------------------------------------------- */}
            
            <img
              src="/images/hero-person.png"
              alt="Spin Seebeck Hero Illustration"
              className="relative z-10 w-full max-w-[460px] sm:max-w-[600px] lg:max-w-[780px] 2xl:max-w-[920px] h-auto object-contain scale-110 lg:scale-140"
            />
          </div>
        </div>
      </section>

      {/* =========================================================
          SECTION 2: PREDICTION MODEL STRUCTURE (รูปภูเขาน้ำแข็ง + Learn more)
         ========================================================= */}
      <section className="relative max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 py-16 sm:py-24 lg:py-32">
        {/* แสงเรืองสีน้ำเงินด้านล่างภูเขาน้ำแข็ง */}
 

        {/* หัวข้อด้านซ้ายบน */}
        <div className="relative z-10 max-w-4xl mx-auto mb-8 sm:mb-10">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl 2xl:text-5xl font-bold leading-tight text-white">
            Prediction Model
            <br />
            Structure
          </h2>
        </div>

        {/* ตรงกลาง: พื้นที่เว้นไว้สำหรับวาง "รูปภูเขาน้ำแข็ง" */}
        <div className="relative z-10 flex flex-col items-center">
          {/* ----------------------------------------------------------
              [จุดใส่รูปภาพที่ 2: รูปภูเขาน้ำแข็ง]
              วิธีใส่รูป: นำรูปไปวางที่ public/images/iceberg.png
              แล้วลบกล่อง div ด้านล่างออก และเปิดคอมเมนต์แท็ก <img> แทน
             ---------------------------------------------------------- */}
          
          <img
            src="/images/iceberg.png"
            alt="Prediction Model Structure Iceberg"
            className="w-full max-w-[460px] sm:max-w-[600px] lg:max-w-[780px] 2xl:max-w-[920px] h-auto object-contain scale-110 lg:scale-125"
          />

          {/* ปุ่ม Learn more (เว้นการเชื่อมต่อไว้สำหรับอนาคต) */}
          <div className="mt-10 sm:mt-12">
            <a
              href="#learn-more"
              onClick={(e) => e.preventDefault()}
              className="ios-btn inline-flex items-center justify-center px-7 py-2.5 sm:px-8 sm:py-3 bg-[#525f8d] hover:bg-[#6271a8] active:scale-[0.98] text-white text-sm sm:text-base font-medium transition-all shadow-lg shadow-blue-950/50"
            >
              Learn more
            </a>
          </div>
        </div>
      </section>

      {/* =========================================================
          SECTION 3: IMPACT RESULTS (แถบสไลด์ 4 การ์ด + แถบสถานะด้านล่าง)
         ========================================================= */}
      <section className="relative w-full py-16 sm:py-24 lg:py-28">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl 2xl:text-5xl font-bold text-center text-white mb-10 sm:mb-14">
            Impact Results
          </h2>
        </div>

        {/* เวทีสไลด์การ์ด (รองรับทั้งคลิกและปัดหน้าจอ) */}
        <div
          className="relative w-full h-[250px] sm:h-[290px] md:h-[320px] lg:h-[340px] 2xl:h-[380px] flex items-center justify-center overflow-hidden"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {IMPACT_CARDS.map((card, index) => {
            const isCenter = index === activeIndex;
            return (
              <div
                key={card.id}
                onClick={() => !isCenter && setActiveIndex(index)}
                className={`ios-card absolute w-[84%] sm:w-[74%] md:w-[66%] lg:w-[56%] xl:w-[50%] max-w-[780px] h-[230px] sm:h-[270px] md:h-[295px] lg:h-[315px] 2xl:h-[350px] overflow-hidden transition-all duration-700 ease-out border border-white/15 ${getCardPositionClass(
                  index
                )}`}
              >
                {/* ชั้นที่ 1: รูปภาพพื้นหลังเต็มการ์ด (ฝั่งขวาจะคมชัดเต็มตา) */}
                {card.image ? (
                  <img
                    src={card.image}
                    alt={card.title}
                    className="absolute inset-0 w-full h-full object-cover object-center"
                  />
                ) : (
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${card.bgGradient}`}
                  />
                )}

                {/* ชั้นที่ 2: แถบเบลอฝั่งซ้าย + ข้อความ (ล็อกสัดส่วนความกว้างเท่ากันทุกการ์ด) */}
                <div
                  className="relative z-10 h-full w-[56%] sm:w-[46%] md:w-[43%] bg-black/15 backdrop-blur-[20px] px-4 py-5 sm:px-7 sm:py-7 lg:px-9 lg:py-9 flex flex-col justify-start"
                  style={{ WebkitBackdropFilter: 'blur(20px)' }}
                >
                  <h3 className="text-lg sm:text-2xl lg:text-[28px] 2xl:text-3xl font-bold leading-tight text-white mb-2 sm:mb-3.5 drop-shadow-sm">
                    {card.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs md:text-sm lg:text-[15px] text-white/95 font-medium leading-relaxed line-clamp-5 drop-shadow-sm">
                    {card.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* แถบจุดสถานะด้านล่าง (แสดง 4 อันตามจำนวนการ์ด) */}
        <div className="mt-7 sm:mt-9 flex items-center justify-center gap-2">
          {IMPACT_CARDS.map((card, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`ไปยังการ์ดที่ ${index + 1}: ${card.title}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-7 bg-white'
                    : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            );
          })}
        </div>
      </section>
    </main>
  );
}