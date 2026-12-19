"use client";

import React, { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";

export function ContainerScroll({
  titleComponent,
  children,
}: {
  titleComponent: string | React.ReactNode;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const rotate = useTransform(
    scrollYProgress,
    [0.08, 0.52],
    shouldReduceMotion ? [0, 0] : [18, 0]
  );
  const scale = useTransform(
    scrollYProgress,
    [0.08, 0.52],
    shouldReduceMotion ? [1, 1] : isMobile ? [0.92, 1] : [1.04, 1]
  );
  const translate = useTransform(
    scrollYProgress,
    [0.08, 0.52],
    shouldReduceMotion ? [0, 0] : [0, -32]
  );

  return (
    <div
      ref={containerRef}
      className="relative flex items-center justify-center px-2 py-8 sm:px-6 md:py-16"
    >
      <div
        className="relative w-full max-w-5xl"
        style={{ perspective: "1100px" }}
      >
        <Header translate={translate} titleComponent={titleComponent} />
        <Card rotate={rotate} scale={scale}>
          {children}
        </Card>
      </div>
    </div>
  );
}

function Header({
  translate,
  titleComponent,
}: {
  translate: MotionValue<number>;
  titleComponent: React.ReactNode;
}) {
  return (
    <motion.div
      style={{ translateY: translate }}
      className="mx-auto mb-8 max-w-3xl text-center"
    >
      {titleComponent}
    </motion.div>
  );
}

function Card({
  rotate,
  scale,
  children,
}: {
  rotate: MotionValue<number>;
  scale: MotionValue<number>;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      style={{
        rotateX: rotate,
        scale,
        boxShadow:
          "0 0 #0000004d, 0 9px 20px #00000033, 0 32px 48px #00000024, 0 64px 72px #00000014",
      }}
      className="mx-auto w-full rounded-[24px] border border-zinc-700/80 bg-[#0d0f14] p-2 sm:p-3 md:p-4"
    >
      <div className="h-full w-full overflow-hidden rounded-2xl border border-border bg-card">
        {children}
      </div>
    </motion.div>
  );
}
