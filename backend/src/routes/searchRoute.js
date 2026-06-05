import express from "express";
import { productsIndex } from "../libs/meili.js";

const router = express.Router();

/**
 * POST /api/search
 * Proxy search request tới Meilisearch nội bộ.
 * Frontend không bao giờ gọi thẳng localhost:7700 để tránh CORS/Private Network Access block.
 */
router.post("/", async (req, res) => {
  try {
    const { q = "", limit = 12 } = req.body;

    if (!q.trim()) {
      return res.json({ hits: [] });
    }

    const index = productsIndex();
    const result = await index.search(q, {
      limit,
      attributesToHighlight: ["name"],
      attributesToCrop: ["description"],
    });

    res.json(result);
  } catch (err) {
    console.error("[search] Meilisearch error:", err.message);
    res.status(502).json({ message: "Search service unavailable" });
  }
});

export default router;