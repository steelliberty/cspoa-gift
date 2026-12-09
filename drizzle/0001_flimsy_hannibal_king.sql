CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text,
	`meta` text,
	`ip` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `contributors`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_log_created_idx` ON `audit_log` (`created_at`);--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`token_hash` text NOT NULL,
	`role` text DEFAULT 'contributor' NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`revoked_at` integer,
	`created_by` text,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `contributors`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_hash_unique` ON `invitations` (`token_hash`);--> statement-breakpoint
CREATE INDEX `invitations_email_idx` ON `invitations` (`email`);--> statement-breakpoint
CREATE INDEX `invitations_created_idx` ON `invitations` (`created_at`);--> statement-breakpoint
ALTER TABLE `contributors` ADD `role` text DEFAULT 'contributor' NOT NULL;--> statement-breakpoint
ALTER TABLE `contributors` ADD `status` text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE `contributors` ADD `email_verified_at` integer;--> statement-breakpoint
ALTER TABLE `contributors` ADD `totp_secret` text;--> statement-breakpoint
ALTER TABLE `contributors` ADD `totp_enabled_at` integer;--> statement-breakpoint
ALTER TABLE `magic_tokens` ADD `purpose` text DEFAULT 'login' NOT NULL;