// src/components/workspace/ValueSetPanel.jsx
import React from 'react';

export default function ValueSetPanel({ values }) {
  const items = [
    {
      display: `${values.deltaT} K`,
      /*symbol: 'ΔT'*/
      label: 'Temperature difference',
    },
    {
      display: `${values.thickness} nm`,
      /*symbol: 't'*/
      label: 'Film thickness',
    },
{
      display: `${Number(values.lengthL).toFixed(1)} mm`, // <-- เดิมคือ `${values.lengthL} mm`
      symbol: 'L',
      label: 'Workpiece length',
    },
  ];

  return (
    <div className="flex-1 min-h-0 p-4 sm:p-5 flex flex-col">
      <h3 className="text-sm sm:text-[15px] font-semibold text-white mb-3 shrink-0">
        Value Set
      </h3>

      <div className="flex-1 min-h-0 grid grid-cols-3 gap-2.5 sm:gap-3">
        {items.map((item) => (
          <div
            key={item.symbol}
            className=" px-2 py-3 flex flex-col items-center justify-center text-center min-h-[1px]"
          >
            {/*<p className="mt-2.5 text-xs sm:text-sm font-medium text-white/90">
              {item.symbol}
            </p>*/}

            <p className="mt-0.5 text-[9px] sm:text-[10px] text-neutral-300 leading-tight">
              {item.label}
            </p>

            <p className="text-lg sm:text-xl lg:text-2xl xl:text-[20px] font-bold text-white leading-tight tracking-tight">
              {item.display}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}