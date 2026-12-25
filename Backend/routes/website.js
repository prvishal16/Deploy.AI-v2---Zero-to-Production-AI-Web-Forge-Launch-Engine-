import express from "express";
import { isAuthenticated } from "../middleware/auth.js";
import { aiIpLimiter, aiUserLimiter } from "../middleware/rateLimit.js";
import {
  changewebsite,
  DeleteWebsite,
  deploywebsite,
  DuplicateWebsite,
  GenerateData,
  getbyslug,
  getingallwebsite,
  GetVersion,
  GetWebsiteById,
  getPublicSite,
  ListVersions,
  RestoreVersion,
  SaveWebsite,
  unpublishWebsite,
} from "../controller/website.js";

const websiteRoutes = express.Router();

websiteRoutes.post("/generate", isAuthenticated, aiUserLimiter, aiIpLimiter, GenerateData);
websiteRoutes.post("/update/:id", isAuthenticated, aiUserLimiter, aiIpLimiter, changewebsite);

websiteRoutes.get("/getall", isAuthenticated, getingallwebsite);
websiteRoutes.get("/public/:slug", getPublicSite);
websiteRoutes.get("/getbyslug/:slug", getbyslug);

websiteRoutes.get("/getwebsite/:id", isAuthenticated, GetWebsiteById);
websiteRoutes.get("/:id/versions", isAuthenticated, ListVersions);
websiteRoutes.get("/:id/versions/:versionId", isAuthenticated, GetVersion);

websiteRoutes.put("/:id", isAuthenticated, SaveWebsite);
websiteRoutes.patch("/:id", isAuthenticated, SaveWebsite);
websiteRoutes.delete("/:id", isAuthenticated, DeleteWebsite);
websiteRoutes.post("/:id/duplicate", isAuthenticated, DuplicateWebsite);
websiteRoutes.post("/:id/restore", isAuthenticated, RestoreVersion);
websiteRoutes.post("/:id/deploy", isAuthenticated, deploywebsite);
websiteRoutes.post("/:id/unpublish", isAuthenticated, unpublishWebsite);
websiteRoutes.get("/deploy/:id", isAuthenticated, deploywebsite);

export default websiteRoutes;
