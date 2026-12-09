/** Settings of the website embed and the code generated from them. */
export type EmbedHeightMode = "fixed" | "auto";
export type EmbedUnit = "%" | "px";

export type EmbedConfig = {
  width: number;
  widthUnit: EmbedUnit;
  heightMode: EmbedHeightMode;
  height: number;
  rounded: boolean;
};

export const DEFAULT_EMBED: EmbedConfig = {
  width: 100,
  widthUnit: "%",
  heightMode: "auto",
  height: 600,
  rounded: true,
};

/** Message the embedded survey posts to its parent page so the iframe can follow its height. */
export const EMBED_RESIZE_MESSAGE = "questella:resize";

export function embedSrc(shareUrl: string, config: EmbedConfig): string {
  const flag = config.heightMode === "auto" ? "embed=auto" : "embed=1";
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

/** The snippet to paste. With automatic height a tiny script resizes the frame as the survey grows. */
export function buildEmbedSnippet(shareUrl: string, config: EmbedConfig, frameId: string): string {
  const iframe = `<iframe id="${frameId}" src="${embedSrc(shareUrl, config)}" style="${embedStyle(config)}" title="Encuesta" loading="lazy"></iframe>`;
  if (config.heightMode === "fixed") return iframe;
  const script = `<script>window.addEventListener("message",function(e){var f=document.getElementById("${frameId}");if(f&&e.source===f.contentWindow&&e.data&&e.data.type==="${EMBED_RESIZE_MESSAGE}"){f.style.height=e.data.height+"px"}});</script>`;
  return `${iframe}\n${script}`;
}
