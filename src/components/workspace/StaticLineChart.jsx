// src/components/workspace/StaticLineChart.jsx
import React, { useRef, useState, useEffect, useMemo } from 'react';

function formatAxisNumber(val) {
  if (!Number.isFinite(val)) return '0';
  if (Math.abs(val) < 1e-12) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e4 || abs < 0.001) return val.toExponential(1);
  if (abs >= 100) return Number(val.toFixed(1)).toString();
  if (abs >= 1) return Number(val.toFixed(2)).toString();
  return Number(val.toFixed(3)).toString();
}

export default function StaticLineChart({
  xValues = [],
  series = [],
  xUnit = '',
  yUnit = '',
  fixedYRange = null,
  markerX = null,
  hoverIndex = null,
  onHoverIndex,
}) {
  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 520, height: 220 });

  // วัดขนาดพื้นที่จริงเพื่อให้ตัวอักษรและเส้นกราฟคมชัด ไม่ยืดเบี้ยวทุกขนาดหน้าจอ
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const visibleSeries = useMemo(
    () =>
      series.filter(
        (s) => s.visible && Array.isArray(s.data) && s.data.length > 0
      ),
    [series]
  );

  // คำนวณขอบเขตแกน X และ Y (ล็อกตายตัวตามชุดข้อมูล ไม่มีระบบซูม/แพน)
  const { xMin, xMax, yMin, yMax } = useMemo(() => {
    const validX = xValues.filter((v) => Number.isFinite(v));
    const minX = validX.length ? Math.min(...validX) : 0;
    const rawMaxX = validX.length ? Math.max(...validX) : 1;
    const maxX = rawMaxX === minX ? minX + 1 : rawMaxX;

    if (fixedYRange) {
      return {
        xMin: minX,
        xMax: maxX,
        yMin: fixedYRange[0],
        yMax: fixedYRange[1],
      };
    }

    const allY = [];
    visibleSeries.forEach((s) => {
      s.data.forEach((v) => {
        if (Number.isFinite(v)) allY.push(v);
      });
    });

    if (allY.length === 0) {
      return { xMin: minX, xMax: maxX, yMin: -1, yMax: 1 };
    }

    let minY = Math.min(...allY);
    let maxY = Math.max(...allY);

    if (maxY === minY) {
      if (maxY === 0) {
        minY = -1;
        maxY = 1;
      } else {
        const pad = Math.abs(maxY) * 0.25;
        minY -= pad;
        maxY += pad;
      }
    } else {
      const pad = (maxY - minY) * 0.12;
      minY -= pad;
      maxY += pad;
    }

    return { xMin: minX, xMax: maxX, yMin: minY, yMax: maxY };
  }, [xValues, visibleSeries, fixedYRange]);

  const pad = { top: 16, right: 18, bottom: 32, left: 56 };
  const plotW = Math.max(40, size.width - pad.left - pad.right);
  const plotH = Math.max(40, size.height - pad.top - pad.bottom);

  const mapX = (x) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y) => pad.top + ((yMax - y) / (yMax - yMin)) * plotH;

  // สร้างสเกลตัวเลขบนแกน Y (5 ขีด) และแกน X (6 ขีด)
  const yTicks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count }, (_, i) => {
      const val = yMin + ((yMax - yMin) * i) / (count - 1);
      return { val, pos: mapY(val) };
    });
  }, [yMin, yMax, plotH]);

  const xTicks = useMemo(() => {
    const count = 6;
    return Array.from({ length: count }, (_, i) => {
      const val = xMin + ((xMax - xMin) * i) / (count - 1);
      return { val, pos: mapX(val) };
    });
  }, [xMin, xMax, plotW]);

  // ตรวจจับตำแหน่งเมาส์เพื่ออ่านค่าจุดข้อมูลแบบละเอียด (ไม่ซูมและไม่เลื่อนแกนกราฟ)
  const handleMouseMove = (e) => {
    if (!onHoverIndex || !xValues.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    if (mouseX < pad.left || mouseX > pad.left + plotW) {
      onHoverIndex(null);
      return;
    }
    const targetX = xMin + ((mouseX - pad.left) / plotW) * (xMax - xMin);
    let nearestIdx = 0;
    let minDiff = Infinity;
    for (let i = 0; i < xValues.length; i++) {
      const diff = Math.abs(xValues[i] - targetX);
      if (diff < minDiff) {
        minDiff = diff;
        nearestIdx = i;
      }
    }
    onHoverIndex(nearestIdx);
  };

  const handleMouseLeave = () => {
    if (onHoverIndex) onHoverIndex(null);
  };

  const zeroY = yMin < 0 && yMax > 0 ? mapY(0) : null;
  const markerPosX =
    markerX !== null && markerX >= xMin && markerX <= xMax
      ? mapX(markerX)
      : null;

  const hoveredX =
    hoverIndex !== null && xValues[hoverIndex] !== undefined
      ? mapX(xValues[hoverIndex])
      : null;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[165px] bg-[#161616] border border-white/10 rounded-lg overflow-hidden select-none"
    >
      {visibleSeries.length === 0 ? (
        <div className="w-full h-full flex items-center justify-center text-xs text-neutral-400">
          Select at least one curve from the panel on the right
        </div>
      ) : (
        <svg
          width={size.width}
          height={size.height}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="block w-full h-full cursor-crosshair"
        >
          {/* เส้นตารางย่อย (Gridlines สีแดงจาง) */}
          {yTicks.map((t, idx) => (
            <line
              key={`gy-${idx}`}
              x1={pad.left}
              x2={pad.left + plotW}
              y1={t.pos}
              y2={t.pos}
              stroke="rgba(239, 68, 68, 0.16)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}
          {xTicks.map((t, idx) => (
            <line
              key={`gx-${idx}`}
              x1={t.pos}
              x2={t.pos}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="rgba(239, 68, 68, 0.14)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}

          {/* เส้นอ้างอิงค่า 0 กรณีกราฟมีทั้งค่าบวกและค่าลบ */}
          {zeroY !== null && (
            <line
              x1={pad.left}
              x2={pad.left + plotW}
              y1={zeroY}
              y2={zeroY}
              stroke="rgba(239, 68, 68, 0.5)"
              strokeWidth="1"
              strokeDasharray="4 2"
            />
          )}

          {/* เส้นหมุดบอกตำแหน่งความหนาฟิล์ม t ที่เลือกไว้ใน Adjustment */}
          {markerPosX !== null && (
            <line
              x1={markerPosX}
              x2={markerPosX}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="rgba(255, 255, 255, 0.28)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* เส้นแกนแนวตั้ง (Y-Axis) และแกนแนวนอน (X-Axis) สีแดง */}
          <line
            x1={pad.left}
            x2={pad.left}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="#8c96ff"
            strokeWidth="1.5"
          />
          <line
            x1={pad.left}
            x2={pad.left + plotW}
            y1={pad.top + plotH}
            y2={pad.top + plotH}
            stroke="#8c96ff"
            strokeWidth="1.5"
          />

          {/* ขีดสเกลและค่าตัวเลขแกน Y สีแดง */}
          {yTicks.map((t, idx) => (
            <g key={`yt-${idx}`}>
              <line
                x1={pad.left - 4}
                x2={pad.left}
                y1={t.pos}
                y2={t.pos}
                stroke="#8c96ff"
                strokeWidth="1.2"
              />
              <text
                x={pad.left - 7}
                y={t.pos + 3}
                textAnchor="end"
                fill="#8c96ff"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {formatAxisNumber(t.val)}
              </text>
            </g>
          ))}

          {/* ขีดสเกลและค่าตัวเลขแกน X สีแดง */}
          {xTicks.map((t, idx) => (
            <g key={`xt-${idx}`}>
              <line
                x1={t.pos}
                x2={t.pos}
                y1={pad.top + plotH}
                y2={pad.top + plotH + 4}
                stroke="#8c96ff"
                strokeWidth="1.2"
              />
              <text
                x={t.pos}
                y={pad.top + plotH + 15}
                textAnchor="middle"
                fill="#8c96ff"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {formatAxisNumber(t.val)}
              </text>
            </g>
          ))}

          {/* ป้ายกำกับหน่วยแกน Y (มุมซ้ายบน) และแกน X (มุมขวาล่าง) สีแดง */}
          {yUnit && (
            <text
              x={pad.left + 6}
              y={pad.top + 9}
              fill="#8c96ff"
              fontSize="9.5"
              fontWeight="600"
            >
              {yUnit}
            </text>
          )}
          {xUnit && (
            <text
              x={pad.left + plotW}
              y={size.height - 4}
              textAnchor="end"
              fill="#8c96ff"
              fontSize="9.5"
              fontWeight="600"
            >
              {xUnit}
            </text>
          )}

          {/* เส้นกราฟข้อมูลละเอียดของแต่ละซีรีส์ */}
          {visibleSeries.map((s) => {
            const points = xValues
              .map((x, i) => {
                const y = s.data[i];
                if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
                return `${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`;
              })
              .filter(Boolean)
              .join(' ');

            return (
              <g key={s.key}>
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.strokeWidth || 2}
                  strokeDasharray={s.dashed ? '5 3' : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={points}
                />
                {/* จุดข้อมูลละเอียดบนเส้นกราฟ */}
                {xValues.map((x, i) => {
                  const y = s.data[i];
                  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
                  const isHoveredPoint = hoverIndex === i;
                  return (
                    <circle
                      key={`${s.key}-pt-${i}`}
                      cx={mapX(x)}
                      cy={mapY(y)}
                      r={isHoveredPoint ? 4 : 1.7}
                      fill={s.color}
                      stroke={isHoveredPoint ? '#ffffff' : 'none'}
                      strokeWidth={isHoveredPoint ? 1.2 : 0}
                      opacity={isHoveredPoint ? 1 : 0.85}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* เส้นเล็งแนวตั้งเมื่อชี้เมาส์อ่านค่าละเอียด (ไม่มีการซูม) */}
          {hoveredX !== null && (
            <line
              x1={hoveredX}
              x2={hoveredX}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="rgba(255, 255, 255, 0.35)"
              strokeWidth="1"
              pointerEvents="none"
            />
          )}
        </svg>
      )}
    </div>
  );
}