import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    blurb: text("blurb").notNull().default(""),
    iconName: text("icon_name").notNull().default("Sparkles"),
    accent: text("accent").notNull().default("#0D6B4F"),
    position: integer("position").notNull().default(0),
  },
);

export const instructors = pgTable(
  "instructors",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    headline: text("headline").notNull().default(""),
    bio: text("bio").notNull().default(""),
    avatarUrl: text("avatar_url"),
    company: text("company").notNull().default(""),
    website: text("website"),
    yearsTeaching: integer("years_teaching").notNull().default(5),
  },
);

export const courses = pgTable(
  "courses",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull().default(""),
    description: text("description").notNull().default(""),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    instructorId: integer("instructor_id")
      .notNull()
      .references(() => instructors.id),
    priceCents: integer("price_cents").notNull().default(0),
    listPriceCents: integer("list_price_cents"),
    level: text("level").notNull().default("beginner"),
    language: text("language").notNull().default("English"),
    lastUpdated: text("last_updated").notNull().default("2026"),
    ratingAvg: integer("rating_avg").notNull().default(0), // stored x10 (47 = 4.7)
    ratingCount: integer("rating_count").notNull().default(0),
    thumbnailUrl: text("thumbnail_url"),
    tags: text("tags").array().notNull().default([]),
    outcomes: text("outcomes").array().notNull().default([]),
    requirements: text("requirements").array().notNull().default([]),
    includes: text("includes").array().notNull().default([]),
    published: boolean("published").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    bestseller: boolean("bestseller").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
);

export const sections = pgTable(
  "sections",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    position: integer("position").notNull().default(0),
  },
);

export const lessons = pgTable(
  "lessons",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    sectionId: integer("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: text("kind").notNull().default("video"), // video | article | quiz | exercise
    minutes: integer("minutes").notNull().default(8),
    position: integer("position").notNull().default(0),
    isPreview: boolean("is_preview").notNull().default(false),
    notes: text("notes").notNull().default(""),
  },
);

export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  percentOff: integer("percent_off").notNull().default(10),
  label: text("label").notNull().default(""),
  active: boolean("active").notNull().default(true),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  subtotalCents: integer("subtotal_cents").notNull().default(0),
  discountCents: integer("discount_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull().default(0),
  couponCode: text("coupon_code"),
  status: text("status").notNull().default("paid"), // pending | paid | refunded | failed
  paymentProvider: text("payment_provider").notNull().default("demo"), // paypal | demo
  paypalOrderId: text("paypal_order_id"),
  paypalCaptureId: text("paypal_capture_id"),
  payerEmail: text("payer_email"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  toEmail: text("to_email").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull().default(""),
  kind: text("kind").notNull().default("order"), // order | receipt | admin | auth
  channel: text("channel").notNull().default("outbox"), // resend | outbox
  status: text("status").notNull().default("queued"), // sent | queued | failed
  error: text("error"),
  orderId: integer("order_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    titleSnapshot: text("title_snapshot").notNull(),
    priceCents: integer("price_cents").notNull().default(0),
  },
  (table) => [uniqueIndex("order_items_unique_course_idx").on(table.orderId, table.courseId)],
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("enrollments_course_email_idx").on(table.courseId, table.email)],
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: serial("id").primaryKey(),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    completedAt: timestamp("completed_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("lesson_progress_unique_idx").on(table.enrollmentId, table.lessonId),
  ],
);

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  courseId: integer("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  authorName: text("author_name").notNull(),
  rating: integer("rating").notNull().default(5),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""),
  helpful: integer("helpful").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Course = typeof courses.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type Section = typeof sections.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Instructor = typeof instructors.$inferSelect;
export type Category = typeof categories.$inferSelect;
