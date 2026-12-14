import { forwardRef, type SelectHTMLAttributes, useMemo } from 'react';
import { cn } from '../lib/cn';
import { timezoneGroups } from '../lib/timezones';
import { inputClass } from './Field';

export const TimezoneSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function TimezoneSelect(
  { className, ...props },
  ref,
) {
  const groups = useMemo(() => timezoneGroups(typeof props.value === 'string' ? [props.value] : []), [props.value]);
  return (
    <select ref={ref} className={cn(inputClass, className)} {...props}>
      {groups.map((group) => (
        <optgroup key={group.region} label={group.region}>
          {group.zones.map((zone) => (
            <option key={zone.value} value={zone.value}>
              {zone.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
});
