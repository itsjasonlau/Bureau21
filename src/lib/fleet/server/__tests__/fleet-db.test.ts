// One file, because all suites share one database and vitest runs files in parallel.
import "./rules.db-suite";
import "./sieges.db-suite";
import "./failures.db-suite";
import "./concurrency.db-suite";
