'use client';
import { useEffect, useRef, useState } from 'react';
import { Camera, X, Loader2 } from 'lucide-react';

// Snap a document with the device camera → an image File → the existing browser OCR path.
export default function CameraCapture({ onCapture, onClose }: { onCapture: (f: File) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); setReady(true); }
      } catch { setErr('Couldn’t open the camera. Check permissions, or use “Choose file” instead.'); }
    })();
    return () => { stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const snap = () => {
    const v = videoRef.current; if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    c.toBlob((blob) => { if (blob) onCapture(new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' })); }, 'image/jpeg', 0.92);
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-ink/90 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Take a photo">
      <div className="flex items-center justify-between px-4 py-3 text-sand-100">
        <span className="flex items-center gap-2 text-sm font-medium"><Camera size={16} /> Photograph a document</span>
        <button onClick={onClose} aria-label="Close camera" className="rounded-md p-1.5 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"><X size={20} /></button>
      </div>
      <div className="flex flex-1 items-center justify-center p-4">
        {err ? (
          <p className="max-w-sm rounded-lg bg-surface p-4 text-center text-sm text-ink">{err}</p>
        ) : (
          <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/20 bg-black">
            <video ref={videoRef} playsInline muted className="block h-auto w-full" />
            {!ready && <div className="absolute inset-0 grid place-items-center text-sand-200"><Loader2 size={22} className="animate-spin" /></div>}
            <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-dashed border-white/40" />
          </div>
        )}
      </div>
      <div className="flex items-center justify-center gap-3 px-4 pb-8">
        <button onClick={snap} disabled={!ready} className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50">
          <Camera size={18} /> Capture
        </button>
      </div>
      <p className="pb-4 text-center text-xs text-sand-400">Fill the frame with the document. The photo is read in your browser and never uploaded.</p>
    </div>
  );
}
