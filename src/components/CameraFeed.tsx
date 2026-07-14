import React, { useRef, useEffect } from 'react';
import { useHandTracking } from '../hooks/useHandTracking';

interface Props {
  onPinch: (x: number, y: number, isPinching: boolean) => void;
}

export const CameraFeed: React.FC<Props> = ({ onPinch }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { landmarks, isReady } = useHandTracking(videoRef.current);

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch((err) => console.error("Error accessing webcam:", err));
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !videoRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Use video actual dimensions or fallback
    const width = videoRef.current.videoWidth || 640;
    const height = videoRef.current.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;

    ctx.clearRect(0, 0, width, height);

    let isPinching = false;
    let pinchX = 0;
    let pinchY = 0;

    landmarks.forEach((hand) => {
      ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      hand.forEach((lm) => {
        ctx.beginPath();
        // X is flipped because of scale-x-[-1] visually, but we draw it normally 
        // on the canvas and then flip the whole canvas with CSS.
        ctx.arc(lm.x * width, lm.y * height, 4, 0, 2 * Math.PI);
        ctx.fill();
      });

      const thumb = hand[4];
      const index = hand[8];
      if (thumb && index) {
        const dx = thumb.x - index.x;
        const dy = thumb.y - index.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Threshold for pinch
        if (distance < 0.05) {
          isPinching = true;
          ctx.fillStyle = "rgba(0, 255, 255, 0.8)";
          ctx.beginPath();
          ctx.arc(((thumb.x + index.x) / 2) * width, ((thumb.y + index.y) / 2) * height, 10, 0, 2 * Math.PI);
          ctx.fill();
        }

        // Always calculate pointer coordinate (even if not pinching)
        pinchX = 1 - ((thumb.x + index.x) / 2);
        pinchY = (thumb.y + index.y) / 2;
      }
    });

    onPinch(pinchX, pinchY, isPinching);

  }, [landmarks, onPinch]);

  return (
    <div className="absolute bottom-6 left-6 w-64 h-48 rounded-xl border border-cyan-500/50 shadow-[0_0_20px_rgba(6,182,212,0.2)] bg-cyan-950/80 overflow-hidden z-40 backdrop-blur-md">
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center text-cyan-400/80 z-10 text-xs font-mono tracking-widest text-center px-4 animate-pulse">
          INIT_SENSOR_ARRAY...
        </div>
      )}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute w-full h-full object-cover opacity-60 transform scale-x-[-1]"
      />
      <canvas
        ref={canvasRef}
        className="absolute w-full h-full object-cover transform scale-x-[-1] opacity-90 pointer-events-none"
      />
      {/* SF HUD Overlays for the PIP camera */}
      <div className="absolute top-1 left-2 text-[9px] text-cyan-400 font-mono tracking-widest">CAM_SENSOR_01</div>
      <div className="absolute bottom-1 right-2 text-[9px] text-cyan-400 font-mono flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span> REC
      </div>
      <div className="absolute inset-0 border border-cyan-400/20 pointer-events-none mix-blend-overlay"></div>
    </div>
  );
};
