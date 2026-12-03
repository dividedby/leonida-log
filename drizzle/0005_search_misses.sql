CREATE TABLE `search_misses` (
	`query` text PRIMARY KEY NOT NULL,
	`count` integer DEFAULT 1 NOT NULL,
	`last_seen` text NOT NULL
);
