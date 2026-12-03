/**
 * Shared domain code (validation schemas, API types, Nigeria locations, helpers).
 * The same files live in suk-api, suk-web and suk-admin: when you change one, copy the
 * change to the other two repos so validation and types stay identical.
 */
export * from './constants/locations';
export * from './constants/plans';
export * from './schemas/index';
export * from './types/index';
export * from './utils/index';
