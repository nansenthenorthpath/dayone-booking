import { type FieldPath, type FieldValues, type UseFormSetError } from 'react-hook-form';
import { type ApiError } from '../api/errors';

export function applyServerErrors<T extends FieldValues>(
  error: ApiError,
  setError: UseFormSetError<T>,
  fieldMap: Record<string, FieldPath<T>> = {},
): boolean {
  const issues = error.details;
  // Server field names are free-form strings, RHF wants the form's own path type.
  issues.forEach((issue) =>
    setError((fieldMap[issue.field] ?? issue.field) as FieldPath<T>, { type: 'server', message: issue.messages[0] }),
  );
  return issues.length > 0;
}
