// One file, because all suites share one database and vitest runs files in parallel.
import "./rules.db-suite";
import "./sieges.db-suite";
import "./pirates.db-suite";
import "./capacity.db-suite";
import "./dock.db-suite";
import "./first-order.db-suite";
import "./standings.db-suite";
import "./failures.db-suite";
import "./concurrency.db-suite";
