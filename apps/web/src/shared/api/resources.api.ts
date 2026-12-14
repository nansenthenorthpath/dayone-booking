import type { Availability, CreateResourceBody, Resource, ResourceListQuery, UpdateResourceBody } from '@task-manager/api-types';
import { http } from './http';

export const resourcesApi = {
  list: async (params: ResourceListQuery) => (await http.get<Resource[]>('/resources', { params })).data,
  get: async (id: string) => (await http.get<Resource>(`/resources/${id}`)).data,
  availability: async (id: string, date: string) =>
    (await http.get<Availability>(`/resources/${id}/availability`, { params: { date } })).data,
  create: async (body: CreateResourceBody) => (await http.post<Resource>('/resources', body)).data,
  update: async (id: string, body: UpdateResourceBody) => (await http.patch<Resource>(`/resources/${id}`, body)).data,
};
