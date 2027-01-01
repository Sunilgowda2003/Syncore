
import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export default function PdfThumbnail({ fileUrl, filename }) {
  const canvasRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let loadingTask = null;
    let renderTask = null;

    const renderPreview = async () => {
      try {
        setLoading(true);
        setError(false);

        loadingTask = pdfjsLib.getDocument({
          url: fileUrl,
        });

        const pdfDocument = await loadingTask.promise;

        if (cancelled) return;

        const page = await pdfDocument.getPage(1);
        const viewport = page.getViewport({ scale: 1.2 });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const context = canvas.getContext("2d");

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        renderTask = page.render({
          canvasContext: context,
          viewport,
        });

        await renderTask.promise;

        if (!cancelled) setLoading(false);
      } catch (err) {
        if (cancelled) return;

        console.error("PDF thumbnail rendering failed:", err);
        setError(true);
        setLoading(false);
      }
    };

    renderPreview();

    return () => {
      cancelled = true;

      if (renderTask) {
        renderTask.cancel();
      }

      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [fileUrl]);

  return (
    <div className="pdf-thumbnail">
      {loading && !error && (
        <div className="pdf-thumbnail-state">
          Loading PDF preview...
        </div>
      )}

      {error && (
        <div className="pdf-thumbnail-state">
          PDF preview unavailable
        </div>
      )}

      <canvas
        ref={canvasRef}
        aria-label={`Preview of ${filename}`}
        style={{
          display: loading || error ? "none" : "block",
        }}
      />
    </div>
  );
}
