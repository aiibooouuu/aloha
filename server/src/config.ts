
import 'dotenv/config';

const getNumber = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0
    ? parsed
    : fallback;
};

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',

  port: getNumber(process.env.PORT, 3000),

  host: process.env.HOST ?? '0.0.0.0',

  databaseUrl: process.env.DATABASE_URL ?? '',
};
