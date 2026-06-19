/**
 * ProductDescription – layout tối kiểu Apple product page.
 */

const DARK_BG = "#000";

const headingStyle = {
  fontSize: "clamp(1.05rem, 1.7vw, 1.55rem)",
  fontWeight: 600,
  lineHeight: 1.3,
  color: "#ffffff",
  textAlign: "center",
  display: "-webkit-box",
  WebkitLineClamp: 3,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
};

const captionStyle = {
  fontSize: "0.72rem",
  color: "#6b7280",
  textAlign: "center",
  padding: "4px 10px 6px",
};

function collectImages(blocks, startIdx) {
  const imgs = [];
  let j = startIdx;
  while (j < blocks.length && blocks[j].type === "image") { imgs.push(blocks[j]); j++; }
  return { imgs, nextIdx: j };
}

function TileImages({ imgs }) {
  if (imgs.length === 1) {
    return (
      <div className="w-full h-full overflow-hidden flex flex-col">
        <img
          src={imgs[0].content} alt={imgs[0].alt || ""}
          className="w-full flex-1 object-cover block"
          style={{ minHeight: 0 }}
          onError={(e) => { e.target.src = "/placeholder.png"; }}
        />
        {imgs[0].caption && <p style={captionStyle}>{imgs[0].caption}</p>}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-0.5 h-full">
      {imgs.map((img, idx) => (
        <div key={idx} className="overflow-hidden flex flex-col">
          <img
            src={img.content} alt={img.alt || ""}
            className="w-full flex-1 object-cover block"
            style={{ minHeight: 0 }}
            onError={(e) => { e.target.src = "/placeholder.png"; }}
          />
          {img.caption && <p style={captionStyle}>{img.caption}</p>}
        </div>
      ))}
    </div>
  );
}

function Tile({ heading, subtext, imgs }) {
  const hasText = heading || subtext;
  const hasImgs = imgs && imgs.length > 0;

  return (
    <div
      className="rounded-xl overflow-hidden relative w-full"
      style={{ background: DARK_BG, height: 570 }}
    >
      {hasImgs && (
        <div className="absolute inset-0">
          <TileImages imgs={imgs} />
        </div>
      )}

      {hasImgs && hasText && (
        <div
          className="absolute inset-x-0 top-0"
          style={{
            height: "55%",
            background: "linear-gradient(to bottom, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.3) 60%, rgba(0,0,0,0) 100%)",
            pointerEvents: "none",
          }}
        />
      )}

      {hasText && (
        <div
          className="absolute inset-x-0 top-0 flex flex-col items-center gap-1.5 px-16 pt-10"
          style={{ pointerEvents: "none" }}
        >
          {heading && <h2 style={headingStyle}>{heading}</h2>}
          {subtext && (
            <p
              className="text-xs leading-relaxed text-center"
              style={{
                color: "#9ca3af",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {subtext}
            </p>
          )}
        </div>
      )}

      {hasText && !hasImgs && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6">
          {heading && <h2 style={headingStyle}>{heading}</h2>}
          {subtext && (
            <p className="text-sm leading-relaxed text-center" style={{ color: "#9ca3af" }}>
              {subtext}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const ProductDescription = ({ blocks = [] }) => {
  if (!blocks.length) return null;

  const tiles = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];

    if (block.type === "heading") {
      const next = blocks[i + 1];

      if (next?.type === "image") {
        const { imgs, nextIdx } = collectImages(blocks, i + 1);
        let subtext = null;
        let endIdx = nextIdx;
        if (blocks[nextIdx]?.type === "paragraph") {
          subtext = blocks[nextIdx].content;
          endIdx = nextIdx + 1;
        }
        tiles.push({ heading: block.content, subtext, imgs });
        i = endIdx;

      } else if (next?.type === "paragraph") {
        tiles.push({ heading: block.content, subtext: next.content, imgs: [] });
        i += 2;

      } else {
        tiles.push({ heading: block.content, subtext: null, imgs: [] });
        i++;
      }

    } else if (block.type === "image") {
      const { imgs, nextIdx } = collectImages(blocks, i);
      tiles.push({ heading: null, subtext: null, imgs });
      i = nextIdx;

    } else if (block.type === "paragraph") {
      tiles.push({ heading: null, subtext: block.content, imgs: [] });
      i++;

    } else {
      i++;
    }
  }

  const rows = [];
  for (let r = 0; r < tiles.length; r += 2) {
    const a = tiles[r];
    const b = tiles[r + 1];
    const isLastOdd = !b;

    rows.push(
      <div
        key={r}
        className={`grid gap-5 w-full ${isLastOdd ? "grid-cols-1" : "grid-cols-2"}`}
      >
        <Tile {...a} />
        {b && <Tile {...b} />}
      </div>
    );
  }

  return (
    <div className="rounded-xl py-24 px-20 flex flex-col gap-6" style={{ background: "#2c2c2e" }}>
      {rows}
    </div>
  );
};

export default ProductDescription;