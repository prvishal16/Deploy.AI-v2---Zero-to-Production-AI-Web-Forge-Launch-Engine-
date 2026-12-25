import express from "express";
import { isAuthenticated, optionalAuth } from "../middleware/auth.js";
import {
  downloadTemplate,
  getTemplate,
  listTemplates,
  templateArtifact,
} from "../controller/templates.js";

const templateRoutes = express.Router();

templateRoutes.get("/", optionalAuth, listTemplates);
templateRoutes.get("/:id", optionalAuth, getTemplate);
templateRoutes.get("/:id/download", isAuthenticated, downloadTemplate);
templateRoutes.get("/:id/artifact/:kind", optionalAuth, templateArtifact);

export default templateRoutes;
