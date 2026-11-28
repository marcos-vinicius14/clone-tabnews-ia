"use client";

import { useEffect, useState } from "react";

export default function ConfettiBurst() {
  const [ConfettiComponent, setConfettiComponent] = useState(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsActive(false);
      return;
    }

    let isCancelled = false;

    function updateViewport() {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    }

    updateViewport();
    window.addEventListener("resize", updateViewport, { passive: true });

    const scheduleIdle =
      window.requestIdleCallback ??
      ((callback) => window.setTimeout(callback, 200));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;

    const idleHandle = scheduleIdle(() => {
      import("react-confetti").then((mod) => {
        if (!isCancelled) {
          setConfettiComponent(() => mod.default);
        }
      });
    });

    return () => {
      isCancelled = true;
      cancelIdle(idleHandle);
      window.removeEventListener("resize", updateViewport);
    };
  }, []);

  if (
    !isActive ||
    !ConfettiComponent ||
    viewport.width === 0 ||
    viewport.height === 0
  ) {
    return null;
  }

  const pieceCount = viewport.width < 640 ? 100 : 180;

  return (
    <ConfettiComponent
      width={viewport.width}
      height={viewport.height}
      numberOfPieces={pieceCount}
      recycle={false}
      onConfettiComplete={(confetti) => {
        confetti?.reset();
        setIsActive(false);
      }}
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 50,
      }}
    />
  );
}
