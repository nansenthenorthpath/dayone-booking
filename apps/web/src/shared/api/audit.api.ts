import type { AuditPage } from '@task-manager/api-types';
import { http } from './http';

export const auditApi = {
  list: async (params: { limit: number; cursor?: string }) => (await http.get<AuditPage>('/audit', { params })).data,
};
