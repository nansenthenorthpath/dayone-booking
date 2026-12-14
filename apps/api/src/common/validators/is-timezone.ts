import { isValidTimezone } from '@task-manager/shared';
import { registerDecorator, ValidationOptions } from 'class-validator';

export function IsTimezone(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isTimezone',
      target: target.constructor,
      propertyName,
      options: { message: 'timezone must be a valid IANA time zone, e.g. Europe/Kyiv', ...options },
      validator: { validate: (value: unknown) => typeof value === 'string' && isValidTimezone(value) },
    });
}
