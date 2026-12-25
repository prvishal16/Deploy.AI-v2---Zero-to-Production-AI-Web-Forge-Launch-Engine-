import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 4102;
const app = createApp();

app.listen(port, () => {
  console.log(`stacks-bookmarks-api listening on http://localhost:${port}`);
});
