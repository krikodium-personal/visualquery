"use client";

import { useEffect } from "react";
import { EMBED_RESIZE_MESSAGE } from "@/lib/embed";

/** Inside an embedded survey: tells the parent page how tall the content is. */
export function EmbedHeightReporter() {
  useEffect(() => {
    if (window.parent === window) return;
    // The body always fills the frame, so measure the survey's own wrapper instead.
    const root = document.querySelector("[data-embed-root]");
    if (!root) return;
    let last = 0;
    const send = () => {
      const height = Math.ceil(root.getBoundingClientRect().height);
      if (height === last) return;
      last = height;
      window.parent.postMessage({ type: EMBED_RESIZE_MESSAGE, height }, "*");
    };
    send();
    const observer = new ResizeObserver(send);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  return null;
}
