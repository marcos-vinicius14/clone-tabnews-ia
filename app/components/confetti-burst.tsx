"use client";

import { useEffect, useState } from "react";

type ConfettiModule = typeof import("react-confetti");
type ConfettiComponentType = ConfettiModule["default"];

interface ConfettiState {
  Component: ConfettiComponentType;
  width: number;
  height: number;
}

interface NavigatorWithConnection extends Navigator {
  connection?: {
    saveData?: boolean;
  };
}

export default function ConfettiBurst() {
  const [confettiState, setConfettiState] = useState<ConfettiState | null>(
    null,
  );

  useEffect(() => {
    const navigatorWithConnection = navigator as NavigatorWithConnection;

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      navigatorWithConnection.connection?.saveData === true
    ) {
      return;
    }

    let isCancelled = false;

    const scheduleIdle =
      typeof window.requestIdleCallback === "function"
        ? (callback: () => void) => window.requestIdleCallback(callback)
        : (callback: () => void) => window.setTimeout(callback, 200);
    const cancelIdle =
      typeof window.cancelIdleCallback === "function"
        ? (handle: number) => window.cancelIdleCallback(handle)
        : (handle: number) => window.clearTimeout(handle);

    const idleHandle = scheduleIdle(() => {
      import("react-confetti")
        .then((mod) => {
          if (isCancelled) {
            return;
          }

          const width = window.innerWidth;
          const height = window.innerHeight;
          if (width === 0 || height === 0) {
            return;
          }

          setConfettiState({
            Component: mod.default,
            width,
            height,
          });
        })
        .catch(() => {});
    });

    return () => {
      isCancelled = true;
      cancelIdle(idleHandle);
    };
  }, []);

  const isActive = confettiState !== null;

  useEffect(() => {
    if (!isActive) {
      return;
    }

    let animationFrameId: number | null = null;

    function handleResize() {
      if (animationFrameId !== null) {
        return;
      }

      animationFrameId = window.requestAnimationFrame(() => {
        animationFrameId = null;
        const width = window.innerWidth;
        const height = window.innerHeight;

        setConfettiState((current) => {
          if (
            current === null ||
            (current.width === width && current.height === height)
          ) {
            return current;
          }

          return {
            ...current,
            width,
            height,
          };
        });
      });
    }

    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, [isActive]);

  if (confettiState === null) {
    return null;
  }

  const { Component: ConfettiComponent, width, height } = confettiState;
  const pieceCount = width < 640 ? 100 : 180;

  return (
    <ConfettiComponent
      aria-hidden="true"
      width={width}
      height={height}
      numberOfPieces={pieceCount}
      recycle={false}
      onConfettiComplete={(confetti) => {
        confetti?.reset();
        setConfettiState(null);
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
