CREATE TABLE `invite` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invite_token_hash` ON `invite` (`token_hash`);--> statement-breakpoint
CREATE INDEX `invite_expires_at` ON `invite` (`expires_at`);--> statement-breakpoint
CREATE TABLE `reset_link` (
	`user_id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reset_link_token_hash` ON `reset_link` (`token_hash`);--> statement-breakpoint
CREATE INDEX `reset_link_expires_at` ON `reset_link` (`expires_at`);--> statement-breakpoint
ALTER TABLE `user` ADD `role` text DEFAULT 'user' NOT NULL;--> statement-breakpoint
-- The User who did Setup is the Admin (ADR-0037): until now an installation had only them.
UPDATE `user` SET `role` = 'admin' WHERE `id` = (SELECT `id` FROM `user` ORDER BY `created_at`, `rowid` LIMIT 1);
