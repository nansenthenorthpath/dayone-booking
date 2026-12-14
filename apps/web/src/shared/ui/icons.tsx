import type { ResourceType } from '@task-manager/shared';
import { type ReactNode } from 'react';

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const RoomIcon = () => (
  <Icon>
    <path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16" />
    <path d="M2 21h20M15 12h.01" />
  </Icon>
);

export const DeskIcon = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="11" rx="1.5" />
    <path d="M8 20h8M12 15v5" />
  </Icon>
);

export const EquipmentIcon = () => (
  <Icon>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <circle cx="12" cy="13.5" r="3.5" />
    <path d="M8 7l1.5-3h5L16 7" />
  </Icon>
);

export const PeopleIcon = () => (
  <Icon size={16}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
  </Icon>
);

export const ClockIcon = () => (
  <Icon size={16}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);

export const MenuIcon = () => (
  <Icon>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);

const TYPE_ICONS: Record<ResourceType, () => ReactNode> = { ROOM: RoomIcon, DESK: DeskIcon, EQUIPMENT: EquipmentIcon };

export function ResourceTypeIcon({ type }: { type: ResourceType }) {
  const TypeIcon = TYPE_ICONS[type];
  return (
    <span className="type-icon">
      <TypeIcon />
    </span>
  );
}
