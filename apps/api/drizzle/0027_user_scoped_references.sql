-- Every reference between two of a User's records matches `user_id` too (ADR-0036): a Card's,
-- an Import's, a Plan's and a Tuning log row's Deck, a Deck's Folder and a Folder's parent.
--
-- Hand-written in place of drizzle-kit's table rebuilds, which turn PRAGMA foreign_keys off
-- around them, a no-op inside the migration's transaction: dropping `deck` would cascade-delete
-- every Card, Import, Plan and Tuning log row, and dropping `card` every Tag. Instead each of the
-- six tables is copied aside, with its rowid (the Tuning log's order, and a Deck's tie-break,
-- go by it), dropped children first so nothing is left to cascade to but the Tags, which are
-- copied aside too, and created again with its new keys. Everything goes back parent first,
-- and every index is created again as it was. The same steps keep every row with foreign_keys
-- off as well.
--
-- First, it refuses a database where any row already points at another User's record, rather
-- than carry it over: the named CHECK fails on the first such row, and nothing is applied.
CREATE TEMP TABLE `__cross_user_reference` (
	`reference` text,
	CONSTRAINT "a row refers to another User's record, so 0027_user_scoped_references was not applied" CHECK(`reference` IS NULL)
);
--> statement-breakpoint
INSERT INTO `__cross_user_reference` (`reference`)
	SELECT 'card ' || `card`.`id` FROM `card` JOIN `deck` ON `deck`.`id` = `card`.`deck_id` WHERE `deck`.`user_id` <> `card`.`user_id`
	UNION ALL SELECT 'deck ' || `deck`.`id` FROM `deck` JOIN `folder` ON `folder`.`id` = `deck`.`folder_id` WHERE `folder`.`user_id` <> `deck`.`user_id`
	UNION ALL SELECT 'folder ' || `child`.`id` FROM `folder` AS `child` JOIN `folder` AS `parent` ON `parent`.`id` = `child`.`parent_id` WHERE `parent`.`user_id` <> `child`.`user_id`
	UNION ALL SELECT 'import ' || `import`.`id` FROM `import` JOIN `deck` ON `deck`.`id` = `import`.`deck_id` WHERE `deck`.`user_id` <> `import`.`user_id`
	UNION ALL SELECT 'plan ' || `plan`.`id` FROM `plan` JOIN `deck` ON `deck`.`id` = `plan`.`deck_id` WHERE `deck`.`user_id` <> `plan`.`user_id`
	UNION ALL SELECT 'parameter_tuning ' || `parameter_tuning`.`id` FROM `parameter_tuning` JOIN `deck` ON `deck`.`id` = `parameter_tuning`.`deck_id` WHERE `deck`.`user_id` <> `parameter_tuning`.`user_id`;
--> statement-breakpoint
DROP TABLE `__cross_user_reference`;--> statement-breakpoint
CREATE TEMP TABLE `__old_folder` AS SELECT `rowid` AS `__rowid`, * FROM `folder`;--> statement-breakpoint
CREATE TEMP TABLE `__old_deck` AS SELECT `rowid` AS `__rowid`, * FROM `deck`;--> statement-breakpoint
CREATE TEMP TABLE `__old_import` AS SELECT `rowid` AS `__rowid`, * FROM `import`;--> statement-breakpoint
CREATE TEMP TABLE `__old_card` AS SELECT `rowid` AS `__rowid`, * FROM `card`;--> statement-breakpoint
CREATE TEMP TABLE `__old_card_tag` AS SELECT `rowid` AS `__rowid`, * FROM `card_tag`;--> statement-breakpoint
CREATE TEMP TABLE `__old_plan` AS SELECT `rowid` AS `__rowid`, * FROM `plan`;--> statement-breakpoint
CREATE TEMP TABLE `__old_parameter_tuning` AS SELECT `rowid` AS `__rowid`, * FROM `parameter_tuning`;--> statement-breakpoint
DELETE FROM `card_tag`;--> statement-breakpoint
DROP TABLE `card`;--> statement-breakpoint
DROP TABLE `import`;--> statement-breakpoint
DROP TABLE `plan`;--> statement-breakpoint
DROP TABLE `parameter_tuning`;--> statement-breakpoint
DROP TABLE `deck`;--> statement-breakpoint
DROP TABLE `folder`;--> statement-breakpoint
CREATE TABLE `folder` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`deletion_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parent_id`,`user_id`) REFERENCES `folder`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `folder_id_user_id` ON `folder` (`id`,`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `folder_user_parent_name_key` ON `folder` (`user_id`,coalesce("parent_id", ''),`name_key`) WHERE "folder"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `folder_user_id` ON `folder` (`user_id`);--> statement-breakpoint
CREATE INDEX `folder_parent_id` ON `folder` (`parent_id`);--> statement-breakpoint
CREATE INDEX `folder_deletion_id` ON `folder` (`deletion_id`);--> statement-breakpoint
CREATE INDEX `folder_deleted_at` ON `folder` (`deleted_at`);--> statement-breakpoint
CREATE TABLE `deck` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`folder_id` text,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`deletion_id` text,
	`desired_retention` integer,
	`macros` text DEFAULT '[]' NOT NULL,
	`answer_mode` text,
	`fsrs_parameters` text,
	`card_prompt` text DEFAULT '{"language":"","count":null,"difficulty":"intermediate","instructions":""}' NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`folder_id`,`user_id`) REFERENCES `folder`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "deck_desired_retention" CHECK("deck"."desired_retention" BETWEEN 70 AND 97),
	CONSTRAINT "deck_answer_mode" CHECK("deck"."answer_mode" IN ('self-rate', 'write'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `deck_id_user_id` ON `deck` (`id`,`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `deck_user_folder_name_key` ON `deck` (`user_id`,coalesce("folder_id", ''),`name_key`) WHERE "deck"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `deck_user_id` ON `deck` (`user_id`);--> statement-breakpoint
CREATE INDEX `deck_folder_id` ON `deck` (`folder_id`);--> statement-breakpoint
CREATE INDEX `deck_deletion_id` ON `deck` (`deletion_id`);--> statement-breakpoint
CREATE INDEX `deck_deleted_at` ON `deck` (`deleted_at`);--> statement-breakpoint
CREATE TABLE `import` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`deck_id` text NOT NULL,
	`file_name` text NOT NULL,
	`source` text NOT NULL,
	`created_at` integer NOT NULL,
	`confirmed_at` integer,
	`preview` text,
	`report` text,
	`undone_at` integer,
	`undo_deletion_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`deck_id`,`user_id`) REFERENCES `deck`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "import_source" CHECK("import"."source" IN ('json', 'zip', 'paste'))
);
--> statement-breakpoint
CREATE INDEX `import_user_id` ON `import` (`user_id`);--> statement-breakpoint
CREATE INDEX `import_deck_id` ON `import` (`deck_id`);--> statement-breakpoint
CREATE INDEX `import_created_at` ON `import` (`created_at`);--> statement-breakpoint
CREATE INDEX `import_undo_deletion_id` ON `import` (`undo_deletion_id`);--> statement-breakpoint
CREATE TABLE `card` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`deck_id` text NOT NULL,
	`front` text NOT NULL,
	`back` text NOT NULL,
	`grading_notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`deletion_id` text,
	`state` text DEFAULT 'new' NOT NULL,
	`due_at` integer,
	`stability` real DEFAULT 0 NOT NULL,
	`difficulty` real DEFAULT 0 NOT NULL,
	`reps` integer DEFAULT 0 NOT NULL,
	`lapses` integer DEFAULT 0 NOT NULL,
	`scheduled_days` integer DEFAULT 0 NOT NULL,
	`learning_step` integer DEFAULT 0 NOT NULL,
	`last_review_at` integer,
	`import_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`import_id`) REFERENCES `import`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`deck_id`,`user_id`) REFERENCES `deck`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `card_user_id` ON `card` (`user_id`);--> statement-breakpoint
CREATE INDEX `card_deck_id` ON `card` (`deck_id`);--> statement-breakpoint
CREATE INDEX `card_deletion_id` ON `card` (`deletion_id`);--> statement-breakpoint
CREATE INDEX `card_deleted_at` ON `card` (`deleted_at`);--> statement-breakpoint
CREATE INDEX `card_import_id` ON `card` (`import_id`);--> statement-breakpoint
CREATE TABLE `plan` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`deck_id` text NOT NULL,
	`deadline` text NOT NULL,
	`daily_minutes` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`deck_id`,`user_id`) REFERENCES `deck`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "plan_daily_minutes" CHECK("plan"."daily_minutes" BETWEEN 5 AND 600)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `plan_deck_id` ON `plan` (`deck_id`);--> statement-breakpoint
CREATE INDEX `plan_user_id` ON `plan` (`user_id`);--> statement-breakpoint
CREATE TABLE `parameter_tuning` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`ran_at` integer NOT NULL,
	`trigger` text NOT NULL,
	`review_count` integer NOT NULL,
	`outcome` text NOT NULL,
	`current_log_loss` real,
	`new_log_loss` real,
	`parameters` text,
	`recommended_retention` integer,
	`deck_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`deck_id`,`user_id`) REFERENCES `deck`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "parameter_tuning_trigger" CHECK("parameter_tuning"."trigger" IN ('automatic', 'manual', 'reset')),
	CONSTRAINT "parameter_tuning_outcome" CHECK("parameter_tuning"."outcome" IN ('applied', 'kept', 'not_enough_data', 'failed', 'reset'))
);
--> statement-breakpoint
CREATE INDEX `parameter_tuning_user_id` ON `parameter_tuning` (`user_id`);--> statement-breakpoint
CREATE INDEX `parameter_tuning_deck_id` ON `parameter_tuning` (`deck_id`);--> statement-breakpoint
INSERT INTO `folder` (`rowid`, `id`, `user_id`, `parent_id`, `name`, `name_key`, `created_at`, `updated_at`, `deleted_at`, `deletion_id`)
	SELECT `__rowid`, `id`, `user_id`, `parent_id`, `name`, `name_key`, `created_at`, `updated_at`, `deleted_at`, `deletion_id` FROM `__old_folder`;
--> statement-breakpoint
INSERT INTO `deck` (`rowid`, `id`, `user_id`, `folder_id`, `name`, `name_key`, `description`, `created_at`, `updated_at`, `deleted_at`, `deletion_id`, `desired_retention`, `macros`, `answer_mode`, `fsrs_parameters`, `card_prompt`)
	SELECT `__rowid`, `id`, `user_id`, `folder_id`, `name`, `name_key`, `description`, `created_at`, `updated_at`, `deleted_at`, `deletion_id`, `desired_retention`, `macros`, `answer_mode`, `fsrs_parameters`, `card_prompt` FROM `__old_deck`;
--> statement-breakpoint
INSERT INTO `import` (`rowid`, `id`, `user_id`, `deck_id`, `file_name`, `source`, `created_at`, `confirmed_at`, `preview`, `report`, `undone_at`, `undo_deletion_id`)
	SELECT `__rowid`, `id`, `user_id`, `deck_id`, `file_name`, `source`, `created_at`, `confirmed_at`, `preview`, `report`, `undone_at`, `undo_deletion_id` FROM `__old_import`;
--> statement-breakpoint
INSERT INTO `card` (`rowid`, `id`, `user_id`, `deck_id`, `front`, `back`, `grading_notes`, `created_at`, `updated_at`, `deleted_at`, `deletion_id`, `state`, `due_at`, `stability`, `difficulty`, `reps`, `lapses`, `scheduled_days`, `learning_step`, `last_review_at`, `import_id`)
	SELECT `__rowid`, `id`, `user_id`, `deck_id`, `front`, `back`, `grading_notes`, `created_at`, `updated_at`, `deleted_at`, `deletion_id`, `state`, `due_at`, `stability`, `difficulty`, `reps`, `lapses`, `scheduled_days`, `learning_step`, `last_review_at`, `import_id` FROM `__old_card`;
--> statement-breakpoint
INSERT INTO `card_tag` (`rowid`, `card_id`, `user_id`, `name`)
	SELECT `__rowid`, `card_id`, `user_id`, `name` FROM `__old_card_tag`;
--> statement-breakpoint
INSERT INTO `plan` (`rowid`, `id`, `user_id`, `deck_id`, `deadline`, `daily_minutes`, `created_at`, `updated_at`)
	SELECT `__rowid`, `id`, `user_id`, `deck_id`, `deadline`, `daily_minutes`, `created_at`, `updated_at` FROM `__old_plan`;
--> statement-breakpoint
INSERT INTO `parameter_tuning` (`rowid`, `id`, `user_id`, `ran_at`, `trigger`, `review_count`, `outcome`, `current_log_loss`, `new_log_loss`, `parameters`, `recommended_retention`, `deck_id`)
	SELECT `__rowid`, `id`, `user_id`, `ran_at`, `trigger`, `review_count`, `outcome`, `current_log_loss`, `new_log_loss`, `parameters`, `recommended_retention`, `deck_id` FROM `__old_parameter_tuning`;
--> statement-breakpoint
DROP TABLE `__old_folder`;--> statement-breakpoint
DROP TABLE `__old_deck`;--> statement-breakpoint
DROP TABLE `__old_import`;--> statement-breakpoint
DROP TABLE `__old_card`;--> statement-breakpoint
DROP TABLE `__old_card_tag`;--> statement-breakpoint
DROP TABLE `__old_plan`;--> statement-breakpoint
DROP TABLE `__old_parameter_tuning`;
