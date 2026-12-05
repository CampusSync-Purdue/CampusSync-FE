/**
 * Joins class names, dropping anything falsy.
 *
 * Deliberately small: components here compose a handful of conditional
 * classes, which does not justify a dependency.
 */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}
