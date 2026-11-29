CREATE TABLE `collectible_counts` (
	`set_id` text PRIMARY KEY NOT NULL,
	`found` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "collectible_counts_found" CHECK("collectible_counts"."found" >= 0)
);
