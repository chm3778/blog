import { useEffect, useState } from "react";

export default function InkCursor() {
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [trailPos, setTrailPos] = useState({ x: -100, y: -100 });
  const [isHovering, setIsHovering] = useState(false);

  useEffect(() => {
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isTouchDevice || reduceMotion) return;

    setMounted(true);

    let animId = 0;
    let targetX = -100;
    let targetY = -100;
    let trailX = -100;
    let trailY = -100;
    let curX = -100;
    let curY = -100;

    const handleMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };

    const interactiveSelectors = "a, button, [role='button'], input, textarea, select, [data-cursor-hover]";

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(interactiveSelectors)) {
        setIsHovering(true);
      }
    };

    const handleMouseOut = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(interactiveSelectors)) {
        setIsHovering(false);
      }
    };

    const tick = () => {
      curX += (targetX - curX) * 0.15;
      curY += (targetY - curY) * 0.15;
      trailX += (targetX - trailX) * 0.08;
      trailY += (targetY - trailY) * 0.08;

      setPos({ x: curX, y: curY });
      setTrailPos({ x: trailX, y: trailY });
      animId = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseover", handleMouseOver, { passive: true });
    document.addEventListener("mouseout", handleMouseOut, { passive: true });
    animId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseover", handleMouseOver);
      document.removeEventListener("mouseout", handleMouseOut);
      cancelAnimationFrame(animId);
    };
  }, []);

  if (!mounted) return null;

  const dotSize = isHovering ? 40 : 10;
  const dotOpacity = isHovering ? 0.35 : 0.65;

  return (
    <>
      <div
        className="pointer-events-none fixed top-0 left-0 z-[9998] rounded-full"
        style={{
          transform: `translate(${trailPos.x - 3}px, ${trailPos.y - 3}px)`,
          width: 6,
          height: 6,
          backgroundColor: "var(--brand-500)",
          opacity: 0.2,
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed top-0 left-0 z-[9999] rounded-full mix-blend-difference"
        style={{
          transform: `translate(${pos.x - dotSize / 2}px, ${pos.y - dotSize / 2}px)`,
          width: dotSize,
          height: dotSize,
          opacity: dotOpacity,
          backgroundColor: "var(--brand-500)",
          transition: "width 0.3s cubic-bezier(0.16,1,0.3,1), height 0.3s cubic-bezier(0.16,1,0.3,1), opacity 0.2s ease",
        }}
        aria-hidden="true"
      />
    </>
  );
}
