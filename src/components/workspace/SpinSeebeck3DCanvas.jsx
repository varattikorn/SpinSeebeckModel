// src/components/workspace/SpinSeebeck3DCanvas.jsx
import React, { useRef, useEffect } from 'react';

// ค่าเริ่มต้นและขอบเขตการซูม/หมุนมุมมอง 3D ที่เหมาะสม
export const DEFAULT_3D_VIEW = {
  zoom: 1.0,
  yaw: -0.58,
  pitch: 0.42,
};

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 1.85;
const MIN_PITCH = 0.18;
const MAX_PITCH = 1.15;

// คำนวณจุดใน 3D หลังหมุนมุมมอง (แกน Y ชี้ขึ้น, กล้องอยู่ด้าน +Z)
function rotatePoint(x, y, z, cosY, sinY, cosP, sinP) {
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;
  return { x: x1, y: y2, z: z2 };
}

function projectPoint(x, y, z, cam) {
  const r = rotatePoint(x, y, z, cam.cosY, cam.sinY, cam.cosP, cam.sinP);
  const denom = Math.max(0.5, cam.dist - r.z);
  const scale = cam.fov / denom;
  return {
    sx: cam.cx + r.x * scale,
    sy: cam.cy - r.y * scale,
    z: r.z,
    scale,
  };
}

// ตรวจจับว่าจุดเมาส์อยู่ในรูปหลายเหลี่ยมหรือไม่ (สำหรับ Hover ชิ้นส่วน 3D)
function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].sx;
    const yi = pts[i].sy;
    const xj = pts[j].sx;
    const yj = pts[j].sy;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// ระยะจากเมาส์ถึงเส้นตรง (สำหรับ Hover ลูกศรและเส้นกระแส 3D)
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// ปรับความสว่างสี RGB ตามมุมตกกระทบของแสง 3D
function shadeRgb(rgb, factor, alpha = 1) {
  const r = Math.round(clamp(rgb[0] * factor, 0, 255));
  const g = Math.round(clamp(rgb[1] * factor, 0, 255));
  const b = Math.round(clamp(rgb[2] * factor, 0, 255));
  return alpha < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
}

// วาดกล่อง 3D พร้อมแสงเงาและเก็บพื้นที่สำหรับตรวจจับ Hover
function drawBox3D(ctx, cam, box, hitList) {
  const {
    x0,
    x1,
    y0,
    y1,
    z0,
    z1,
    color,
    alpha = 1,
    strokeColor = 'rgba(255,255,255,0.16)',
    hovered = false,
    partId,
    glowColor = null,
  } = box;

  const corners = [
    { x: x0, y: y0, z: z0 }, // 0
    { x: x1, y: y0, z: z0 }, // 1
    { x: x1, y: y1, z: z0 }, // 2
    { x: x0, y: y1, z: z0 }, // 3
    { x: x0, y: y0, z: z1 }, // 4
    { x: x1, y: y0, z: z1 }, // 5
    { x: x1, y: y1, z: z1 }, // 6
    { x: x0, y: y1, z: z1 }, // 7
  ];

  const projected = corners.map((c) => projectPoint(c.x, c.y, c.z, cam));

  // หน้าทั้ง 6 ของกล่องพร้อมเวกเตอร์แนวฉาก (Normal)
  const faces = [
    { idx: [4, 5, 6, 7], n: [0, 0, 1], c: [(x0 + x1) / 2, (y0 + y1) / 2, z1] }, // Front (+Z)
    { idx: [1, 0, 3, 2], n: [0, 0, -1], c: [(x0 + x1) / 2, (y0 + y1) / 2, z0] }, // Back (-Z)
    { idx: [5, 1, 2, 6], n: [1, 0, 0], c: [x1, (y0 + y1) / 2, (z0 + z1) / 2] }, // Right (+X)
    { idx: [0, 4, 7, 3], n: [-1, 0, 0], c: [x0, (y0 + y1) / 2, (z0 + z1) / 2] }, // Left (-X)
    { idx: [3, 7, 6, 2], n: [0, 1, 0], c: [(x0 + x1) / 2, y1, (z0 + z1) / 2] }, // Top (+Y)
    { idx: [0, 1, 5, 4], n: [0, -1, 0], c: [(x0 + x1) / 2, y0, (z0 + z1) / 2] }, // Bottom (-Y)
  ];

  // ทิศทางแสงหลักในมุมกล้อง
  const lx = -0.38;
  const ly = 0.76;
  const lz = 0.52;

  const visibleFaces = [];

  for (const f of faces) {
    const rn = rotatePoint(f.n[0], f.n[1], f.n[2], cam.cosY, cam.sinY, cam.cosP, cam.sinP);
    const rc = rotatePoint(f.c[0], f.c[1], f.c[2], cam.cosY, cam.sinY, cam.cosP, cam.sinP);

    // ตรวจการหันหน้าเข้าหากล้อง (Backface Culling)
    const viewDot = rn.x * -rc.x + rn.y * -rc.y + rn.z * (cam.dist - rc.z);
    if (viewDot <= 0) continue;

    const lightDot = Math.max(0, rn.x * lx + rn.y * ly + rn.z * lz);
    const shade = 0.52 + lightDot * 0.62 + (hovered ? 0.16 : 0);

    visibleFaces.push({
      pts: f.idx.map((i) => projected[i]),
      depth: rc.z,
      shade,
    });
  }

  visibleFaces.sort((a, b) => a.depth - b.depth);

  ctx.save();
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = hovered ? 18 : 10;
  }

  for (const vf of visibleFaces) {
    ctx.beginPath();
    ctx.moveTo(vf.pts[0].sx, vf.pts[0].sy);
    for (let i = 1; i < vf.pts.length; i++) {
      ctx.lineTo(vf.pts[i].sx, vf.pts[i].sy);
    }
    ctx.closePath();

    ctx.fillStyle = shadeRgb(color, vf.shade, alpha);
    ctx.fill();

    ctx.lineWidth = hovered ? 1.4 : 0.85;
    ctx.strokeStyle = hovered ? 'rgba(255,255,255,0.85)' : strokeColor;
    ctx.stroke();

    if (partId) {
      hitList.push({ type: 'poly', pts: vf.pts, partId });
    }
  }
  ctx.restore();
}

// วาดลูกศร 3D เรืองแสงพร้อมหัวลูกศร
function drawArrow3D(ctx, cam, opts, hitList) {
  const {
    start,
    end,
    color,
    width = 2.4,
    headSize = 8,
    alpha = 1,
    glow = true,
    partId,
    hovered = false,
  } = opts;

  const p0 = projectPoint(start[0], start[1], start[2], cam);
  const p1 = projectPoint(end[0], end[1], end[2], cam);
  const dx = p1.sx - p0.sx;
  const dy = p1.sy - p0.sy;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;

  const angle = Math.atan2(dy, dx);
  const hs = Math.min(headSize * (hovered ? 1.2 : 1), len * 0.55);

  ctx.save();
  ctx.globalAlpha = alpha;
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = hovered ? 14 : 8;
  }

  ctx.strokeStyle = hovered ? '#ffffff' : color;
  ctx.lineWidth = hovered ? width + 1 : width;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy);
  ctx.lineTo(p1.sx - Math.cos(angle) * (hs * 0.6), p1.sy - Math.sin(angle) * (hs * 0.6));
  ctx.stroke();

  ctx.fillStyle = hovered ? '#ffffff' : color;
  ctx.beginPath();
  ctx.moveTo(p1.sx, p1.sy);
  ctx.lineTo(
    p1.sx - hs * Math.cos(angle - Math.PI / 6),
    p1.sy - hs * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    p1.sx - hs * Math.cos(angle + Math.PI / 6),
    p1.sy - hs * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (partId) {
    hitList.push({
      type: 'segment',
      x1: p0.sx,
      y1: p0.sy,
      x2: p1.sx,
      y2: p1.sy,
      radius: 11,
      partId,
    });
  }
}

export default function SpinSeebeck3DCanvas({
  selectedElement,
  values,
  physicsData,
  simulationResult,
  resetSignal,
  onViewModifiedChange,
  onHoverPartChange,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  // เก็บข้อมูลล่าสุดไว้ใน ref เพื่อให้ requestAnimationFrame อ่านได้ลื่น 60fps โดยไม่รีสตาร์ตลูป
  const sceneDataRef = useRef({
    selectedElement,
    values,
    physicsData,
    simulationResult,
  });

  useEffect(() => {
    sceneDataRef.current = {
      selectedElement,
      values,
      physicsData,
      simulationResult,
    };
  }, [selectedElement, values, physicsData, simulationResult]);

  // สถานะกล้อง 3D (ค่าจริงที่กำลังเคลื่อนที่ + ค่าเป้าหมาย)
  const viewRef = useRef({
    zoom: DEFAULT_3D_VIEW.zoom,
    targetZoom: DEFAULT_3D_VIEW.zoom,
    yaw: DEFAULT_3D_VIEW.yaw,
    targetYaw: DEFAULT_3D_VIEW.yaw,
    pitch: DEFAULT_3D_VIEW.pitch,
    targetPitch: DEFAULT_3D_VIEW.pitch,
    filmH: 0.14,
    halfL: 1.0,
  });

  const isModifiedRef = useRef(false);
  const hitListRef = useRef([]);
  const hoveredPartIdRef = useRef(null);
  const isDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const pointersRef = useRef(new Map());
  const pinchDistRef = useRef(null);

  const notifyViewModified = () => {
    const v = viewRef.current;
    const modified =
      Math.abs(v.targetZoom - DEFAULT_3D_VIEW.zoom) > 0.015 ||
      Math.abs(v.targetYaw - DEFAULT_3D_VIEW.yaw) > 0.02 ||
      Math.abs(v.targetPitch - DEFAULT_3D_VIEW.pitch) > 0.02;

    if (modified !== isModifiedRef.current) {
      isModifiedRef.current = modified;
      if (onViewModifiedChange) onViewModifiedChange(modified);
    }
  };

  // รับคำสั่งรีเซ็ตจากปุ่มมุมขวาล่าง
  useEffect(() => {
    if (resetSignal === 0) return;
    const v = viewRef.current;
    v.targetZoom = DEFAULT_3D_VIEW.zoom;
    v.targetYaw = DEFAULT_3D_VIEW.yaw;
    v.targetPitch = DEFAULT_3D_VIEW.pitch;
    notifyViewModified();
  }, [resetSignal]);

  // จัดการการซูมด้วยลูกกลิ้งเมาส์ (จำกัดระยะ MIN_ZOOM - MAX_ZOOM)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();

      const factor = e.deltaY > 0 ? 0.91 : 1.09;
      const v = viewRef.current;
      v.targetZoom = clamp(v.targetZoom * factor, MIN_ZOOM, MAX_ZOOM);
      notifyViewModified();
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, []);

  // ลูปเรนเดอร์ 3D หลัก
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    let width = 400;
    let height = 220;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    let rafId = 0;
    const startTime = performance.now();

    const renderFrame = (now) => {
      const elapsed = (now - startTime) * 0.001;
      const { values: vals, physicsData: pData, simulationResult: sim } =
        sceneDataRef.current;

      const deltaT = Number(vals?.deltaT ?? 1);
      const thickness = Number(vals?.thickness ?? 1);
      const lengthL = Number(vals?.lengthL ?? 1);

      // สถานะความพร้อมของวัสดุและค่าฟิสิกส์จาก Python
      const status = sim?.status || pData?.status || 'ok';
      const isUsable = status === 'ok';
      const thetaSh = pData?.theta_sh ?? 0.014;
      const lambdaS = pData?.lambda_s ?? 1.4;
      const alphaAne = pData?.alpha_ane ?? 0;

      // ใช้ค่าคำนวณจริงจาก Python เมื่อกด Calculate แล้ว หรือประมาณแนวโน้มจากพารามิเตอร์ธาตุ
      const hasCalculated = sim?.status === 'ok' && sim?.cur;
      const vIshe = hasCalculated
        ? sim.cur.ishe
        : isUsable
        ? thetaSh * deltaT * 2.5
        : 0;
      const vAne = hasCalculated
        ? sim.cur.ane
        : isUsable
        ? alphaAne * deltaT
        : 0;

      // สัดส่วนโครงสร้าง 3D อ้างอิงจากค่า Thickness (1-40 nm) และ Length (1-10 mm)
      const targetFilmH = 0.085 + ((clamp(thickness, 1, 40) - 1) / 39) * 0.42;
      const targetHalfL = 0.92 + ((clamp(lengthL, 1, 10) - 1) / 9) * 0.72;
      const halfW = 0.68;
      const yigBottom = -0.56;
      const heatBottom = -0.7;

      const v = viewRef.current;
      v.zoom = lerp(v.zoom, v.targetZoom, 0.14);
      v.yaw = lerp(v.yaw, v.targetYaw, 0.14);
      v.pitch = lerp(v.pitch, v.targetPitch, 0.14);
      v.filmH = lerp(v.filmH, targetFilmH, 0.14);
      v.halfL = lerp(v.halfL, targetHalfL, 0.14);

      const filmH = v.filmH;
      const halfL = v.halfL;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // แสงฟุ้งบรรยากาศเบาๆ ด้านหลังชิ้นงานตามทิศทางความต่างอุณหภูมิ (ΔT)
      const absDT = Math.abs(deltaT);
      const heatStrength = clamp(absDT / 50, 0, 1);
      if (absDT > 0) {
        const bgGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.56,
          10,
          width * 0.5,
          height * 0.56,
          Math.max(width, height) * 0.48
        );
        if (deltaT > 0) {
          bgGrad.addColorStop(0, `rgba(239, 68, 68, ${0.06 + heatStrength * 0.08})`);
          bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          bgGrad.addColorStop(0, `rgba(56, 189, 248, ${0.06 + heatStrength * 0.08})`);
          bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // ตั้งค่ากล้อง Perspective ให้ขนาดเริ่มต้นพอดีกรอบในทุกหน้าจอ
      const minDim = Math.min(width * 0.62, height * 0.96);
      const cam = {
        cx: width * 0.5,
        cy: height * 0.53 + filmH * 14,
        fov: minDim * 2.15 * v.zoom,
        dist: 6.2,
        cosY: Math.cos(v.yaw),
        sinY: Math.sin(v.yaw),
        cosP: Math.cos(v.pitch),
        sinP: Math.sin(v.pitch),
      };

      const hitList = [];
      const hov = hoveredPartIdRef.current;

      // ---------------------------------------------------------------
      // 1. แผ่นฐานควบคุมอุณหภูมิ (Thermal Stage) ใต้ชั้น YIG
      // ---------------------------------------------------------------
      const heatColor =
        deltaT > 0
          ? [210 + heatStrength * 35, 68, 52]
          : deltaT < 0
          ? [48, 138 + heatStrength * 45, 225]
          : [72, 76, 88];
      const heatGlow =
        absDT > 0
          ? deltaT > 0
            ? `rgba(248, 113, 113, ${0.25 + heatStrength * 0.45})`
            : `rgba(56, 189, 248, ${0.25 + heatStrength * 0.45})`
          : null;

      drawBox3D(
        ctx,
        cam,
        {
          x0: -halfL,
          x1: halfL,
          y0: heatBottom,
          y1: yigBottom,
          z0: -halfW,
          z1: halfW,
          color: heatColor,
          strokeColor: 'rgba(255,255,255,0.2)',
          glowColor: heatGlow,
          hovered: hov === 'heatPlate',
          partId: 'heatPlate',
        },
        hitList
      );

      // ---------------------------------------------------------------
      // 2. ชั้นฐานฉนวนแม่เหล็ก YIG Substrate (Magnetic Insulator)
      // ---------------------------------------------------------------
      drawBox3D(
        ctx,
        cam,
        {
          x0: -halfL,
          x1: halfL,
          y0: yigBottom,
          y1: 0,
          z0: -halfW,
          z1: halfW,
          color: [42, 48, 70],
          strokeColor: 'rgba(165, 180, 252, 0.22)',
          hovered: hov === 'yig',
          partId: 'yig',
        },
        hitList
      );

      // ---------------------------------------------------------------
      // 3. เวกเตอร์ความเป็นแม่เหล็ก M (Magnetization) ในชั้น YIG + คลื่นแมกนอน
      // ---------------------------------------------------------------
      const magCount = 3;
      const magY = yigBottom * 0.5;
      for (let i = 0; i < magCount; i++) {
        const mx = -halfL * 0.58 + (i / (magCount - 1)) * (halfL * 1.16);
        const precession =
          absDT > 0
            ? Math.sin(elapsed * (2.5 + heatStrength * 5) + i * 1.7) *
              (0.03 + heatStrength * 0.04)
            : 0;
        drawArrow3D(
          ctx,
          cam,
          {
            start: [mx + precession, magY, -halfW * 0.42],
            end: [mx + precession, magY, halfW * 0.72],
            color: '#34d399',
            width: 2.3,
            headSize: 7.5,
            alpha: 0.9,
            partId: 'magnetization',
            hovered: hov === 'magnetization',
          },
          hitList
        );
      }

      // ---------------------------------------------------------------
      // 4. ชั้นฟิล์มบางธาตุที่เลือก (Selected Element Thin Film)
      // ---------------------------------------------------------------
      const isFerromagnet = Math.abs(alphaAne) > 0 || Math.abs(vAne) > 1e-9;
      const filmBaseColor = !isUsable
        ? [105, 110, 122]
        : isFerromagnet
        ? [108, 96, 178]
        : [78, 102, 172];

      drawBox3D(
        ctx,
        cam,
        {
          x0: -halfL,
          x1: halfL,
          y0: 0,
          y1: filmH,
          z0: -halfW,
          z1: halfW,
          color: filmBaseColor,
          alpha: isUsable ? 0.88 : 0.42,
          strokeColor: isUsable
            ? 'rgba(191, 219, 254, 0.42)'
            : 'rgba(255, 255, 255, 0.2)',
          hovered: hov === 'thinFilm',
          partId: 'thinFilm',
        },
        hitList
      );

      // ---------------------------------------------------------------
      // 5. ขั้วไฟฟ้าวัดแรงดันทั้งสองฝั่งตามความยาว L (Voltage Electrodes)
      // ---------------------------------------------------------------
      const padW = Math.min(0.18, halfL * 0.16);
      const padH = 0.065;
      const electrodes = [
        { x0: -halfL, x1: -halfL + padW },
        { x0: halfL - padW, x1: halfL },
      ];

      // เรียงลำดับขั้วไฟฟ้าตามระยะกล้องเพื่อไม่ให้ทับซ้อนผิดด้านตอนหมุน
      const sortedElectrodes = electrodes
        .map((el) => ({
          ...el,
          depth: rotatePoint(
            (el.x0 + el.x1) / 2,
            filmH + padH / 2,
            0,
            cam.cosY,
            cam.sinY,
            cam.cosP,
            cam.sinP
          ).z,
        }))
        .sort((a, b) => a.depth - b.depth);

      for (const el of sortedElectrodes) {
        drawBox3D(
          ctx,
          cam,
          {
            x0: el.x0,
            x1: el.x1,
            y0: filmH,
            y1: filmH + padH,
            z0: -halfW * 0.96,
            z1: halfW * 0.96,
            color: [212, 166, 74],
            strokeColor: 'rgba(254, 240, 138, 0.45)',
            hovered: hov === 'electrodes',
            partId: 'electrodes',
          },
          hitList
        );
      }

      // ---------------------------------------------------------------
      // 6. ลูกศรทิศทางเกรเดียนต์ความร้อน (Thermal Gradient ∇T) ด้านข้างชิ้นงาน
      // ---------------------------------------------------------------
      if (absDT > 0) {
        const gradX = -halfL - 0.26;
        const gradDir = deltaT > 0 ? 1 : -1;
        const yStart = gradDir > 0 ? heatBottom + 0.05 : filmH + 0.06;
        const yEnd = gradDir > 0 ? filmH + 0.06 : heatBottom + 0.05;
        const gradColor = deltaT > 0 ? '#f87171' : '#38bdf8';

        drawArrow3D(
          ctx,
          cam,
          {
            start: [gradX, yStart, 0],
            end: [gradX, yEnd, 0],
            color: gradColor,
            width: 2.5,
            headSize: 8.5,
            alpha: 0.72 + heatStrength * 0.28,
            partId: 'heatFlux',
            hovered: hov === 'heatFlux',
          },
          hitList
        );

        // อนุภาคความร้อนเคลื่อนที่ตามแนวเกรเดียนต์ ∇T
        const pulseSpeed = 0.45 + heatStrength * 1.1;
        for (let i = 0; i < 2; i++) {
          const prog = (elapsed * pulseSpeed + i * 0.5) % 1;
          const py = lerp(yStart, yEnd, prog);
          const pt = projectPoint(gradX, py, 0, cam);
          ctx.save();
          ctx.fillStyle = gradColor;
          ctx.shadowColor = gradColor;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------
      // 7. กระแสสปินแนวตั้ง (Spin Current J_s) ข้ามรอยต่อ YIG -> Thin Film
      //    ระยะการทะลุผ่านฟิล์มสัมพันธ์กับค่า λ_s เทียบกับความหนา t
      // ---------------------------------------------------------------
      if (isUsable && absDT > 0) {
        const jsDir = deltaT > 0 ? 1 : -1;
        const penetrationRatio = clamp((lambdaS * 2.2) / Math.max(thickness, 1), 0.28, 0.96);
        const topReachY = filmH * penetrationRatio;
        const spinSpeed = 0.55 + heatStrength * 1.35;

        const spinCols = [
          [-halfL * 0.45, 0],
          [0, 0],
          [halfL * 0.45, 0],
        ];

        for (let i = 0; i < spinCols.length; i++) {
          const [sx, sz] = spinCols[i];
          const fromY = jsDir > 0 ? yigBottom * 0.22 : topReachY;
          const toY = jsDir > 0 ? topReachY : yigBottom * 0.22;

          drawArrow3D(
            ctx,
            cam,
            {
              start: [sx, fromY, sz],
              end: [sx, toY, sz],
              color: '#2dd4bf',
              width: 2.2,
              headSize: 7.5,
              alpha: 0.78,
              partId: 'spinCurrent',
              hovered: hov === 'spinCurrent',
            },
            hitList
          );

          // อนุภาคสปินเคลื่อนที่ขึ้น/ลงตามทิศทาง ΔT และค่อยๆ จางตามสมการ Js(z)
          const prog = (elapsed * spinSpeed + i * 0.33) % 1;
          const curY = lerp(fromY, toY, prog);
          const fade = curY > 0 ? Math.max(0.25, 1 - (curY / Math.max(filmH, 0.05)) * 0.65) : 1;
          const pt = projectPoint(sx, curY, sz, cam);

          ctx.save();
          ctx.globalAlpha = fade;
          ctx.fillStyle = '#99f6e4';
          ctx.shadowColor = '#2dd4bf';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------
      // 8. กระแสไฟฟ้าขวางจากปรากฏการณ์ ISHE (E_ISHE / V_ISHE) บนชั้นฟิล์มบาง
      //    ทิศทางและความเร็วแปรผันตามเครื่องหมายและขนาดของ V_ISHE (θ_SH · ΔT)
      // ---------------------------------------------------------------
      if (isUsable && absDT > 0 && Math.abs(vIshe) > 1e-9) {
        const isheDir = vIshe >= 0 ? 1 : -1;
        const isheMag = clamp(Math.log10(1 + Math.abs(vIshe) * 4) / 2.2, 0.25, 1);
        const isheSpeed = 0.4 + isheMag * 1.35;
        const streamY = filmH + 0.025;
        const xStart = isheDir > 0 ? -halfL + padW + 0.06 : halfL - padW - 0.06;
        const xEnd = isheDir > 0 ? halfL - padW - 0.06 : -halfL + padW + 0.06;

        const laneOffsets = [-halfW * 0.36, halfW * 0.36];
        for (let laneIdx = 0; laneIdx < laneOffsets.length; laneIdx++) {
          const lz = laneOffsets[laneIdx];

          drawArrow3D(
            ctx,
            cam,
            {
              start: [xStart, streamY, lz],
              end: [xEnd, streamY, lz],
              color: '#f59e0b',
              width: 2.3,
              headSize: 8.5,
              alpha: 0.72 + isheMag * 0.25,
              partId: 'isheCurrent',
              hovered: hov === 'isheCurrent',
            },
            hitList
          );

          // ประจุไฟฟ้าเคลื่อนที่ตามทิศทางสนามไฟฟ้า E_ISHE
          for (let p = 0; p < 3; p++) {
            const prog = (elapsed * isheSpeed + p / 3 + laneIdx * 0.17) % 1;
            const px = lerp(xStart, xEnd, prog);
            const pt = projectPoint(px, streamY, lz, cam);

            ctx.save();
            ctx.fillStyle = '#fde68a';
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = 9;
            ctx.beginPath();
            ctx.arc(pt.sx, pt.sy, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // ---------------------------------------------------------------
      // 9. กระแสจาก Anomalous Nernst Effect (V_ANE) เฉพาะธาตุเฟอร์โรแมกเนติก (Fe, Co, Ni)
      // ---------------------------------------------------------------
      if (isUsable && absDT > 0 && Math.abs(vAne) > 1e-9) {
        const aneDir = vAne >= 0 ? 1 : -1;
        const aneMag = clamp(Math.abs(vAne) / 6, 0.3, 1);
        const aneSpeed = 0.45 + aneMag * 1.1;
        const streamY = filmH + 0.03;
        const xStart = aneDir > 0 ? -halfL + padW + 0.08 : halfL - padW - 0.08;
        const xEnd = aneDir > 0 ? halfL - padW - 0.08 : -halfL + padW + 0.08;

        drawArrow3D(
          ctx,
          cam,
          {
            start: [xStart, streamY, 0],
            end: [xEnd, streamY, 0],
            color: '#c084fc',
            width: 2.3,
            headSize: 8,
            alpha: 0.9,
            partId: 'aneCurrent',
            hovered: hov === 'aneCurrent',
          },
          hitList
        );

        for (let p = 0; p < 2; p++) {
          const prog = (elapsed * aneSpeed + p * 0.5) % 1;
          const px = lerp(xStart, xEnd, prog);
          const pt = projectPoint(px, streamY, 0, cam);

          ctx.save();
          ctx.fillStyle = '#f3e8ff';
          ctx.shadowColor = '#c084fc';
          ctx.shadowBlur = 9;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      hitListRef.current = hitList;
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, []);

  // ตรวจจับตำแหน่งชิ้นส่วนใต้เมาส์ (เช็กจากเลเยอร์บนสุดลงล่าง)
  const detectHoveredPart = (mx, my) => {
    const list = hitListRef.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const item = list[i];
      if (item.type === 'segment') {
        if (distToSegment(mx, my, item.x1, item.y1, item.x2, item.y2) <= item.radius) {
          return item.partId;
        }
      } else if (item.type === 'poly') {
        if (pointInPolygon(mx, my, item.pts)) {
          return item.partId;
        }
      }
    }
    return null;
  };

  // รองรับการลากหมุนมุมมอง 3D + การจีบนิ้วซูมบน iPad/แท็บเล็ต + Hover แสดงป๊อปอัพ
  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      isDraggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      if (onHoverPartChange) onHoverPartChange(null);
      hoveredPartIdRef.current = null;
    } else if (pointersRef.current.size === 2) {
      isDraggingRef.current = false;
      const pts = Array.from(pointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  const handlePointerMove = (e) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Pinch-to-zoom 2 นิ้วบนแท็บเล็ต/มือถือ
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const nextDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDistRef.current && pinchDistRef.current > 0) {
        const scale = nextDist / pinchDistRef.current;
        const v = viewRef.current;
        v.targetZoom = clamp(v.targetZoom * scale, MIN_ZOOM, MAX_ZOOM);
        notifyViewModified();
      }
      pinchDistRef.current = nextDist;
      return;
    }

    // ลากหมุนมุมมอง 3D
    if (isDraggingRef.current) {
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      const v = viewRef.current;
      v.targetYaw += dx * 0.008;
      v.targetPitch = clamp(v.targetPitch + dy * 0.006, MIN_PITCH, MAX_PITCH);
      notifyViewModified();
      return;
    }

    // โหมด Hover: ตรวจจับว่าชี้ชิ้นส่วนไหนอยู่แล้วส่งพิกัดให้แสดงป๊อปอัพเล็ก
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const partId = detectHoveredPart(mx, my);

    hoveredPartIdRef.current = partId;
    if (onHoverPartChange) {
      if (partId) {
        onHoverPartChange({
          partId,
          x: mx,
          y: my,
          boundsW: rect.width,
          boundsH: rect.height,
        });
      } else {
        onHoverPartChange(null);
      }
    }
  };

  const handlePointerUp = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      isDraggingRef.current = false;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handlePointerLeave = () => {
    if (!isDraggingRef.current) {
      hoveredPartIdRef.current = null;
      if (onHoverPartChange) onHoverPartChange(null);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      className="w-full h-full touch-none cursor-grab active:cursor-grabbing select-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}