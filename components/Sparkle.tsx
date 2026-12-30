"use client";

import dynamic from "next/dynamic";
import { Component, ReactNode, useEffect, useRef, useState } from "react";

const Spline = dynamic(() => import("@splinetool/react-spline"), {
  ssr: false,
});

// react-spline throws while rendering when the scene cannot be loaded. The scene
// is only decoration, so show the still image instead of replacing the page.
class SceneBoundary extends Component<{
  children: ReactNode;
  fallback: ReactNode;
}> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const planetImage = (
  <img
    src="/planet.jpg"
    alt="World Map"
    className="absolute opacity-50 object-cover w-screen h-screen"
    style={{ objectPosition: "center" }}
  />
);

const Sparkle = () => {
  const splineWrapperRef = useRef<HTMLDivElement>(null);
  const [shouldRenderSpline, setShouldRenderSpline] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isMob =
      /Mobi|Android/i.test(navigator.userAgent) || window.innerWidth < 768;

    if (!isMob) {
      const observer = new IntersectionObserver(
        ([entry]) => {
          setShouldRenderSpline(entry.isIntersecting);
        },
        { threshold: 0.1 },
      );

      const ref = splineWrapperRef.current;
      if (ref) observer.observe(ref);

      return () => {
        if (ref) observer.unobserve(ref);
      };
    }
  }, []);

  return (
    <div
      ref={splineWrapperRef}
      className="absolute w-screen h-screen -z-10 overflow-hidden flex items-center justify-center"
    >
      <div
        className="absolute w-screen h-screen"
        style={{
          opacity: 1,
          transition: "opacity 0.5s ease-in-out",
          pointerEvents: "auto",
          scale: 1.3,
        }}
      >
        {shouldRenderSpline ? (
          <SceneBoundary fallback={planetImage}>
            <Spline
              scene="https://prod.spline.design/X8yMwV2twUVUqdvk/scene.splinecode"
              className="absolute opacity-50 w-screen h-screen"
            />
          </SceneBoundary>
        ) : (
          planetImage
        )}
      </div>
    </div>
  );
};

export default Sparkle;
