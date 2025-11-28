export const catchAsync = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch((err) => next(err));
};

/**
 * Global error handler middleware
 */
export const errorHandler = (err, req, res, next) => {
  // Log error for debugging
  console.error('Error:', err);

  // Default error
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Handle specific error types
  if (err.name === 'ValidationError' || err.name === 'ZodError') {
    statusCode = 400;
    message = err.message || 'Validation error';
  }

  if (err.name === 'UnauthorizedError' || err.message.includes('token')) {
    statusCode = 401;
    message = 'Unauthorized';
  }

  // Prisma errors
  if (err.code === 'P2002') {
    statusCode = 409;
    message = 'Duplicate entry';
  }

  // Handle errors based on message content
  const lowerCaseMessage = message.toLowerCase();
  if (lowerCaseMessage.includes('not found')) {
    statusCode = 404;
  } else if (
    lowerCaseMessage.includes('forbidden') ||
    lowerCaseMessage.includes('permission') ||
    lowerCaseMessage.includes('access')
  ) {
    statusCode = 403;
  } else if (lowerCaseMessage.includes('already exists')) {
    statusCode = 409;
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
};
