import { createConfig } from '@task-manager/config/eslint';

export default createConfig({ ignores: ['packages/api-types/src/schema.d.ts', 'apps/api/prisma/**'] });
