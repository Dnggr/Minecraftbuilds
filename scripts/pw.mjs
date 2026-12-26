// The browser may be installed with the project or with the machine; look in both places.
import { createRequire } from 'node:module';
export const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright');
