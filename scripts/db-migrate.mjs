import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const { Client } = pg;

function getDbUrl() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.error(
      "Missing SUPABASE_DB_URL in .env.local (use your Supabase Postgres Session Pooler URI)."
    );
    process.exit(1);
  }
  return url;
}

async function main() {
  const mode = process.argv[2] ?? "migrate";
  const dbUrl = getDbUrl();

  const client = new Client({
    connectionString: dbUrl,
    ssl:
      dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1")
        ? false
        : { rejectUnauthorized: false },
  });

  await client.connect();

  try {
    if (mode === "migrate" || mode === "all") {
      await client.query(`
        CREATE TABLE IF NOT EXISTS public._app_migrations (
          filename text PRIMARY KEY,
          applied_at timestamptz NOT NULL DEFAULT now()
        );
      `);

      const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");
      const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".sql"))
        .sort();

      const { rows: appliedRows } = await client.query(
        "SELECT filename FROM public._app_migrations"
      );
      const applied = new Set(appliedRows.map((r) => r.filename));

      for (const file of files) {
        if (applied.has(file)) {
          console.log(`Skipping already applied migration: ${file}`);
          continue;
        }
        const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
        console.log(`Applying migration: ${file}`);
        await client.query("BEGIN");
        try {
          await client.query(sql);
          await client.query(
            "INSERT INTO public._app_migrations (filename) VALUES ($1)",
            [file]
          );
          await client.query("COMMIT");
          console.log(`Applied: ${file}`);
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      }
    }

    if (mode === "seed" || mode === "all") {
      const seedPath = path.resolve(process.cwd(), "supabase/seed.sql");
      const seedSql = fs.readFileSync(seedPath, "utf8");
      console.log("Running supabase/seed.sql...");
      await client.query("BEGIN");
      try {
        await client.query(seedSql);
        await client.query("COMMIT");
        console.log("Seed completed.");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    if (mode === "seed:mock" || mode === "unseed:mock") {
      if (process.env.NODE_ENV === "production") {
        throw new Error(
          "Refusing to run mock job seed/unseed when NODE_ENV=production."
        );
      }

      const fileName =
        mode === "seed:mock"
          ? "supabase/mock-jobs.sql"
          : "supabase/unseed-mock-jobs.sql";
      const sqlPath = path.resolve(process.cwd(), fileName);
      const sql = fs.readFileSync(sqlPath, "utf8");
      console.log(`Running ${fileName}...`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("COMMIT");
        console.log(
          mode === "seed:mock"
            ? "Mock job listings seeded."
            : "Mock job listings removed."
        );
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(
    "Database script failed:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
