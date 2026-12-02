"use client";

import { CameraOff } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createQrDetector } from "@/lib/labels/barcode-detector";
import { cn } from "@/lib/utils";

// How often a frame is read, and how long the same code is not reported
// again while it stays in view.
const SCAN_INTERVAL_MS = 200;
const REPEAT_AFTER_MS = 2500;

type CameraState =
  | { status: "starting" }
  | { status: "running" }
  | { status: "failed"; message: string };

type QrScannerProps = {
  // Called with each code read; not while paused.
  onScan: (text: string) => void;
  paused?: boolean;
  className?: string;
};

// The back camera, reading QR codes until it is unmounted.
export function QrScanner({
  onScan,
  paused = false,
  className,
}: QrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<CameraState>({ status: "starting" });
  const lastScan = useRef<{ text: string; at: number } | null>(null);

  const report = useEffectEvent((text: string) => {
    if (paused) return;
    const now = Date.now();
    const last = lastScan.current;
    if (last && last.text === text && now - last.at < REPEAT_AFTER_MS) return;
    lastScan.current = { text, at: now };
    onScan(text);
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera({
          status: "failed",
          message: "The camera works only on a secure (https) page.",
        });
        return;
      }
      try {
        // A sharper picture reads a small label from further away; the
        // camera gives what it can.
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
      } catch (error) {
        setCamera({ status: "failed", message: describeCameraError(error) });
        return;
      }
      const video = videoRef.current;
      if (stopped || !video) return stopStream();

      video.srcObject = stream;
      await video.play().catch(() => {});
      setCamera({ status: "running" });

      const detector = createQrDetector();
      async function readFrame() {
        if (stopped) return;
        if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          let codes;
          try {
            codes = await detector.detect(video);
          } catch (error) {
            // The reader itself failed, e.g. its .wasm did not load: no
            // frame would be read, so say so instead of scanning on.
            console.error("QR reader failed", error);
            if (!stopped) {
              setCamera({
                status: "failed",
                message: "The QR reader could not be started.",
              });
            }
            return;
          }
          const text = codes[0]?.rawValue;
          if (text && !stopped) report(text);
        }
        timer = setTimeout(readFrame, SCAN_INTERVAL_MS);
      }
      void readFrame();
    }

    function stopStream() {
      stream?.getTracks().forEach((track) => track.stop());
    }

    void start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stopStream();
    };
  }, []);

  return (
    <div
      className={cn(
        "relative aspect-square w-full overflow-hidden rounded-lg border bg-black",
        className,
      )}
    >
      <video
        ref={videoRef}
        muted
        playsInline
        className="size-full object-cover"
      />
      {camera.status === "running" && (
        // Where to hold the label.
        <div
          aria-hidden
          className="absolute inset-[15%] rounded-xl border-2 border-white/80 shadow-[0_0_0_100vmax_rgb(0_0_0/0.35)]"
        />
      )}
      {camera.status === "failed" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white">
          <CameraOff aria-hidden className="size-8" />
          {camera.message}
        </div>
      )}
    </div>
  );
}

// The line under the camera: what to do, what happened, or what went wrong.
export function ScanStatus({
  error = false,
  children,
}: {
  error?: boolean;
  children: ReactNode;
}) {
  return (
    <p
      role="status"
      className={cn(
        "text-sm",
        error ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}

function describeCameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") {
    return "Camera access was denied. Allow it in the browser's site settings and reload the page.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera was found on this device.";
  }
  if (name === "NotReadableError") {
    return "The camera is in use by another app.";
  }
  return "The camera could not be started.";
}
