import { BOOKING_RULES, clockToMinutes } from '@task-manager/shared';
import { AppException } from '../common/errors/app.exception';
import { WorkingHoursDto } from './dto/resource.dto';

export function parseWorkingHours(hours: WorkingHoursDto): { workStartMinute: number; workEndMinute: number } {
  const workStartMinute = clockToMinutes(hours.start);
  const workEndMinute = clockToMinutes(hours.end);
  const step = BOOKING_RULES.stepMinutes;
  if (workStartMinute >= workEndMinute) {
    throw AppException.badRequest('VALIDATION_FAILED', 'Working hours start must be before end');
  }
  if (workStartMinute % step !== 0 || workEndMinute % step !== 0) {
    throw AppException.badRequest('VALIDATION_FAILED', `Working hours must be multiples of ${step} minutes`);
  }
  return { workStartMinute, workEndMinute };
}
