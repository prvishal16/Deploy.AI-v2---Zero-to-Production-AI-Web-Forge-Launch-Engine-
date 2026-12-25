import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 4104;
const app = createApp();

app.listen(port, () => {
  console.log(`granthalaya-library-api listening on http://localhost:${port}`);
});
