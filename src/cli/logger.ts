export const logger = {
  info(msg: string): void {
    console.log(`[pas] ${msg}`);
  },
  warn(msg: string): void {
    console.warn(`[pas:warn] ${msg}`);
  },
  error(msg: string): void {
    console.error(`[pas:error] ${msg}`);
  },
};
