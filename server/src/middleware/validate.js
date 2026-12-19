export function validate(schema, source = 'body') {
  return function validateRequest(req, _res, next) {
    const parsed = schema.parse(req[source]);
    req[source] = parsed;
    next();
  };
}
