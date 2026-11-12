import DOMPurify from "isomorphic-dompurify";

const previewConfig = {
  ALLOWED_TAGS: [
    "p",
    "br",
    "strong",
    "em",
    "u",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "blockquote",
    "div",
    "span",
  ],
  ALLOWED_ATTR: ["href", "src", "alt", "title", "class", "target"],
  ALLOW_DATA_ATTR: false,
};

export function sanitizeHtml(html: string | null | undefined): string {
  return html ? DOMPurify.sanitize(html, previewConfig) : "";
}

const articleConfig = {
  ...previewConfig,
  ALLOWED_TAGS: [
    ...previewConfig.ALLOWED_TAGS,
    "b", "i", "s", "del", "sub", "sup", "hr", "pre", "code",
    "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td",
    "figure", "figcaption", "video", "source",
  ],
  ADD_ATTR: (attribute: string, tag: string) => {
    const attributes: Record<string, string[]> = {
      img: ["width", "height"],
      video: ["controls", "width", "height", "poster", "preload", "playsinline"],
      source: ["type"],
      th: ["colspan", "rowspan", "scope"],
      td: ["colspan", "rowspan"],
      ol: ["start", "reversed", "type"],
      li: ["value"],
      a: ["rel"],
    };
    return attributes[tag]?.includes(attribute) ?? false;
  },
};

// Only numeric text sizes are supported; CSS functions, variables and other
// declarations cannot pass through this allowlist.
function sanitizeFontSize(value: string): string | undefined {
  const match = /^(\d+(?:\.\d+)?|\.\d+)(px|pt|em|rem|%)$/.exec(value);
  if (!match) return undefined;

  const size = Number(match[1]);
  const unit = match[2];
  const limits: Record<string, [number, number]> = {
    px: [8, 200],
    pt: [6, 150],
    em: [0.5, 6],
    rem: [0.5, 6],
    "%": [50, 600],
  };
  const [min, max] = limits[unit];
  return size >= min && size <= max ? `${size}${unit}` : undefined;
}

/** Full articles have richer formatting; card previews retain their existing policy. */
export function sanitizeArticleHtml(html: string | null | undefined): string {
  if (!html) return "";

  // Parse into a detached DOM, then rebuild only explicitly allowed formatting.
  const body = DOMPurify.sanitize(html, {
    ...articleConfig,
    ALLOWED_ATTR: [...articleConfig.ALLOWED_ATTR, "style"],
    RETURN_DOM: true,
  }) as HTMLElement;

  for (const element of body.querySelectorAll("*")) {
    const allowedAlignments = ["left", "center", "right", "justify"];
    const alignment = (element as HTMLElement).style.textAlign ||
      allowedAlignments.find((value) => element.classList.contains(`article-align-${value}`));
    const fontSize = sanitizeFontSize((element as HTMLElement).style.fontSize);
    element.removeAttribute("style");
    if (fontSize) {
      (element as HTMLElement).style.fontSize = fontSize;
    }
    // CMS classes must not activate arbitrary site utilities.
    element.removeAttribute("class");
    if (alignment && allowedAlignments.includes(alignment)) {
      element.setAttribute("class", `article-align-${alignment}`);
    }
    if (element.tagName === "VIDEO" || element.tagName === "SOURCE") {
      for (const attribute of ["src", "poster"]) {
        const value = element.getAttribute(attribute);
        if (value === null) continue;
        try {
          const url = new URL(value, "https://article.invalid");
          if (!["https:", "http:"].includes(url.protocol)) {
            element.removeAttribute(attribute);
          }
        } catch {
          element.removeAttribute(attribute);
        }
      }
    }
    if (element.tagName === "VIDEO") {
      element.setAttribute("controls", "");
      element.setAttribute("playsinline", "");
      element.setAttribute("preload", "metadata");
    }
    if (element.tagName === "A") {
      if (element.getAttribute("target") === "_blank") {
        element.setAttribute("rel", "noopener noreferrer");
      } else {
        element.removeAttribute("target");
        element.removeAttribute("rel");
      }
    }
  }

  // Every original style was removed above; only validated font-size remains.
  return DOMPurify.sanitize(body.innerHTML, {
    ...articleConfig,
    ALLOWED_ATTR: [...articleConfig.ALLOWED_ATTR, "style"],
  });
}
