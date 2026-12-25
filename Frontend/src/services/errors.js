export class ServiceError extends Error {
  constructor(message, { status = 0, code = "" } = {}) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.code = code;
  }
}

export function errorStatus(error) {
  return error?.status || error?.response?.status || 0;
}

export function errorCode(error) {
  return error?.code || error?.response?.data?.code || "";
}

export function isUnauthorized(error) {
  return errorStatus(error) === 401;
}

export function isForbidden(error) {
  return errorStatus(error) === 403;
}
