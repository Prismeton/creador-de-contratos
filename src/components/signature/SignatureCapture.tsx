"use client";

import React, { useEffect, useRef, useState } from "react";
import SignaturePad from "signature_pad";
import { PenTool, Type, Upload, Eraser, Undo2 } from "lucide-react";
import type { SignatureType } from "@/types/database";

export interface SignatureCaptureValue {
  signatureType: SignatureType;
  dataUrl: string | null;
  typedFont?: string;
}

interface SignatureCaptureProps {
  defaultName?: string;
  onChange: (value: SignatureCaptureValue) => void;
}

const TYPED_FONTS = [
  { id: "cursive", label: "Manuscrita Clásica", css: "italic 38px 'Brush Script MT', 'Segoe Script', cursive" },
  { id: "serif", label: "Elegante Serif", css: "italic 34px Georgia, 'Times New Roman', serif" },
];

export function SignatureCapture({ defaultName = "", onChange }: SignatureCaptureProps) {
  const [tab, setTab] = useState<SignatureType>("drawn");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<SignaturePad | null>(null);

  const [typedText, setTypedText] = useState(defaultName);
  const [selectedFont, setSelectedFont] = useState(TYPED_FONTS[0]);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Inicializar signature_pad en el canvas
  useEffect(() => {
    if (tab !== "drawn" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.scale(ratio, ratio);

    const pad = new SignaturePad(canvas, {
      backgroundColor: "rgba(255, 255, 255, 0)",
      penColor: "#0f172a",
    });

    pad.addEventListener("endStroke", () => {
      onChange({
        signatureType: "drawn",
        dataUrl: pad.isEmpty() ? null : pad.toDataURL("image/png"),
      });
    });

    padRef.current = pad;
    return () => {
      pad.off();
      padRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Renderizar firma tipográfica a PNG Data URL cuando cambia el texto o fuente
  useEffect(() => {
    if (tab !== "typed") return;
    const clean = typedText.trim();
    if (!clean) {
      onChange({ signatureType: "typed", dataUrl: null, typedFont: selectedFont.id });
      return;
    }

    const offscreen = document.createElement("canvas");
    offscreen.width = 520;
    offscreen.height = 140;
    const ctx = offscreen.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, offscreen.width, offscreen.height);
      ctx.fillStyle = "#0f172a";
      ctx.font = selectedFont.css;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(clean, offscreen.width / 2, offscreen.height / 2, 480);
      onChange({
        signatureType: "typed",
        dataUrl: offscreen.toDataURL("image/png"),
        typedFont: selectedFont.id,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, typedText, selectedFont]);

  const handleClear = () => {
    if (padRef.current) {
      padRef.current.clear();
      onChange({ signatureType: "drawn", dataUrl: null });
    }
  };

  const handleUndo = () => {
    if (!padRef.current) return;
    const data = padRef.current.toData();
    if (data.length > 0) {
      data.pop();
      padRef.current.fromData(data);
      onChange({
        signatureType: "drawn",
        dataUrl: padRef.current.isEmpty() ? null : padRef.current.toDataURL("image/png"),
      });
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    setUploadError(null);
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setUploadError("Solo se permiten imágenes PNG, JPEG o WebP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadError("La imagen supera el límite de 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      setUploadedPreview(dataUrl);
      onChange({ signatureType: "uploaded", dataUrl });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex rounded-lg border border-neutral-200 bg-neutral-50 p-1 dark:border-neutral-700 dark:bg-neutral-800">
        <button
          type="button"
          onClick={() => {
            setTab("drawn");
            onChange({ signatureType: "drawn", dataUrl: null });
          }}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium ${
            tab === "drawn"
              ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-900 dark:text-neutral-900"
              : "text-neutral-600 dark:text-neutral-300"
          }`}
        >
          <PenTool className="h-3.5 w-3.5" /> Dibujar
        </button>
        <button
          type="button"
          onClick={() => setTab("typed")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium ${
            tab === "typed"
              ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-900 dark:text-neutral-900"
              : "text-neutral-600 dark:text-neutral-300"
          }`}
        >
          <Type className="h-3.5 w-3.5" /> Escribir
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("uploaded");
            onChange({ signatureType: "uploaded", dataUrl: uploadedPreview });
          }}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium ${
            tab === "uploaded"
              ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-900 dark:text-neutral-900"
              : "text-neutral-600 dark:text-neutral-300"
          }`}
        >
          <Upload className="h-3.5 w-3.5" /> Subir imagen
        </button>
      </div>

      {tab === "drawn" && (
        <div className="space-y-2">
          <div className="overflow-hidden rounded-xl border-2 border-dashed border-neutral-300 bg-white">
            <canvas
              ref={canvasRef}
              className="h-40 w-full touch-none cursor-crosshair"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1 rounded border border-neutral-300 px-2.5 py-1 text-xs text-neutral-600 hover:bg-neutral-100"
            >
              <Undo2 className="h-3.5 w-3.5" /> Deshacer
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded border border-neutral-300 px-2.5 py-1 text-xs text-neutral-600 hover:bg-neutral-100"
            >
              <Eraser className="h-3.5 w-3.5" /> Borrar
            </button>
          </div>
        </div>
      )}

      {tab === "typed" && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="Escribe tu nombre completo..."
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-800"
          />
          <div className="flex gap-2">
            {TYPED_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFont(f)}
                className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                  selectedFont.id === f.id
                    ? "border-neutral-400 bg-neutral-100 text-neutral-900"
                    : "border-neutral-200 text-neutral-600"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex h-24 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4">
            <span
              className="text-3xl text-neutral-900 italic"
              style={{
                fontFamily:
                  selectedFont.id === "cursive"
                    ? "'Brush Script MT', 'Segoe Script', cursive"
                    : "Georgia, 'Times New Roman', serif",
              }}
            >
              {typedText || "Vista previa de firma"}
            </span>
          </div>
        </div>
      )}

      {tab === "uploaded" && (
        <div className="space-y-2">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-300 bg-white p-6 text-center hover:border-neutral-400">
            <Upload className="mb-2 h-6 w-6 text-neutral-400" />
            <span className="text-xs font-medium text-neutral-700">
              Selecciona una imagen de firma (PNG, JPEG o WebP, máx. 2 MB)
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
            />
          </label>
          {uploadError && <p className="text-xs text-neutral-900">{uploadError}</p>}
          {uploadedPreview && (
            <div className="flex h-28 items-center justify-center rounded-xl border border-neutral-200 bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={uploadedPreview}
                alt="Firma subida"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
