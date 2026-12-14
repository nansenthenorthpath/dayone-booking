import type { ResourceType } from '@task-manager/shared';
import { DoorOpen, type LucideIcon, Monitor, Package } from 'lucide-react';
import { cn } from '../lib/cn';

const ICONS: Record<ResourceType, LucideIcon> = {
  ROOM: DoorOpen,
  DESK: Monitor,
  EQUIPMENT: Package,
};

export function ResourceTypeIcon({ type, className }: { type: ResourceType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon className={cn('size-4 shrink-0', className)} strokeWidth={1.75} aria-hidden />;
}
