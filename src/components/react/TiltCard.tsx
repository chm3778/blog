import React, { useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  tiltStrength?: number; // How much it tilts (degrees)
  href?: string;
}

export default function TiltCard({ children, className = "", tiltStrength = 10, href }: TiltCardProps) {
  const ref = useRef<HTMLDivElement & HTMLAnchorElement>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const mouseX = useSpring(x, { stiffness: 150, damping: 15 });
  const mouseY = useSpring(y, { stiffness: 150, damping: 15 });

  const rotateX = useTransform(mouseY, [-0.5, 0.5], [tiltStrength, -tiltStrength]);
  const rotateY = useTransform(mouseX, [-0.5, 0.5], [-tiltStrength, tiltStrength]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!ref.current) return;

    const rect = ref.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    const mouseXPos = e.clientX - rect.left;
    const mouseYPos = e.clientY - rect.top;

    const xPct = mouseXPos / width - 0.5;
    const yPct = mouseYPos / height - 0.5;

    x.set(xPct);
    y.set(yPct);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };
  
  // Dynamic component type: motion.a if href is present, else motion.div
  const Component = href ? motion.a : motion.div;

  return (
    <Component
      ref={ref}
      href={href}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateX,
        rotateY,
        transformStyle: "preserve-3d",
      }}
      className={`relative block ${className}`}
    >
      <div 
        style={{ transform: "translateZ(20px)" }} 
        className="h-full w-full"
      >
        {children}
      </div>
      
      {/* Gloss/Sheen effect */}
      <motion.div
        className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-br from-white/10 to-transparent opacity-0 mix-blend-overlay dark:from-white/5"
        style={{
            opacity: useTransform(mouseY, [-0.5, 0.5], [0, 0.3]),
            transform: "translateZ(30px)"
        }}
      />
    </Component>
  );
}
