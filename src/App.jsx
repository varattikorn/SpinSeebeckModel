// src/App.jsx
import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import SimulatorPage from './pages/SimulatorPage';
import NewSimulatorPage from './pages/NewSimulatorPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function LockZoom() {
  useEffect(() => {
    const preventPinch = (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    };
    const preventGesture = (e) => e.preventDefault();
    const preventWheelZoom = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    document.addEventListener('touchmove', preventPinch, { passive: false });
    document.addEventListener('gesturestart', preventGesture, { passive: false });
    document.addEventListener('gesturechange', preventGesture, { passive: false });
    document.addEventListener('wheel', preventWheelZoom, { passive: false });

    return () => {
      document.removeEventListener('touchmove', preventPinch);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('wheel', preventWheelZoom);
    };
  }, []);

  return null;
}

// แยกตัวจัดการ Layout เพื่อสั่งซ่อน Footer เฉพาะหน้าที่ต้องการให้มีแค่แนบบา
// แทนที่เฉพาะฟังก์ชัน AppLayout เดิมใน src/App.jsx
function AppLayout() {
  const location = useLocation();

  // รายชื่อหน้าที่เป็นโหมดโปรแกรมแดชบอร์ด (ซ่อน Footer + ล็อกเต็มจอจริงตั้งแต่แท็บเล็ตขึ้นไป)
  const dashboardPaths = ['/simulator-new'];
  const isDashboard = dashboardPaths.includes(location.pathname);

  return (
    <div
      className={`flex flex-col bg-black font-sans ${
        isDashboard
          ? 'min-h-[100dvh] md:h-[100dvh] md:overflow-hidden'
          : 'min-h-screen'
      }`}
    >
      <Navbar />

      <div className={`flex-1 flex flex-col ${isDashboard ? 'min-h-0' : ''}`}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/simulator" element={<SimulatorPage />} />
          <Route path="/simulator-new" element={<NewSimulatorPage />} />
        </Routes>
      </div>

      {!isDashboard && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <LockZoom />
      <AppLayout />
    </BrowserRouter>
  );
}