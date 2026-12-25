export function notFound(req, res) {
  res.status(404).json({ message: "Not found", success: false });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body.", success: false });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large.", success: false });
  }
  if (err?.name === "CorsError") {
    return res.status(403).json({ message: "This origin is not allowed to call the API.", success: false });
  }
  if (err?.name === "CastError") {
    return res.status(404).json({ message: "Not found", success: false });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ message: "That already exists.", success: false });
  }

  const status = Number(err?.status) || 500;
  if (status >= 500) {
    console.error("Unhandled API error:", err?.message || err);
  }
  return res.status(status).json({
    message: status >= 500 ? "Something went wrong on our side. Please try again." : err.message,
    success: false,
    ...(err?.code && typeof err.code === "string" ? { code: err.code } : {}),
  });
}
