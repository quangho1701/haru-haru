import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

export const progress = sqliteTable("progress", {
  owner: text("owner").primaryKey(),
  state: text("state").notNull(),
  revision: integer("revision").notNull().default(1),
})
