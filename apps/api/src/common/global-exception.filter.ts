import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { ApiResponse } from "@ternak-akun/contracts";
import crypto from "node:crypto";
import type { Request, Response } from "express";

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const existingId = request.headers["x-request-id"];
    const requestId =
      typeof existingId === "string" && existingId.trim().length > 0
        ? existingId.trim()
        : crypto.randomUUID();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = "INTERNAL_SERVER_ERROR";
    let message = "An unexpected internal error occurred";
    let details: unknown = undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === "string") {
        message = exceptionResponse;
        code = HttpStatus[statusCode] ?? "HTTP_ERROR";
      } else if (typeof exceptionResponse === "object" && exceptionResponse !== null) {
        const body = exceptionResponse as Record<string, unknown>;
        message =
          typeof body.message === "string"
            ? body.message
            : Array.isArray(body.message)
              ? body.message.join("; ")
              : exception.message;
        code = typeof body.code === "string" ? body.code : (HttpStatus[statusCode] ?? "HTTP_ERROR");
        details = body.details;
      }
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled error on ${request.method} ${request.url}: ${exception.message}`);
    }

    const payload: ApiResponse<null> = {
      success: false,
      data: null,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    };

    response.setHeader("x-request-id", requestId);
    response.status(statusCode).json(payload);
  }
}
