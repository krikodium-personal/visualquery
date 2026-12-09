/** Settings of the website embed and the code generated from them. */
export type EmbedMode = "standard" | "popup" | "slider" | "popover" | "email";
export type EmbedHeightMode = "fixed" | "auto";
export type EmbedUnit = "%" | "px";
export type EmbedPopupSize = "small" | "medium" | "large";
export type EmbedSide = "left" | "right";
export type EmbedIcon = "chat" | "clipboard" | "star" | "pencil" | "thumbs" | "heart" | "help";

export const EMBED_ICONS: EmbedIcon[] = ["chat", "clipboard", "star", "pencil", "thumbs", "heart", "help"];

export type EmbedConfig = {
  mode: EmbedMode;
  // standard
  width: number;
  widthUnit: EmbedUnit;
  heightMode: EmbedHeightMode;
  height: number;
  rounded: boolean;
  // popup, slider and bubble
  buttonText: string;
  buttonColor: string;
  buttonRadius: number;
  popupSize: EmbedPopupSize;
  side: EmbedSide;
  // bubble
  bubbleText: string;
  bubbleIcon: EmbedIcon;
};

export const DEFAULT_EMBED: EmbedConfig = {
  mode: "standard",
  width: 100,
  widthUnit: "%",
  heightMode: "auto",
  height: 600,
  rounded: true,
  buttonText: "Responder la encuesta",
  buttonColor: "#2563eb",
  buttonRadius: 10,
  popupSize: "large",
  side: "right",
  bubbleText: "",
  bubbleIcon: "chat",
};

/** Message the embedded survey posts to its parent page so the iframe can follow its height. */
export const EMBED_RESIZE_MESSAGE = "questella:resize";

export function embedSrc(shareUrl: string, config: EmbedConfig): string {
  const flag = config.mode === "standard" && config.heightMode === "auto" ? "embed=auto" : "embed=1";
  return `${shareUrl}${shareUrl.includes("?") ? "&" : "?"}${flag}`;
}

export function embedStyle(config: EmbedConfig): string {
  const width = `${Math.max(1, Math.round(config.width))}${config.widthUnit}`;
  const parts = [`width:${width}`, "max-width:100%", "border:0"];
  if (config.rounded) parts.push("border-radius:12px");
  if (config.heightMode === "fixed") parts.push(`height:${Math.max(200, Math.round(config.height))}px`);
  else parts.push("height:600px");
  return parts.join(";");
}

const escapeAttribute = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The snippet to paste. The standard mode is an iframe (plus a tiny resize script when the height is
 * automatic); the other modes load our launcher script, which draws the button or bubble.
 */
export function buildEmbedSnippet(
  shareUrl: string,
  config: EmbedConfig,
  frameId: string,
  origin: string,
): string {
  if (config.mode !== "standard") {
    const attributes = [
      `src="${origin}/embed.js"`,
      `data-url="${escapeAttribute(shareUrl)}"`,
      `data-mode="${config.mode}"`,
      `data-color="${escapeAttribute(config.buttonColor)}"`,
    ];
    if (config.mode !== "popover") {
      attributes.push(`data-text="${escapeAttribute(config.buttonText)}"`);
      attributes.push(`data-radius="${Math.round(config.buttonRadius)}"`);
    } else {
      if (config.bubbleText.trim()) attributes.push(`data-text="${escapeAttribute(config.bubbleText.trim())}"`);
      attributes.push(`data-icon="${config.bubbleIcon}"`);
    }
    if (config.mode === "popup") attributes.push(`data-size="${config.popupSize}"`);
    if (config.mode !== "popup") attributes.push(`data-position="${config.side}"`);
    return `<script ${attributes.join(" ")} async></script>`;
  }
  const iframe = `<iframe id="${frameId}" src="${embedSrc(shareUrl, config)}" style="${embedStyle(config)}" title="Encuesta" loading="lazy"></iframe>`;
  if (config.heightMode === "fixed") return iframe;
  const script = `<script>window.addEventListener("message",function(e){var f=document.getElementById("${frameId}");if(f&&e.source===f.contentWindow&&e.data&&e.data.type==="${EMBED_RESIZE_MESSAGE}"){f.style.height=e.data.height+"px"}});</script>`;
  return `${iframe}\n${script}`;
}
