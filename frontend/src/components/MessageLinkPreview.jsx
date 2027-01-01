
import { useEffect, useState } from "react";
import { getLinkPreview } from "../services/linkPreviewService";

// Store previews for 30 minutes.
const previewCache = new Map();
const previewRequests = new Map();

const CACHE_DURATION = 30 * 60 * 1000;

const fetchCachedPreview = async (url) => {
  const cached = previewCache.get(url);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // Reuse an existing request for the same URL.
  if (previewRequests.has(url)) {
    return previewRequests.get(url);
  }

  const request = getLinkPreview(url)
    .then((data) => {
      previewCache.set(url, {
        data,
        expiresAt: Date.now() + CACHE_DURATION,
      });

      return data;
    })
    .finally(() => {
      previewRequests.delete(url);
    });

  previewRequests.set(url, request);

  return request;
};

const MessageLinkPreview = ({ text }) => {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const urlMatch = text?.match(/https?:\/\/[^\s]+/i);

  const url = (() => {
  if (!urlMatch) return null;

  const cleanedUrl = urlMatch[0].replace(/[.,!?;:)]+$/, "");

  try {
    return new URL(cleanedUrl).href;
  } catch {
    return null;
  }
})();
console.log("Normalized preview URL:", url);

  useEffect(() => {
    if (!url) return;

    let active = true;

    const fetchPreview = async () => {
      try {
        setLoading(true);

        const data = await fetchCachedPreview(url);

        if (active) {
          setPreview(data);
        }
      } catch (error) {
        console.error("Link preview failed:", error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    setPreview(null);
    fetchPreview();

    return () => {
      active = false;
    };
  }, [url]);

  if (!url) return null;

  if (loading) {
    return (
      <div className="link-preview-loading">
        Loading link preview...
      </div>
    );
  }

  if (!preview) return null;

  const safeImage = (() => {
    try {
      const imageUrl = new URL(preview.image);

      return imageUrl.protocol === "https:"
        ? imageUrl.href
        : null;
    } catch {
      return null;
    }
  })();

  return (
    <a
      href={preview.url}
      target="_blank"
      rel="noopener noreferrer"
      className="message-link-preview"
    >
      {safeImage && (
        <img
          src={safeImage}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      )}

      <div className="message-link-preview-content">
        <strong>
          {preview.title || preview.siteName || url}
        </strong>

        {preview.description && (
          <p>{preview.description}</p>
        )}

        <small>{preview.siteName || url}</small>
      </div>
    </a>
  );
};

export default MessageLinkPreview;
