package config

import (
	"testing"

	"github.com/go-sql-driver/mysql"
)

func TestMariaDBSplitEnvironment(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	t.Setenv("DB_DRIVER", "mariadb")
	t.Setenv("DB_HOST", "127.0.0.1")
	t.Setenv("DB_PORT", "3306")
	t.Setenv("DB_NAME", "solar")
	t.Setenv("DB_USER", "solar_user")
	t.Setenv("DB_PASSWORD", "$test&value%")
	t.Setenv("DB_SSLMODE", "disable")
	t.Setenv("DB_MAX_OPEN_CONNS", "4")

	cfg := Load()
	dsn, err := mysql.ParseDSN(cfg.DatabaseURL)
	if err != nil {
		t.Fatal("generated MariaDB DSN is invalid")
	}
	if cfg.DBDriver != "mysql" || dsn.Addr != "127.0.0.1:3306" ||
		dsn.DBName != "solar" || dsn.User != "solar_user" || dsn.Passwd != "$test&value%" ||
		dsn.TLSConfig != "false" || cfg.DBMaxOpenConns == nil || *cfg.DBMaxOpenConns != 4 {
		t.Fatal("generated MariaDB configuration does not match the environment")
	}

	t.Setenv("DATABASE_URL", "sqlite://test.db")
	if cfg := Load(); cfg.DBDriver != "sqlite" || cfg.DatabaseURL != "sqlite://test.db" {
		t.Fatal("explicit DATABASE_URL should take precedence")
	}
}
