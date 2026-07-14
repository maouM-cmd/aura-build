import { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export const useHandTracking = (videoElement: HTMLVideoElement | null) => {
  const [handLandmarker, setHandLandmarker] = useState<HandLandmarker | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[][]>([]);
  const requestRef = useRef<number>();

  useEffect(() => {
    let isMounted = true;
    const initializeHandTracking = async () => {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
      );
      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: 2
      });
      if (isMounted) {
        setHandLandmarker(landmarker);
      }
    };

    initializeHandTracking();
    return () => {
      isMounted = false;
      if (handLandmarker) {
        handLandmarker.close();
      }
    };
  }, []);

  useEffect(() => {
    if (!handLandmarker || !videoElement) return;

    let lastVideoTime = -1;
    const predictWebcam = () => {
      if (videoElement.readyState >= 2) {
        let startTimeMs = performance.now();
        if (videoElement.currentTime !== lastVideoTime) {
          lastVideoTime = videoElement.currentTime;
          const results = handLandmarker.detectForVideo(videoElement, startTimeMs);
          if (results.landmarks) {
            setLandmarks(results.landmarks);
          }
        }
      }
      requestRef.current = requestAnimationFrame(predictWebcam);
    };

    videoElement.addEventListener('loadeddata', predictWebcam);
    // 既にロードされている場合
    if (videoElement.readyState >= 2) {
      predictWebcam();
    }

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      videoElement.removeEventListener('loadeddata', predictWebcam);
    };
  }, [handLandmarker, videoElement]);

  return { landmarks, isReady: !!handLandmarker };
};
