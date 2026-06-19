import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

async function errorHandler(app: FastifyInstance) {
  app.setErrorHandler((error: any, request, reply) => {
    const statusCode = error.statusCode ?? 500;
    const code = statusCode === 500 ? "INTERNAL_ERROR" : error.code ?? "INTERNAL_ERROR";
    const message = statusCode === 500 ? "An unexpected error occurred" : error.message;

    if (statusCode === 500) {
      request.log.error(error);
    } else {
      request.log.warn(error);
    }

    reply.status(statusCode).send({
      error: {
        code,
        message,
      },
    });
  });
}

export const errorHandlerPlugin = fp(errorHandler);
