// @ts-ignore
import pkg from "../dist/server.cjs";
const { createApp } = pkg;

const appPromise = createApp();

export default async (req, res) => {
  const app = await appPromise;
  return app(req, res);
};
