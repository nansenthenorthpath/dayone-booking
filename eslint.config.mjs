import { createConfig } from '@task-manager/config/eslint';

const web = 'apps/web/src';
const features = ['admin', 'auth', 'bookings', 'resources'];

const featureZones = features.map((feature) => ({
  target: `${web}/features/${feature}`,
  from: `${web}/features`,
  except: [`./${feature}`, ...features.filter((other) => other !== feature).map((other) => `./${other}/index.ts`)],
  message: 'Import another feature only through its index.ts.',
}));

export default [
  ...createConfig({ ignores: ['packages/api-types/src/schema.d.ts', 'apps/api/prisma/**'] }),
  {
    files: [`${web}/**/*.{ts,tsx}`],
    rules: {
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            { target: `${web}/shared`, from: `${web}/features`, message: 'shared must not depend on features.' },
            { target: `${web}/shared`, from: `${web}/app`, message: 'shared must not depend on the app shell.' },
            { target: `${web}/features`, from: `${web}/app`, message: 'features must not depend on the app shell.' },
            ...featureZones,
          ],
        },
      ],
    },
  },
];
