import express from "express";
import { trackEvent, hasActivity, getRecommendations, getPublicRecommendations } from "../controllers/behaviourController.js";
import { protectedRoute } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Public — guest cũng cần recommendations (fallback popular)
router.get("/recommendations/public", getPublicRecommendations);

// Protected — cần login để track + nhận personalised recommendations
router.post("/track",             protectedRoute, trackEvent);
router.get("/has-activity",       protectedRoute, hasActivity);
router.get("/recommendations",    protectedRoute, getRecommendations);

export default router;
