import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodSchema } from 'zod';
import { ValidationError, type ValidationIssue } from '../errors/ValidationError.ts';
import { resolveValidationCode, type ValidationCodes } from '../validators/validationCodes.ts';

export type { ValidationCodes };

export type RequestSource = 'body' | 'query' | 'params';

export function validate(
  schema: ZodSchema,
  source: RequestSource,
  codes?: ValidationCodes,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const issues: ValidationIssue[] = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      const code = resolveValidationCode(result.error.issues, codes);
      return next(new ValidationError(issues, code, codes?.messages?.[code]));
    }

    const validated = (res.locals.validated ?? {}) as Record<RequestSource, unknown>;
    validated[source] = result.data;
    res.locals.validated = validated;
    return next();
  };
}

/** Mengambil data hasil validasi di controller. */
export function getValidated<T>(res: Response, source: RequestSource): T {
  const validated = (res.locals.validated ?? {}) as Record<RequestSource, unknown>;
  return validated[source] as T;
}
