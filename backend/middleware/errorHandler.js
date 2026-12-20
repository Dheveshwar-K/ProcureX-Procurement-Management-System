const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";

  if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(", ");
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid identifier format for ${err.path || "resource"}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {}).join(", ");
    message = `Duplicate record detected${fields ? ` (${fields})` : ""}.`;
  } else if (err.name === "MulterError") {
    statusCode = 400;
    message = err.message || "File upload error";
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};

export default errorHandler;
