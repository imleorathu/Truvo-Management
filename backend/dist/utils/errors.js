export class AppError extends Error {
    statusCode;
    code;
    details;
    constructor(statusCode, code, message, details) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}
export class UnauthorizedError extends AppError {
    constructor(message = "Authentication required") {
        super(401, "UNAUTHORIZED", message);
    }
}
export class ForbiddenError extends AppError {
    constructor(message = "Insufficient permissions") {
        super(403, "FORBIDDEN", message);
    }
}
export class NotFoundError extends AppError {
    constructor(message = "Resource not found") {
        super(404, "NOT_FOUND", message);
    }
}
export class ValidationError extends AppError {
    constructor(message = "Invalid request payload", details) {
        super(400, "VALIDATION_ERROR", message, details);
    }
}
export class ConflictError extends AppError {
    constructor(message = "Resource conflict") {
        super(409, "CONFLICT", message);
    }
}
//# sourceMappingURL=errors.js.map