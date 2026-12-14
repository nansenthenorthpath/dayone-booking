import { createConfig } from '@task-manager/config/eslint';

export default createConfig({ ignores: ['apps/web/src/api/schema.d.ts', 'apps/api/prisma/**'] });
