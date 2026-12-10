/**
 * Validates req[source] against a zod schema and replaces it with the parsed value.
 * Usage: router.post("/", validate(createSchema), handler)
 */
export const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const parsed = schema.parse(req[source]);
    if (source === "query") req.validatedQuery = parsed;
    else req[source] = parsed;
    next();
  };
