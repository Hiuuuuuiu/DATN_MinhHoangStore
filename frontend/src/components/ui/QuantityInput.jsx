/**
 * QuantityInput — Shared component dùng chung ở mọi nơi:
 *   - CartModal (giỏ hàng logged-in)
 *   - GuestCartDrawer (giỏ hàng guest)
 *   - ProductDetailPage (trang chi tiết sản phẩm)
 *
 * Props:
 *   value      {number}   - Số lượng hiện tại
 *   onChange   {function} - Callback(newQty, isOverStock)
 *              isOverStock chỉ được truyền khi có `max` và vượt quá
 *   max        {number}   - Tồn kho tối đa (optional)
 *   isUpdating {boolean}  - Đang loading API (optional, dùng ở Cart)
 *   size       {'sm'|'md'} - 'sm' cho cart items, 'md' cho trang chi tiết
 */
import { useState, useEffect, useRef } from "react";

export function QuantityInput({ value, onChange, max, isUpdating = false, size = "sm" }) {
  const [inputVal, setInputVal] = useState(String(value));
  const inputRef = useRef(null);

  // Sync khi value thay đổi từ ngoài (sau API response hoặc đổi variant)
  useEffect(() => { setInputVal(String(value)); }, [value]);

  const commit = (raw) => {
    const parsed = parseInt(raw, 10);
    if (isNaN(parsed) || parsed < 1) {
      onChange(1, false);
      setInputVal("1");
      return;
    }
    if (max != null && parsed > max) {
      onChange(max, true);
      setInputVal(String(max));
      return;
    }
    onChange(parsed, false);
    setInputVal(String(parsed));
  };

  const dec = () => {
    if (isUpdating || value <= 1) return;
    const next = value - 1;
    onChange(next, false);
    setInputVal(String(next));
  };

  const inc = () => {
    if (isUpdating) return;
    // max === 0 → hết hàng, block hoàn toàn
    if (max != null && max === 0) {
      onChange(0, true);
      return;
    }
    const next = value + 1;
    if (max != null && next > max) {
      onChange(max, true);
      setInputVal(String(max));
    } else {
      onChange(next, false);
      setInputVal(String(next));
    }
  };

  const canDec = !isUpdating && value > 1;
  // max === 0 có nghĩa hết hàng — block hoàn toàn nút +
  const canInc = !isUpdating && (max == null || (max > 0 && value < max));

  const h     = size === "md" ? 38 : 32;
  const btnW  = size === "md" ? "w-9" : "w-8";
  const numW  = size === "md" ? "w-14" : "w-10";
  const txtSz = size === "md" ? "text-base" : "text-sm";

  return (
    <div
      className="flex items-center border border-slate-200 rounded-lg overflow-hidden"
      style={{ height: h }}
    >
      <button
        onClick={dec}
        disabled={!canDec}
        className={`${btnW} h-full flex items-center justify-center text-slate-500 hover:bg-slate-50 transition-colors font-bold cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${txtSz}`}
      >
        −
      </button>

      {isUpdating ? (
        <span className={`${numW} flex items-center justify-center border-x border-slate-200 h-full`}>
          <span className="block w-3.5 h-3.5 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
        </span>
      ) : (
        <input
          ref={inputRef}
          type="number"
          min={1}
          max={max || undefined}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onBlur={() => commit(inputVal)}
          onKeyDown={(e) => {
            if (e.key === "Enter")      { inputRef.current?.blur(); commit(inputVal); }
            if (e.key === "ArrowUp")    { e.preventDefault(); inc(); }
            if (e.key === "ArrowDown")  { e.preventDefault(); dec(); }
          }}
          className={`${numW} h-full text-center font-bold text-slate-700 border-x border-slate-200 focus:outline-none focus:bg-violet-50 transition-colors ${txtSz}`}
          style={{ MozAppearance: "textfield" }}
        />
      )}

      <style>{`
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
      `}</style>

      <button
        onClick={inc}
        disabled={!canInc}
        className={`${btnW} h-full flex items-center justify-center text-slate-500 hover:bg-slate-50 transition-colors font-bold cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${txtSz}`}
      >
        +
      </button>
    </div>
  );
}

export default QuantityInput;
